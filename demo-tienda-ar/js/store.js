// Datos de BnzStore. Modo prueba: localStorage.
// Cuando se conecte Supabase, solo cambia este archivo.
(function () {
  const CLAVE = "bnz_demo_v1";

  const PRODUCTOS_INICIALES = [
    { id: "p1", nombre: "Repelente Ordeñe en spray", categoria: "Arbell", detalle: "125 ml · DEET 10 % y aloe vera · hasta 8 h de protección", precio: 9000, costo: 4830, stock: 3, foto: "fotos/repelente-ordene-spray.jpg", visible: true },
    { id: "p2", nombre: "Body splash Bodybell", categoria: "Arbell", detalle: "150 ml · floral frutal, hidratante", precio: 9000, costo: 6230, stock: 1, foto: "fotos/body-splash-bodybell.png", visible: true },
    { id: "p3", nombre: "Crema Wild & Sexy", categoria: "Arbell", detalle: "Emulsión corporal perfumada 100 g · almizcle floral", precio: 9900, costo: 6930, stock: 1, foto: "fotos/crema-wild-sexy.png", visible: true },
    { id: "p4", nombre: "Crema Intense", categoria: "Arbell", detalle: "Emulsión corporal perfumada 100 g · ámbar floral", precio: 9900, costo: 6930, stock: 2, foto: "fotos/crema-intense.png", visible: true },
    { id: "p5", nombre: "Aromatizador Brizés Océano azul", categoria: "Arbell", detalle: "Ambientes y telas 250 ml · cítricos, notas acuosas y flores", precio: 8900, costo: 6230, stock: 1, foto: "fotos/aromatizador-brizes-oceano-azul.png", visible: true },
    { id: "p6", nombre: "Aromatizador Brizés Suspiro de luna", categoria: "Arbell", detalle: "Ambientes y telas 250 ml · cítricos y flores", precio: 8900, costo: 6230, stock: 1, foto: "fotos/aromatizador-brizes-suspiro-de-luna.png", visible: true },
    { id: "p7", nombre: "Cápsula capilar tr+", categoria: "Arbell", detalle: "Máscara capilar 20 g · Colágeno, Ácido hialurónico o Argán", precio: 3000, costo: 2093, stock: 5, foto: "fotos/capsulas-capilares.png", visible: true }
  ];

  // Perfumes Inspiraciones de Arbell (50 ml). Se venden a pedido.
  // [código, nombre, inspirada en, familia, foto]
  const ARABES = [
    ["M294", "Assad Borbon", "Asad Bourbon de Lattafa", "oriental especiada", "arabe-assad-borbon", "Perfumes árabes"],
    ["M292", "Erba Pure", "Erba Pura de Xerjoff", "oriental", "arabe-erba-pure", "Perfumes árabes"],
    ["M291", "Assad", "Asad de Lattafa", "oriental", "arabe-assad", "Perfumes árabes"],
    ["M296", "Noche Brava hombre", "Club de Nuit Intense Man de Armaf", "amaderada especiada", "arabe-noche-brava-hombre", "Perfumes árabes"],
    ["M298", "9 Night", "9PM de Afnan", "ámbar aromático amaderado", "arabe-9-night", "Perfumes árabes"],
    ["F331", "Iara", "Yara de Lattafa", "oriental vainilla", "arabe-iara", "Perfumes árabes"],
    ["F328", "Khambra", "Khamrah de Lattafa", "oriental especiada", "arabe-khambra", "Perfumes árabes"],
    ["F329", "Iara Candi", "Yara Candy de Lattafa", "floral frutal gourmand", "arabe-iara-candi", "Perfumes árabes"],
    ["F333", "Noche Brava mujer", "Club de Nuit Woman de Armaf", "floral frutal", "arabe-noche-brava-mujer", "Perfumes árabes"],
    ["F335", "Vainilla Crazy", "Vanilla Freak de Lattafa", "ámbar vainilla gourmand", "arabe-vainilla-crazy", "Perfumes árabes"]
  ];
  const MUJER = [
    ["F200", "212", "Carolina Herrera", "floral frutal"], ["F203", "212 Sexy", "Carolina Herrera", "floral frutal"],
    ["F269", "212 Glam", "Carolina Herrera", "oriental dulce"], ["F256", "212 VIP", "Carolina Herrera", "oriental amaderado"],
    ["F273", "212 VIP Rosé", "Carolina Herrera", "floral frutal"], ["F201", "Carolina Herrera", "Carolina Herrera", "floral tuberosa"],
    ["F211", "CH", "Carolina Herrera", "floral amaderado"], ["F284", "Good Girl", "Carolina Herrera", "oriental floral"],
    ["F315", "Very Good Girl", "Carolina Herrera", "floral frutal"], ["F332", "La Bomba", "Carolina Herrera", "oriental frutal"],
    ["F268", "La Vie Est Belle", "Lancôme", "oriental dulce"], ["F280", "La Vie Est Belle Rose", "Lancôme", "floral amaderado"],
    ["F314", "La Vie Est Belle Soleil Cristal", "Lancôme", "chipre floral"], ["F278", "Olympéa", "Paco Rabanne", "oriental floral"],
    ["F307", "Olympéa Legend", "Paco Rabanne", "oriental floral"], ["F258", "Lady Million", "Paco Rabanne", "floral amaderado"],
    ["F319", "Fame", "Paco Rabanne", "almizcle floral amaderado"], ["F208", "Flower", "Kenzo", "oriental floral"],
    ["F209", "Amour", "Kenzo", "floral amaderada"], ["F294", "Secret Temptation", "Antonio Banderas", "oriental floral"],
    ["F304", "Bombshell", "Victoria's Secret", "floral frutal"], ["F297", "Scandal", "Jean Paul Gaultier", "chipre floral"],
    ["F204", "Halloween", "Jesús del Pozo", "floral violeta"], ["F221", "Tommy Girl", "Tommy Hilfiger", "floral frutal"],
    ["F229", "Ange ou Démon", "Givenchy", "floral oriental"], ["F322", "Baccarat Rouge 540", "Maison Francis Kurkdjian", "ámbar floral"],
    ["F323", "Dance", "Shakira", "floral frutal"], ["F290", "Rock", "Shakira", "floral frutal"],
    ["F271", "Light Blue", "Dolce & Gabbana", "floral frutal"], ["F321", "Laly", "Dolce & Gabbana", "dulce ambarado"],
    ["F327", "Devotion", "Dolce & Gabbana", "ámbar vainilla"], ["F207", "Eden", "Cacharel", "floral tuberosa"],
    ["F222", "Amor Amor", "Cacharel", "floral frutal"], ["F225", "L'Eau d'Issey", "Issey Miyake", "floral frutal"],
    ["F317", "My Way", "Giorgio Armani", "floral"], ["F281", "Poison Girl", "Dior", "oriental vainilla"],
    ["F334", "Born in Roma Donna", "Valentino", "oriental floral"], ["F202", "N°5", "Chanel", "floral aldehídica"],
    ["F206", "Cabotine", "Grès", "chipre floral"], ["F210", "Nina", "Nina Ricci", "floral frutal"],
    ["F330", "Vénus", "Nina Ricci", "oriental"]
  ];
  const HOMBRE = [
    ["M200", "212 Men", "Carolina Herrera", "amaderado floral"], ["M218", "212 Sexy Men", "Carolina Herrera", "oriental fougère"],
    ["M239", "212 VIP Men", "Carolina Herrera", "oriental amaderado"], ["M260", "VIP Party", "Carolina Herrera", "aromática fougère"],
    ["M279", "Bad Boy", "Carolina Herrera", "ámbar especiada"], ["M245", "Invictus", "Paco Rabanne", "amaderado acuático"],
    ["M252", "Invictus Aqua", "Paco Rabanne", "amaderada acuática"], ["M259", "Invictus Intense", "Paco Rabanne", "ambarado"],
    ["M271", "Invictus Legend", "Paco Rabanne", "amaderada aromática"], ["M276", "Invictus Victory", "Paco Rabanne", "oriental fresco"],
    ["M284", "Invictus Platinum", "Paco Rabanne", "amaderado especiado"], ["M232", "1 Million", "Paco Rabanne", "amaderado especiado"],
    ["M266", "1 Million Lucky", "Paco Rabanne", "amaderado"], ["M282", "1 Million Elixir", "Paco Rabanne", "amaderada aromática"],
    ["M244", "XS Black", "Paco Rabanne", "oriental frutal"], ["M253", "Sauvage", "Dior", "amaderada cítrica"],
    ["M290", "Sauvage Elixir", "Dior", "amaderada cítrica"], ["M297", "Born in Roma Uomo", "Valentino", "oriental floral"],
    ["M295", "Gentleman", "Givenchy", "amaderada oriental"], ["M255", "Wanted", "Azzaro", "amaderada fougère"],
    ["M286", "Boss Bottled Night", "Hugo Boss", "aromática amaderada"], ["M222", "Tommy", "Tommy Hilfiger", "oriental amaderado"],
    ["M202", "Kenzo pour Homme", "Kenzo", "cítrico acuoso"], ["M201", "CK One", "Calvin Klein", "cítrico aromático"],
    ["M243", "Polo Red", "Ralph Lauren", "amaderado especiado"], ["M249", "Polo Red Intense", "Ralph Lauren", "amaderado especiado"],
    ["M226", "Polo Blue", "Ralph Lauren", "amaderado cítrico"], ["M293", "Devotion pour Homme", "Dolce & Gabbana", "amaderada aromática"],
    ["M261", "Secret Temptation hombre", "Antonio Banderas", "oriental floral"], ["M258", "Blue Seduction", "Antonio Banderas", "oriental fougère"]
  ];
  const cap = t => t.charAt(0).toUpperCase() + t.slice(1);
  const perfume = (codigo, nombre, detalle, foto, categoria) => ({
    id: "f" + codigo, codigo, nombre, categoria, detalle, precio: 16900, costo: 11830,
    stock: 0, encargo: true, foto: "fotos/perfumes/" + foto + ".png", visible: true
  });
  const PERFUMES = [
    ...ARABES.map(([c, n, en, fam, foto, cat]) => perfume(c, n, `Inspirado en ${en} · ${cap(fam)} · 50 ml`, foto, cat)),
    ...MUJER.map(([c, n, marca, fam]) => perfume(c, "Inspiración " + n, `Inspirado en ${n} de ${marca} · ${cap(fam)} · 50 ml`, "inspiraciones-mujer", "Perfumes mujer")),
    ...HOMBRE.map(([c, n, marca, fam]) => perfume(c, "Inspiración " + n, `Inspirado en ${n} de ${marca} · ${cap(fam)} · 50 ml`, "inspiraciones-hombre", "Perfumes hombre"))
  ];

  // Productos Arbell de menos de $10.000 (catálogo Período 6, hasta 4/1/2027). A pedido.
  // [código, nombre, detalle, precio, costo, foto]
  const BARATOS = [
    ["C855", "Esmalte URBA", "6 ml · 25 tonos, decinos cuál en la nota", 3990, 2793, "esmaltes-urba.jpg"],
    ["C910", "Delineador negro con sacapuntas", "Lápiz para ojos 1,2 g", 3500, 2450, "delineador-negro.png"],
    ["4018", "Manteca de cacao Ordeñe", "Protector labial 4 g · con propóleos y miel", 3990, 2793, "manteca-cacao-ordene.png"],
    ["2721", "Labial Liny para nenas", "4 g · Rosa Cupcake o Rojo Caramelo · precio llevando 2, combinable con esmaltes", 3500, 2450, "labial-liny.png"],
    ["2722", "Esmalte lavable para nenas", "4 ml · Candy Lila o Sweet Rosa · precio llevando 2, combinable con labial Liny", 3500, 2450, "esmalte-nenas.png"],
    ["C900", "Labial humectante URBA", "3 g · 18 tonos, decinos cuál en la nota", 4900, 3430, "labial-humectante-urba.jpg"],
    ["C920", "Bálsamo labial Candy Pop", "Malvavisco 4,5 g · ideal para regalar", 4900, 3430, "balsamo-candy-pop.jpg"],
    ["6134", "Crema de manos perfumada Diva", "30 g · 4 aromas · regalito de Navidad", 4900, 3430, "crema-manos-diva.png"],
    ["4020", "Crema para manos Ordeñe", "60 g · con propóleos y miel", 4990, 3493, "crema-manos-ordene.jpg"],
    ["7141", "Bálsamo labial Fresh Food", "3,5 g · chocolate, cherry o vainilla", 5900, 4130, "balsamo-fresh-food.jpg"],
    ["1600", "Desodorante roll-on Inspiraciones", "Antitranspirante 60 g · 212, 212 Men, Invicto, La vida es bella y más", 6900, 4830, "desodorante-inspiraciones.png"],
    ["4019", "Jabón en barra Ordeñe", "100 g · con propóleos y miel", 6900, 4830, "jabon-ordene.jpg"],
    ["3174", "Toallas desmaquillantes Aeon", "30 unidades · antioxidantes", 6900, 4830, "toallas-aeon.jpg"]
  ].map(([codigo, nombre, detalle, precio, costo, foto]) => ({
    id: "b" + codigo, codigo, nombre, categoria: "Arbell", detalle, precio, costo,
    stock: 0, encargo: true, foto: "fotos/arbell/" + foto, visible: true
  }));

  // ---------- conexión ----------
  const C = window.BNZ_CONFIG || {};
  const telLimpio = t => { let x = String(t || "").replace(/\D/g, ""); x = x.replace(/^54/, "").replace(/^9/, "").replace(/^0/, ""); x = x.replace(/^(\d{2,4})15(\d{6,8})$/, "$1$2"); return x.slice(-10); };
  const REMOTO = !!(C.SUPABASE_URL && C.SUPABASE_KEY && window.supabase);
  const sb = REMOTO ? window.supabase.createClient(C.SUPABASE_URL, C.SUPABASE_KEY, { auth: { storageKey: "bnzstore-auth" } }) : null;
  const COLS = "id,codigo,nombre,categoria,detalle,precio,precio_antes,precio_mayor,mayor_desde,sin_cupon,stock,encargo,foto,fotos,visible,orden";
  let cache = { productos: [], ventas: [], pedidos: [], visitas: null };
  let admin = false;
  // Pausa de la tienda (tabla tiendas_pausa). La base también frena los pedidos.
  let pausa = { pausada: false, desde: null };
  async function leerPausa() {
    if (!REMOTO) return;
    try {
      const { data, error } = await sb.from("tiendas_pausa").select("pausada,desde").eq("tienda", "ARG").maybeSingle();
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
    const { data, error } = await sb.from("bnz_productos").select(COLS).order("orden");
    if (error) throw error;
    let costos = {};
    if (admin) {
      const [c, v, pe, vi, co] = await Promise.all([
        sb.from("bnz_costos").select("id,costo"),
        sb.from("bnz_ventas").select("*").order("fecha", { ascending: false }),
        sb.from("bnz_pedidos").select("*").order("fecha", { ascending: false }).limit(200),
        sb.rpc("bnz_resumen_visitas"),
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
    const d = { productos: (window.BNZ_DEMO_PRODUCTOS || []).map(p => ({ ...p })), ventas: [] };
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
      const { data, error } = await sb.from("tiendas_pausa").update({ pausada: v }).eq("tienda", "ARG").select("pausada,desde");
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
      if (localStorage.getItem("bnz_visita") === hoy) return;
      localStorage.setItem("bnz_visita", hoy);
      try { await sb.rpc("bnz_visita"); } catch (e) {}
    },

    // Vista de producto o toque en WhatsApp. Anónimo, una vez por navegador y por día.
    // Deja afuera lo mismo que visita().
    async evento(tipo, producto, origen) {
      if (noEsCliente()) return;
      const hoy = new Date().toLocaleDateString("sv-SE"), clave = [tipo, producto || "", origen || ""].join("|");
      try {
        let d = JSON.parse(localStorage.getItem("bnz_eventos") || "null");
        if (!d || d.dia !== hoy || !Array.isArray(d.vistos)) d = { dia: hoy, vistos: [] };
        if (d.vistos.includes(clave)) return;
        d.vistos.push(clave);
        localStorage.setItem("bnz_eventos", JSON.stringify(d));
        await sb.rpc("tiendas_evento", { p_tienda: "ARG", p_tipo: tipo, p_producto: producto || null, p_origen: origen || null });
      } catch (e) {}
    },

    // Valida un código para un WhatsApp. Devuelve {valido, tipo, porcentaje, monto, minimo, motivo}
    async validarCupon(codigo, telefono) {
      if (REMOTO) {
        const { data, error } = await sb.rpc("bnz_validar_cupon", { p_codigo: codigo, p_telefono: telefono });
        if (error) throw error;
        return data;
      }
      const ok = String(codigo).trim().toUpperCase() === String(C.CUPON || "").toUpperCase();
      return ok ? { valido: true, tipo: "porcentaje", porcentaje: C.CUPON_PCT, minimo_unidades: C.CUPON_UNIDADES, codigo: C.CUPON } : { valido: false, motivo: "codigo" };
    },

    // Crea el pedido. En la base se calculan precios y descuento.
    async crearPedido(nombre, telefono, items, codigo, nota, extra = {}) {
      if (REMOTO) {
        const { data, error } = await sb.rpc("bnz_crear_pedido", { p_nombre: nombre, p_telefono: telefono, p_items: items, p_codigo: codigo || null, p_nota: nota || null,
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
        const { data, error } = await sb.rpc("bnz_seguimiento", { p_numero: Number(numero), p_telefono: telefono });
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
      if (REMOTO) return enviar(sb.from("bnz_pedidos").update(cambios).eq("id", id), "pedido").catch(() => {});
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
        const { data, error } = await sb.from("bnz_pedidos").insert(fila).select().single();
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
        enviar(sb.from("bnz_productos").upsert(fila(p)), "producto")
          .then(() => enviar(sb.from("bnz_costos").upsert({ id: p.id, costo: Math.round(p.costo) || 0 }), "costo"))
          .catch(() => {});
      }
      return p;
    },

    borrarProducto(id) {
      const d = leer();
      d.productos = d.productos.filter(x => x.id !== id);
      escribir(d);
      if (REMOTO) enviar(sb.from("bnz_productos").delete().eq("id", id), "borrar").catch(() => {});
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
        enviar(sb.from("bnz_ventas").insert(v), "venta").catch(() => {});
        tocados.forEach(p => enviar(sb.from("bnz_productos").update({ stock: p.stock, updated_at: new Date().toISOString() }).eq("id", p.id), "stock").catch(() => {}));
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
        enviar(sb.from("bnz_ventas").delete().eq("id", id), "borrar venta").catch(() => {});
        tocados.forEach(p => enviar(sb.from("bnz_productos").update({ stock: p.stock }).eq("id", p.id), "stock").catch(() => {}));
      }
    },

    reiniciar() { localStorage.removeItem(CLAVE); }
  };
})();
