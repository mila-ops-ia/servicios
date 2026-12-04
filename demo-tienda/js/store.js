// Datos de milastorepy. Modo prueba: localStorage.
// Cuando se conecte Supabase, solo cambia este archivo.
(function () {
  const CLAVE = "bnzpy_store_v6";

  const COSTOS = window.BNZ_PY_COSTOS || {};
  const INICIALES = (window.BNZ_PY_PRODUCTOS || []).map(p => ({ ...p, costo: COSTOS[p.id] || 0 }));

  // ---------- conexión ----------
  const C = window.BNZ_CONFIG || {};
  const telLimpio = t => String(t || "").replace(/\D/g, "").replace(/^(00)?595/, "").replace(/^0/, ""); // celular de Paraguay: 9XXXXXXXX
  const REMOTO = !!(C.SUPABASE_URL && C.SUPABASE_KEY && window.supabase);
  const sb = REMOTO ? window.supabase.createClient(C.SUPABASE_URL, C.SUPABASE_KEY, { auth: { storageKey: "bnzpy-auth" } }) : null;
  const COLS = "id,codigo,nombre,categoria,detalle,precio,precio_antes,sin_cupon,stock,encargo,foto,fotos,visible,orden,promo2";
  let cache = { productos: [], ventas: [], pedidos: [], visitas: null };
  let admin = false;
  // Pausa de la tienda (tabla tiendas_pausa). La base también frena los pedidos.
  let pausa = { pausada: false, desde: null };
  async function leerPausa() {
    if (!REMOTO) return;
    try {
      const { data, error } = await sb.from("tiendas_pausa").select("pausada,desde").eq("tienda", "PY").maybeSingle();
      if (!error && data) pausa = data; // si falla la conexión, queda como estaba
    } catch (e) {}
  }
  let alFallar = msg => alert(msg);

  // En modo remoto los cambios se ven al instante y se guardan en la base atrás;
  // si la base rechaza algo, se avisa y se recarga.
  async function enviar(promesa, que) {
    try {
      const r = await promesa;
      if (r && r.error) throw r.error;
      return r;
    } catch (e) {
      console.error(que, e);
      alFallar("No se pudo guardar (" + que + "). Revisá la conexión y volvé a intentar.");
      throw e;
    }
  }
  const fila = p => ({ id: p.id, codigo: p.codigo || null, nombre: p.nombre, categoria: p.categoria, detalle: p.detalle || null,
    precio: Math.round(p.precio) || 0, stock: Math.max(0, Math.round(p.stock) || 0), encargo: !!p.encargo,
    foto: p.foto || null, fotos: Array.isArray(p.fotos) ? p.fotos : [], visible: p.visible !== false, orden: p.orden || 0,
    precio_antes: p.precio_antes || null, sin_cupon: !!p.sin_cupon, updated_at: new Date().toISOString() });

  // Tonos y sabores (tablas compartidas por las dos tiendas)
  let tonos = [], elegir = [];
  async function cargarTonos() {
    if (!REMOTO) return;
    try {
      const [a, b] = await Promise.all([
        sb.from("tiendas_tonos").select("lista,codigo,nombre,color,ultimos,activo").order("lista").order("orden"),
        sb.from("tiendas_elegir").select("producto_id,paso,etiqueta,lista").order("producto_id").order("paso")
      ]);
      if (!a.error && !b.error) { tonos = a.data; elegir = b.data; } // si falla, el pedido sale con «opción a confirmar»
    } catch (e) {}
  }

  async function cargarRemoto() {
    const { data, error } = await sb.from("bnzpy_productos").select(COLS).order("orden");
    if (error) throw error;
    let costos = {};
    if (admin) {
      const [c, v, pe, vi, co] = await Promise.all([
        sb.from("bnzpy_costos").select("id,costo"),
        sb.from("bnzpy_ventas").select("*").order("fecha", { ascending: false }),
        sb.from("bnzpy_pedidos").select("*").order("fecha", { ascending: false }).limit(200),
        sb.rpc("bnzpy_resumen_visitas"),
        sb.rpc("tiendas_comparar")
      ]);
      for (const r of [c, v, pe]) if (r.error) throw r.error;
      c.data.forEach(r => costos[r.id] = r.costo);
      cache.ventas = v.data;
      cache.pedidos = pe.data;
      cache.visitas = vi.error ? null : vi.data;
      cache.comparar = co.error ? null : co.data; // ganancia ARG vs PY
    } else { cache.ventas = []; cache.pedidos = []; cache.visitas = null; cache.comparar = null; }
    cache.productos = data.map(p => ({ ...p, costo: costos[p.id] || 0 }));
  }

  function leer() {
    if (REMOTO) return cache;
    try {
      const d = JSON.parse(localStorage.getItem(CLAVE));
      if (d && Array.isArray(d.productos)) return d;
    } catch (e) {}
    const d = { productos: INICIALES.map(p => ({ ...p })), ventas: [] };
    escribir(d);
    return d;
  }

  function escribir(d) {
    if (REMOTO) return true;
    try {
      localStorage.setItem(CLAVE, JSON.stringify(d));
      return true;
    } catch (e) {
      alert("No entra más en la memoria del navegador. Probá con fotos más livianas.");
      return false;
    }
  }

  // Visitas que no son de clientes: la dueña (el aparato queda recordado aunque salga), la compu,
  // los borradores de Netlify y los robots.
  const DUENA = "tienda_duena";
  const recordarDuena = () => { try { if (admin) localStorage.setItem(DUENA, "1"); } catch (e) {} };
  const noEsCliente = () => {
    if (!REMOTO || admin || navigator.webdriver || /^(localhost|127\.)|--/.test(location.hostname)
      || (/\.pages\.dev$/.test(location.hostname) && location.hostname.split(".").length > 3)
      || /Headless|Lighthouse|Googlebot|bingbot|facebookexternalhit/i.test(navigator.userAgent)) return true;
    try { return localStorage.getItem(DUENA) === "1"; } catch (e) { return false; }
  };

  window.BnzStore = {
    remoto: REMOTO,
    telLimpio,
    alFallar(fn) { alFallar = fn; },

    async iniciar() {
      if (!REMOTO) return;
      const { data } = await sb.auth.getSession();
      if (data.session) {
        const r = await sb.rpc("es_admin");
        admin = r.data === true;
        recordarDuena();
      }
      await Promise.all([cargarRemoto(), leerPausa(), cargarTonos()]);
    },
    // Lo que hay que elegir en cada producto: [{ etiqueta, lista, tonos }]. Vacío si no hay nada para elegir.
    pasos(id, todos) {
      return elegir.filter(e => e.producto_id === id).map(e => ({ etiqueta: e.etiqueta, lista: e.lista, tonos: tonos.filter(x => x.lista === e.lista && (todos || x.activo)) }));
    },
    async cambiarTono(lista, codigo, activo) {
      const { data, error } = await sb.from("tiendas_tonos").update({ activo }).eq("lista", lista).eq("codigo", codigo).select("codigo");
      if (error) throw error;
      if (!data || !data.length) throw new Error("sin permiso");
      tonos.forEach(x => { if (x.lista === lista && x.codigo === codigo) x.activo = activo; });
    },
    recargarTonos: cargarTonos,
    enPausa() { return pausa.pausada === true; },
    // Vuelve a mirar la base. Devuelve true si la pausaron o la reabrieron desde la última vez.
    async revisarPausa() {
      const antes = pausa.desde;
      await leerPausa();
      return pausa.desde !== antes && (antes !== null || pausa.pausada);
    },
    async cambiarPausa(v) {
      const { data, error } = await sb.from("tiendas_pausa").update({ pausada: v }).eq("tienda", "PY").select("pausada,desde");
      if (error) throw error;
      if (!data || !data.length) throw new Error("sin permiso");
      pausa = data[0];
    },
    esAdmin() { return REMOTO ? admin : null; },
    // Se entra con un código que llega por mail (js/acceso.js)
    montarAcceso(el, listo) {
      if (!REMOTO) { el.textContent = "No disponible en modo prueba."; return; }
      Acceso.montar(el, { sb, alEntrar: async () => {
        const a = await sb.rpc("es_admin");
        admin = a.data === true;
        if (!admin) { await sb.auth.signOut({ scope: "local" }); throw new Error("sin permiso"); }
        recordarDuena();
        await cargarRemoto();
        listo();
      } });
    },
    async salir() {
      if (REMOTO) { await sb.auth.signOut({ scope: "local" }); admin = false; await cargarRemoto(); }
    },

    productos() { return leer().productos; },
    ventas() { return leer().ventas; },
    pedidos() { return leer().pedidos || []; },
    comparar() { return REMOTO ? cache.comparar : null; },
    visitas() { return REMOTO ? cache.visitas : null; },

    // Cuenta una visita por navegador por día, solo si puede ser un cliente (ver noEsCliente).
    async visita() {
      if (noEsCliente()) return;
      const hoy = new Date().toLocaleDateString("sv-SE");
      if (localStorage.getItem("bnzpy_visita") === hoy) return;
      localStorage.setItem("bnzpy_visita", hoy);
      try { await sb.rpc("bnzpy_visita"); } catch (e) {}
    },

    // Vista de producto o toque en WhatsApp. Anónimo, una vez por navegador y por día.
    // Deja afuera lo mismo que visita().
    async evento(tipo, producto, origen) {
      if (noEsCliente()) return;
      const hoy = new Date().toLocaleDateString("sv-SE"), clave = [tipo, producto || "", origen || ""].join("|");
      try {
        let d = JSON.parse(localStorage.getItem("bnzpy_eventos") || "null");
        if (!d || d.dia !== hoy || !Array.isArray(d.vistos)) d = { dia: hoy, vistos: [] };
        if (d.vistos.includes(clave)) return;
        d.vistos.push(clave);
        localStorage.setItem("bnzpy_eventos", JSON.stringify(d));
        await sb.rpc("tiendas_evento", { p_tienda: "PY", p_tipo: tipo, p_producto: producto || null, p_origen: origen || null });
      } catch (e) {}
    },

    // Valida un código para un WhatsApp. Devuelve {valido, tipo, porcentaje, monto, minimo, motivo}
    async validarCupon(codigo, telefono) {
      if (REMOTO) {
        const { data, error } = await sb.rpc("bnzpy_validar_cupon", { p_codigo: codigo, p_telefono: telefono });
        if (error) throw error;
        return data;
      }
      const ok = String(codigo).trim().toUpperCase() === String(C.CUPON || "").toUpperCase();
      return ok ? { valido: true, tipo: "porcentaje", porcentaje: C.CUPON_PCT, minimo_unidades: C.CUPON_UNIDADES, codigo: C.CUPON } : { valido: false, motivo: "codigo" };
    },

    // Crea el pedido. En la base se calculan precios y descuento.
    async crearPedido(nombre, telefono, items, codigo, nota, extra = {}) {
      if (REMOTO) {
        const { data, error } = await sb.rpc("bnzpy_crear_pedido", { p_nombre: nombre, p_telefono: telefono, p_items: items, p_codigo: codigo || null, p_nota: nota || null,
          p_email: extra.email || null, p_entrega: extra.entrega || null, p_zona: extra.zona || null });
        if (error) throw error;
        return data;
      }
      const d = leer();
      const det = items.map(it => { const p = d.productos.find(x => x.id === it.id); return p && { id: p.id, nombre: p.nombre, cantidad: it.cantidad, precio: p.precio, a_pedido: p.encargo && p.stock <= 0 }; }).filter(Boolean);
      const sub = det.reduce((a, x) => a + x.cantidad * x.precio, 0);
      const v = codigo ? await this.validarCupon(codigo, telefono) : null;
      const uni = det.reduce((a, x) => a + x.cantidad, 0);
      const base = det.filter(x => !(d.productos.find(p => p.id === x.id) || {}).sin_cupon).reduce((a, x) => a + x.cantidad * x.precio, 0);
      const desc = v && v.valido && uni >= (v.minimo_unidades || 0) ? Math.round(base * v.porcentaje / 100) : 0;
      const ahora = new Date().toISOString();
      const pe = { id: "pe" + Date.now(), numero: (d.pedidos || []).reduce((a, x) => Math.max(a, x.numero), 0) + 1, fecha: ahora, nombre, telefono: telLimpio(telefono),
        email: extra.email || null, entrega: extra.entrega || null, zona: extra.zona || null, canal: "web", detalle: det, subtotal: sub, descuento: desc, total: sub - desc,
        codigo: desc ? v.codigo : null, nota: nota || null, estado: "nuevo", pagado: false, historial: [{ estado: "nuevo", fecha: ahora }], actualizado: ahora };
      d.pedidos = [pe, ...(d.pedidos || [])]; escribir(d);
      return { numero: pe.numero, detalle: det, subtotal: sub, descuento: desc, total: sub - desc, codigo: pe.codigo, cupon: v, email: pe.email };
    },

    // La clienta ve su pedido con el número y su celular
    async seguimiento(numero, telefono) {
      if (REMOTO) {
        const { data, error } = await sb.rpc("bnzpy_seguimiento", { p_numero: Number(numero), p_telefono: telefono });
        if (error) throw error;
        return data;
      }
      const pe = (leer().pedidos || []).find(x => x.numero === Number(numero) && x.telefono === telLimpio(telefono));
      return pe ? { ...pe, nombre: pe.nombre.split(" ")[0] } : null;
    },

    // CRM: cambiar estado, pago o nota interna de un pedido
    actualizarPedido(id, cambios) {
      const d = leer();
      const pe = (d.pedidos || []).find(x => x.id === id);
      if (!pe) return;
      const ahora = new Date().toISOString();
      if (cambios.estado && cambios.estado !== pe.estado) { pe.historial = [...(pe.historial || []), { estado: cambios.estado, fecha: ahora }]; pe.actualizado = ahora; }
      Object.assign(pe, cambios);
      escribir(d);
      if (REMOTO) return enviar(sb.from("bnzpy_pedidos").update(cambios).eq("id", id), "pedido").catch(() => {});
    },
    cambiarPedido(id, estado) { return this.actualizarPedido(id, { estado }); },

    // Venta externa (WhatsApp, en persona, Instagram…): queda como pedido en el CRM
    async crearPedidoExterno({ nombre, telefono, email, canal, items, descuento, estado, pagado, entrega, nota_interna }) {
      const d = leer();
      const det = items.map(it => { const p = d.productos.find(x => x.id === it.id); return p && { id: p.id, nombre: p.nombre, cantidad: it.cantidad, precio: p.precio, a_pedido: p.encargo && p.stock <= 0 }; }).filter(Boolean);
      const sub = det.reduce((a, x) => a + x.cantidad * x.precio, 0);
      const desc = Math.min(Math.max(0, Math.round(descuento || 0)), sub);
      const fila = { nombre: nombre || "Clienta", telefono: telLimpio(telefono || "") || null, email: email || null, canal: canal || "whatsapp", detalle: det,
        subtotal: sub, descuento: desc, total: sub - desc, estado: estado || "coordinado", pagado: !!pagado, entrega: entrega || null, nota_interna: nota_interna || null };
      if (REMOTO) {
        const { data, error } = await sb.from("bnzpy_pedidos").insert(fila).select().single();
        if (error) { alFallar("No se pudo guardar la venta. Revisá la conexión."); throw error; }
        cache.pedidos = [data, ...cache.pedidos];
        return data;
      }
      const ahora = new Date().toISOString();
      const pe = { ...fila, id: "pe" + Date.now(), numero: (d.pedidos || []).reduce((a, x) => Math.max(a, x.numero), 0) + 1, fecha: ahora, historial: [{ estado: fila.estado, fecha: ahora }], actualizado: ahora };
      d.pedidos = [pe, ...(d.pedidos || [])]; escribir(d);
      return pe;
    },

    guardarProducto(p) {
      const d = leer();
      if (!p.id) p.id = "p" + Date.now();
      const i = d.productos.findIndex(x => x.id === p.id);
      if (i >= 0) d.productos[i] = p; else { p.orden = -Date.now() % 1e9; d.productos.unshift(p); }
      escribir(d);
      if (REMOTO) {
        enviar(sb.from("bnzpy_productos").upsert(fila(p)), "producto")
          .then(() => enviar(sb.from("bnzpy_costos").upsert({ id: p.id, costo: Math.round(p.costo) || 0 }), "costo"))
          .catch(() => {});
      }
      return p;
    },

    borrarProducto(id) {
      const d = leer();
      d.productos = d.productos.filter(x => x.id !== id);
      escribir(d);
      if (REMOTO) enviar(sb.from("bnzpy_productos").delete().eq("id", id), "borrar").catch(() => {});
    },

    // items: [{id, cantidad}] → baja stock y guarda la venta
    registrarVenta(items, cliente, descuento) {
      const d = leer();
      let total = 0, ganancia = 0;
      const detalle = [], tocados = [];
      for (const it of items) {
        const p = d.productos.find(x => x.id === it.id);
        if (!p) continue;
        const c = p.encargo ? it.cantidad : Math.min(it.cantidad, p.stock);
        if (c <= 0) continue;
        if (!p.encargo) { p.stock -= c; tocados.push(p); }
        total += c * p.precio;
        ganancia += c * (p.precio - (p.costo || 0));
        detalle.push({ id: p.id, nombre: it.nombre || p.nombre, cantidad: c, precio: p.precio }); // el nombre del pedido trae el tono
      }
      if (!detalle.length) return null;
      descuento = Math.min(Math.round(descuento || 0), total);
      total -= descuento; ganancia -= descuento;
      const v = { id: (crypto.randomUUID ? crypto.randomUUID() : "v" + Date.now()), fecha: new Date().toISOString(), cliente: cliente || "", detalle, total, ganancia };
      d.ventas.unshift(v);
      escribir(d);
      if (REMOTO) {
        enviar(sb.from("bnzpy_ventas").insert(v), "venta").catch(() => {});
        tocados.forEach(p => enviar(sb.from("bnzpy_productos").update({ stock: p.stock, updated_at: new Date().toISOString() }).eq("id", p.id), "stock").catch(() => {}));
      }
      return v;
    },

    borrarVenta(id) {
      // devuelve el stock
      const d = leer();
      const v = d.ventas.find(x => x.id === id);
      if (!v) return;
      const tocados = [];
      for (const it of v.detalle) {
        const p = d.productos.find(x => x.id === it.id);
        if (p && !p.encargo) { p.stock += it.cantidad; tocados.push(p); }
      }
      d.ventas = d.ventas.filter(x => x.id !== id);
      escribir(d);
      if (REMOTO) {
        enviar(sb.from("bnzpy_ventas").delete().eq("id", id), "borrar venta").catch(() => {});
        tocados.forEach(p => enviar(sb.from("bnzpy_productos").update({ stock: p.stock }).eq("id", p.id), "stock").catch(() => {}));
      }
    },

    reiniciar() { localStorage.removeItem(CLAVE); }
  };
})();
