// Datos: Supabase si está configurado; si no, modo demo guardado en este navegador.

const CFG = window.REPARTO_CONFIG || {};
const REMOTE = !!(CFG.supabaseUrl && CFG.supabaseAnonKey && window.supabase);
const sb = REMOTE ? window.supabase.createClient(CFG.supabaseUrl, CFG.supabaseAnonKey) : null;

const TABLES = ["actividad", "nafta", "pagos", "auto"];
const NUMERIC = ["entregas", "colectas", "horas", "monto", "mano_obra"];
const DEMO_KEY = "reparto:demo-v3";
const vacio = () => ({ actividad: [], nafta: [], pagos: [], auto: [] });

const normalize = (row) => {
  for (const k of NUMERIC) if (row[k] != null && row[k] !== "") row[k] = Number(row[k]);
  if (row.repuestos && typeof row.repuestos === "string") try { row.repuestos = JSON.parse(row.repuestos); } catch (e) { row.repuestos = []; }
  return row;
};
const uuid = () =>
  crypto.randomUUID ? crypto.randomUUID() : "id-" + Date.now().toString(36) + Math.random().toString(36).slice(2);

const db = {
  data: vacio(),
  miembros: {},
  ajustes: {}, // meta semanal de paquetes, etc.
  user: null,

  // Se entra con un PIN de 6 números: es la contraseña de una cuenta compartida (CFG.cuenta).
  // La sesión queda guardada en el aparato, así que el PIN se pide una sola vez.
  async session() {
    if (!REMOTE) return (this.user = { email: "modo demo" });
    const { data } = await sb.auth.getSession();
    return (this.user = data.session ? data.session.user : null);
  },
  async entrarConPin(pin) {
    const { data, error } = await sb.auth.signInWithPassword({ email: CFG.cuenta, password: pin });
    if (error) throw error;
    this.user = data.user;
  },
  async signInPassword(email, password) {
    const { data, error } = await sb.auth.signInWithPassword({ email, password });
    if (error) throw error;
    this.user = data.user;
  },
  async setPassword(password) {
    const { error } = await sb.auth.updateUser({ password });
    if (error) throw error;
  },
  async isMember() {
    const { data, error } = await sb.rpc("es_miembro");
    if (error) throw error;
    return data === true;
  },
  async signOut() {
    if (REMOTE) await sb.auth.signOut();
    this.user = null;
  },

  async load() {
    if (REMOTE) {
      const res = await Promise.all(TABLES.map((t) => sb.from(t).select("*").order("fecha").order("created_at")));
      res.forEach((r, i) => {
        if (r.error) throw r.error;
        this.data[TABLES[i]] = r.data.map(normalize);
      });
      const aj = await sb.from("ajustes").select("datos").eq("id", 1).maybeSingle();
      this.ajustes = (aj.data && aj.data.datos) || {};

    } else {
      try {
        const saved = JSON.parse(localStorage.getItem(DEMO_KEY) || "null");
        if (saved) {
          this.data = { ...vacio(), ...saved.data };
          this.ajustes = saved.ajustes || {};
        } else this.loadSample();
      } catch (e) {}
    }
  },

  saveDemo() {
    try {
      localStorage.setItem(DEMO_KEY, JSON.stringify({ data: this.data, ajustes: this.ajustes }));
    } catch (e) {}
  },

  async guardarAjustes(datos) {
    if (REMOTE) {
      const { error } = await sb.from("ajustes").upsert({ id: 1, datos });
      if (error) throw error;
    }
    this.ajustes = datos;
    if (!REMOTE) this.saveDemo();
  },

  async insert(table, row) {
    let saved;
    if (REMOTE) {
      const { data, error } = await sb.from(table).insert(row).select().single();
      if (error) throw error;
      saved = normalize(data);
    } else {
      saved = normalize({ id: uuid(), created_at: new Date().toISOString(), ...row });
    }
    this.data[table].push(saved);
    this.data[table].sort((a, b) => (a.fecha + a.created_at).localeCompare(b.fecha + b.created_at));
    if (!REMOTE) this.saveDemo();
    return saved;
  },

  async update(table, id, patch) {
    let saved;
    if (REMOTE) {
      const { data, error } = await sb.from(table).update(patch).eq("id", id).select().single();
      if (error) throw error;
      saved = normalize(data);
    }
    const list = this.data[table];
    const i = list.findIndex((x) => x.id === id);
    if (i >= 0) list[i] = saved || normalize({ ...list[i], ...patch });
    if (!REMOTE) this.saveDemo();
    return list[i];
  },

  async remove(table, id) {
    const row = this.data[table].find((x) => x.id === id);
    if (REMOTE) {
      const { error } = await sb.from(table).delete().eq("id", id);
      if (error) throw error;
    }
    if (row && row.comprobante) this.borrarComprobante(row.comprobante);
    this.data[table] = this.data[table].filter((x) => x.id !== id);
    if (!REMOTE) this.saveDemo();
  },

  // ── Comprobantes (foto o PDF del ticket de nafta, del pago o de la factura del taller) ──
  // Las fotos se achican antes de subir (lado mayor 1600 px, JPEG): una foto de 4 MB queda en ~300 KB.
  async achicarImagen(file) {
    if (!/^image\/(jpeg|png|webp)$/.test(file.type)) return file;
    const img = await new Promise((ok, mal) => {
      const i = new Image();
      i.onload = () => ok(i);
      i.onerror = mal;
      i.src = URL.createObjectURL(file);
    });
    const k = Math.min(1, 1600 / Math.max(img.width, img.height));
    const c = document.createElement("canvas");
    c.width = Math.round(img.width * k);
    c.height = Math.round(img.height * k);
    c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
    URL.revokeObjectURL(img.src);
    const blob = await new Promise((ok) => c.toBlob(ok, "image/jpeg", 0.82));
    return blob && blob.size < file.size ? blob : file;
  },

  async subirComprobante(file, carpeta) {
    // En el modo demo la foto queda dentro del navegador, más chica todavía para no llenar el espacio
    const datos = await this.achicarImagen(file);
    const tipo = datos.type || file.type;
    if (!REMOTE) {
      return await new Promise((ok) => {
        const r = new FileReader();
        r.onload = () => ok(r.result);
        r.readAsDataURL(datos);
      });
    }
    const ext = tipo === "application/pdf" ? "pdf" : tipo === "image/jpeg" ? "jpg" : (file.name.split(".").pop() || "img").toLowerCase();
    const ruta = `${carpeta}/${uuid()}.${ext}`;
    const { error } = await sb.storage.from("comprobantes").upload(ruta, datos, { contentType: tipo });
    if (error) throw error;
    return ruta;
  },
  async verComprobante(ruta) {
    if (!REMOTE || ruta.startsWith("data:")) return ruta;
    const { data, error } = await sb.storage.from("comprobantes").createSignedUrl(ruta, 3600);
    if (error) throw error;
    return data.signedUrl;
  },
  async borrarComprobante(ruta) {
    if (!REMOTE || !ruta || ruta.startsWith("data:")) return;
    try {
      await sb.storage.from("comprobantes").remove([ruta]);
    } catch (e) {}
  },

  // ── Solo modo demo ──
  clearDemo() {
    this.data = vacio();
    this.ajustes = {};
    this.saveDemo();
  },

  // Dos meses de ejemplo, para ver cómo queda el tablero
  loadSample() {
    const hoy = today();
    const d = vacio();
    let seed = 7;
    const rnd = () => ((seed = (seed * 9301 + 49297) % 233280) / 233280);
    const entre = (a, b) => Math.round(a + rnd() * (b - a));
    const add = (t, row) => d[t].push({ id: uuid(), created_at: row.fecha + "T12:00:00.000Z", notas: null, comprobante: null, ...row });
    const inicio = addDays(lunes(hoy), -56);
    for (let f = inicio; f <= hoy; f = addDays(f, 1)) {
      const dow = parseDate(f).getDay();
      if (dow === 0) continue; // los domingos no reparte
      add("actividad", { fecha: f, entregas: entre(dow === 6 ? 20 : 35, dow === 6 ? 35 : 60), colectas: dow === 6 ? 0 : entre(8, 25), horas: dow === 6 ? entre(5, 6) : entre(8, 10) });
      if (dow === 2 || dow === 5) add("nafta", { fecha: f, monto: entre(28, 38) * 1000 });
    }
    for (let q = quincenaDe(inicio); quincenaRango(q).hasta < hoy; q = quincenaMover(q, 1)) {
      const { hasta } = quincenaRango(q);
      const pago = addDays(hasta, 5);
      if (pago <= hoy) add("pagos", { fecha: pago, tipo: "sueldo", monto: entre(50, 65) * 10000, quincena: q });
      if (q.endsWith("-2")) add("pagos", { fecha: addDays(hasta, -6), tipo: "adelanto", monto: 80000, quincena: q });
    }
    add("pagos", { fecha: addDays(hoy, -2), tipo: "adelanto", monto: 100000, quincena: quincenaDe(hoy) });
    add("auto", { fecha: addDays(hoy, -40), descripcion: "Cambio de aceite y filtros", taller: "Lubricentro El Tano", mano_obra: 25000, repuestos: [{ detalle: "Aceite 4 L", monto: 48000 }, { detalle: "Filtro de aceite", monto: 9500 }] });
    add("auto", { fecha: addDays(hoy, -12), descripcion: "Pastillas de freno", taller: "Taller Rubén", mano_obra: 60000, repuestos: [{ detalle: "Pastillas delanteras", monto: 42000 }] });
    for (const t in d) d[t].sort((a, b) => a.fecha.localeCompare(b.fecha));
    this.data = d;
    this.ajustes = { meta_semanal: 330 };
    this.saveDemo();
  },
};
