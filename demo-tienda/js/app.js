// Pantallas de milastorepy: tienda (compradores), pedido y perfil de carga (admin).
(function () {
  const C = window.BNZ_CONFIG;
  const S = window.BnzStore;
  const app = document.getElementById("app");
  const CLAVE_PEDIDO = "bnzpy_pedido_v1";
  const CLAVE_ADMIN = "bnzpy_admin_ok";

  document.body.dataset.tema = new URLSearchParams(location.search).get("tema") || C.TEMA || "negro";

  let filtro = "Todo";
  let busqueda = "";
  const MAX_ENCARGO = 10;
  const disponible = p => p.encargo ? MAX_ENCARGO : p.stock;
  let filtroPedidos = "activos";
  let cuentaHecha = false;
  let tabAdmin = "pedidos";

  // ---------- utilidades ----------
  const plata = n => "Gs " + Math.round(n || 0).toLocaleString("es-PY");
  const A_CONFIRMAR = "Precio a confirmar";
  const precioDe = p => p.precio > 0 ? plata(p.precio) : A_CONFIRMAR;
  const sinPrecio = det => (det || []).some(x => !(x.precio > 0));
  // Total de un pedido: si falta algún precio, se avisa
  const totalDe = (total, falta) => !falta ? plata(total) : total > 0 ? plata(total) + " + a confirmar" : "A confirmar";
  const telOk = t => /^9\d{8}$/.test(S.telLimpio(t));
  const telLindo = t => String(t || "").replace(/^(\d{3})(\d{3})(\d{3})$/, "0$1 $2 $3");
  // Código de primera compra: vigente hasta CUPON_HASTA inclusive (hora de Argentina)
  const cuponVigente = () => !!C.CUPON && (!C.CUPON_HASTA || Date.now() < new Date(C.CUPON_HASTA + "T23:59:59-03:00").getTime());
  const cuponHasta = () => { if (!C.CUPON_HASTA) return ""; const [, m, d] = C.CUPON_HASTA.split("-"); const meses = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"]; return `hasta el ${+d} de ${meses[+m - 1]}`; };
  // Precios especiales del catálogo: se muestran hasta OFERTA_HASTA inclusive (hora de Argentina y Paraguay, UTC-3)
  const ofertaVigente = () => !C.OFERTA_HASTA || Date.now() < new Date(C.OFERTA_HASTA + "T23:59:59-03:00").getTime();
  const enOferta = p => p.precio > 0 && p.precio_antes > p.precio && ofertaVigente();
  const ofertaFin = largo => { if (!C.OFERTA_HASTA) return ""; const [a, m, d] = C.OFERTA_HASTA.split("-"); return ` hasta el ${+d}/${+m}${largo ? "/" + a : ""}`; };
  const esComboPropio = p => p.categoria === "Combos" && !/^c\d/.test(p.id); // su tachado es la suma por separado
  const nombreOferta = p => esComboPropio(p) ? "Precio combo" : "Precio especial";
  // Perfumes súper rebajados: solo si el precio tachado sigue vigente
  const superRebaja = p => !!(C.SUPER_REBAJA && C.SUPER_REBAJA.categorias.includes(p.categoria) && enOferta(p));
  const pctRebaja = p => Math.round((p.precio_antes - p.precio) / p.precio_antes * 100);
  const diasOferta = () => C.OFERTA_HASTA ? Math.ceil((new Date(C.OFERTA_HASTA + "T23:59:59-03:00").getTime() - Date.now()) / 864e5) : 0;
  // Cartelito con tilde verde: solo mientras haya precios especiales vigentes y sea temporada de Navidad
  const hayPromo = () => !!C.NAVIDAD && ofertaVigente() && S.productos().some(p => p.visible && enOferta(p));
  const sello = () => hayPromo() ? `<span class="sello-activa"><i aria-hidden="true">✓</i>Liquidación navideña activa</span>` : "";
  const pasos = () => `
      <ol class="pasos-compra" aria-label="Cómo comprar">
        <li><span aria-hidden="true">🛍️</span><b>Elegís</b></li>
        <li><span aria-hidden="true">💬</span><b>Te contactamos</b></li>
        <li><span aria-hidden="true">💖</span><b>Pagás al coordinar</b></li>
      </ol>`;
  // Sectores que se encargan con seña (config.js)
  const conSena = p => !!p && (C.SENA || []).includes(p.categoria) && p.precio >= (C.SENA_DESDE || 0) && !(C.SIN_SENA || []).includes(p.id);
  const chipSena = p => conSena(p) ? '<span class="chip-sena">💰 Con seña</span>' : "";
  const avisoSena = (titulo, texto) => `<div class="aviso-sena"><b>💰 ${titulo}</b><span>${texto}</span></div>`;
  // Reparto de una venta: lo que va al proveedor (costo) y lo que queda. Los descuentos salen de la ganancia, no del costo.
  const pct = (parte, total) => total > 0 ? ` (${Math.round(parte / total * 100)}%)` : "";
  function repartoPedido(pe) {
    if (pe.estado === "cancelado") return null;
    if (sinPrecio(pe.detalle)) return { falta: "precio" };
    const v = pe.venta_id && S.ventas().find(x => x.id === pe.venta_id);
    if (v && v.total === pe.total) return { proveedor: v.total - v.ganancia, queda: v.ganancia };
    let proveedor = 0;
    for (const d of pe.detalle || []) {
      const p = S.productos().find(x => x.id === d.id);
      if (!p || !p.costo) return { falta: d.nombre };
      proveedor += p.costo * d.cantidad;
    }
    return { proveedor, queda: pe.total - proveedor };
  }
  const htmlReparto = (proveedor, queda, total, titulo) => `<div class="reparto">
      ${titulo ? `<small>${titulo}</small>` : ""}
      <div><span>Abona el cliente</span><b>${plata(total)}</b></div>
      <div><span>Abonás al proveedor${pct(proveedor, total)}</span><b>${proveedor ? "−" : ""}${plata(proveedor)}</b></div>
      <div class="reparto-gan${queda < total * 0.2 ? " alerta" : ""}"><span>Tu ganancia${pct(queda, total)}</span><b>${plata(queda)}</b></div>
    </div>`;
  // Ganancia en Argentina vs Paraguay, en pesos (solo en el perfil)
  const pesos = n => "$" + Math.round(n || 0).toLocaleString("es-AR");
  const htmlDif = d => `<div class="reparto-dif${d < 0 ? " alerta" : ""}"><span>${d < 0 ? "Ganás de menos en PY" : "Ganás de más en PY"}</span><b>${d < 0 ? "−" : "+"}${pesos(Math.abs(d))}</b></div>`;
  function htmlComparar(id, quedaPY) {
    const c = S.comparar(), o = c && c.productos[id];
    if (!c || !(c.venta_peso > 0)) return "";
    const enPesos = Math.round(quedaPY / c.venta_peso);
    return `<div class="reparto comparar"><small>Tu ganancia por unidad, en pesos</small>
      <div><span>🇵🇾 Paraguay</span><b>${pesos(enPesos)}</b></div>
      ${o ? `<div><span>🇦🇷 Argentina</span><b>${pesos(o[0] - o[1])}</b></div>${htmlDif(enPesos - (o[0] - o[1]))}` : ""}
    </div>`;
  }
  const notaCambio = () => {
    const c = S.comparar();
    if (!c || !(c.venta_peso > 0)) return "";
    const f = c.fecha ? c.fecha.split("-").reverse().slice(0, 2).join("/") : "";
    return `<p class="ayuda nota-cambio">Ganancia de PY pasada a pesos: <b>Gs ${Number(c.venta_peso).toLocaleString("es-AR", { minimumFractionDigits: 2 })} por peso</b> (Cambios Chaco${f ? ", " + f : ""}). No incluye envíos, comisiones ni impuestos.</p>`;
  };
  const avisoReparto = t => `<div class="reparto"><div class="alerta">${t}</div></div>`;
  // Mili, la guía de la tienda: "" | feliz | pensando | risa | sorpresa
  const mili = (cara, clase) => `<img class="mili ${clase || ""}" src="img/mili/mili${cara ? "-" + cara : ""}.png" alt="Mili">`;
  const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  // Fotos extra de un producto, sin repetir la principal
  const fotosExtra = p => [...new Set((p.fotos || []).filter(f => f && f !== p.foto))];
  const svgSinFoto = '<div class="sin-foto"><svg width="34" height="34" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M21 19V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2ZM8.5 13.5l2.5 3 3.5-4.5 4.5 6H5l3.5-4.5Z"/></svg>Foto pronto</div>';
  const foto = (p, clase) => p.foto ? `<img src="${esc(p.foto)}" alt="${esc(p.nombre)}" loading="lazy"${clase ? ` class="${clase}"` : ""}>` : svgSinFoto;

  // ---------- WhatsApp ----------
  const ICONO_WA = '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z"/></svg>';
  const linkWa = texto => `https://wa.me/${C.WHATSAPP}?text=${encodeURIComponent(texto)}`;
  const botonWa = (texto, msj) => C.WHATSAPP ? `<a class="btn btn-wa" href="${esc(linkWa(msj))}" target="_blank" rel="noopener">${ICONO_WA}<span>${texto}</span></a>` : "";
  // Si está mirando un producto, el mensaje ya lleva el nombre
  function mensajeConsulta() {
    const id = location.hash.startsWith("#/p/") ? decodeURIComponent(location.hash.slice(4)) : "";
    const p = id && S.productos().find(x => x.id === id);
    return p ? `¡Hola milastorepy! 💖 Quería consultar por: ${p.nombre}` : "¡Hola milastorepy! 💖 Quería hacer una consulta.";
  }
  function actualizarWa(oculto) {
    if (!C.WHATSAPP) return;
    let b = document.getElementById("waFlotante");
    if (!b) {
      b = document.createElement("a");
      b.id = "waFlotante"; b.className = "wa-flotante"; b.target = "_blank"; b.rel = "noopener";
      b.setAttribute("aria-label", "Escribinos por WhatsApp");
      b.innerHTML = ICONO_WA;
      document.body.appendChild(b);
    }
    b.href = linkWa(mensajeConsulta());
    b.hidden = oculto;
  }

  function toast(t) {
    const el = document.getElementById("toast");
    el.textContent = t;
    el.classList.add("ver");
    clearTimeout(toast._t);
    toast._t = setTimeout(() => el.classList.remove("ver"), 2000);
  }

  // ---------- pedido (carrito) ----------
  function pedido() {
    try { return JSON.parse(localStorage.getItem(CLAVE_PEDIDO)) || {}; } catch (e) { return {}; }
  }
  function guardarPedido(p) { localStorage.setItem(CLAVE_PEDIDO, JSON.stringify(p)); actualizarBarra(); }
  // En el carrito, un producto con opciones se guarda como "id|codigo" (o "id|codigo,codigo" en los kits)
  const idDe = k => k.split("|")[0];
  const opsDe = k => k.includes("|") ? k.slice(k.indexOf("|") + 1).split(",") : null;
  const llevaOpciones = id => S.pasos(id).length > 0;
  function opsValidas(id, ops) {
    const ps = S.pasos(id);
    return !ps.length || (!!ops && ops.length === ps.length && ps.every((x, i) => x.tonos.some(y => y.codigo === ops[i])));
  }
  function textoOps(id, ops) {
    const ps = S.pasos(id);
    if (!ps.length || !ops) return "";
    return ps.map((x, i) => { const y = x.tonos.find(z => z.codigo === ops[i]); return y ? (ps.length > 1 ? x.etiqueta + ": " : "") + y.nombre : ""; }).filter(Boolean).join(", ");
  }
  const hayOpciones = id => S.pasos(id).every(x => x.tonos.length);
  // Unidades de cada producto, sumando todos sus tonos
  function cuentas() {
    const r = {};
    Object.entries(pedido()).forEach(([k, n]) => { r[idDe(k)] = (r[idDe(k)] || 0) + n; });
    return r;
  }
  function itemsPedido() {
    const prods = S.productos(), usado = {};
    return Object.entries(pedido())
      .map(([clave, cant]) => ({ clave, ops: opsDe(clave), prod: prods.find(x => x.id === idDe(clave)), cant }))
      .filter(i => i.prod && i.prod.visible && disponible(i.prod) > 0)
      .map(i => {
        const cant = Math.min(i.cant, disponible(i.prod) - (usado[i.prod.id] || 0));
        usado[i.prod.id] = (usado[i.prod.id] || 0) + cant;
        return { ...i, cant, falta: !opsValidas(i.prod.id, i.ops), opciones: textoOps(i.prod.id, i.ops) };
      })
      .filter(i => i.cant > 0);
  }
  function cambiarCantidad(clave, delta) {
    const p = pedido(), id = idDe(clave);
    const prod = S.productos().find(x => x.id === id);
    if (!prod) return;
    if (delta > 0 && !opsValidas(id, opsDe(clave))) { elegirOpciones(id, clave); return; }
    const otros = (cuentas()[id] || 0) - (p[clave] || 0);
    const nueva = Math.max(0, Math.min(disponible(prod) - otros, (p[clave] || 0) + delta));
    if (nueva === 0) delete p[clave]; else p[clave] = nueva;
    guardarPedido(p);
    if (delta > 0 && !prod.encargo && nueva + otros === prod.stock) toast(prod.stock === 1 ? "¡Es el último que queda!" : "Llegaste al stock disponible");
  }
  function repintar() {
    const y = window.scrollY, h = location.hash;
    if (h.startsWith("#/p/")) vistaProducto(decodeURIComponent(h.slice(4)));
    else if (h.startsWith("#/pedido")) { if (guardarDatos) guardarDatos(); vistaPedido(); }
    else if (h.startsWith("#/catalogo")) vistaCatalogo();
    else if (!h.startsWith("#/admin") && !h.startsWith("#/seguimiento")) vistaTienda();
    window.scrollTo(0, y);
  }
  let guardarDatos = null; // guarda lo escrito en el formulario antes de volver a dibujarlo
  const muestra = x => x.color ? `<i style="background:${/^#[0-9a-f]{6}$/i.test(x.color) ? x.color : "#fff"}"></i>` : "";
  // Ventana para elegir tono, sabor o color. Con "cambiar" reemplaza esa línea del carrito; si no, agrega una unidad.
  function elegirOpciones(id, cambiar, elegidas) {
    const prod = S.productos().find(x => x.id === id), ps = S.pasos(id);
    if (!prod || !ps.length) return;
    const enCarrito = cambiar && pedido()[cambiar];
    const sel = ps.map((x, i) => { const c = (elegidas || [])[i] || (enCarrito ? (opsDe(cambiar) || [])[i] : null); return x.tonos.some(y => y.codigo === c) ? c : null; });
    const m = abrirModal(`
      <div class="elegir">
        <button type="button" class="elegir-x" data-cerrar aria-label="Cerrar">✕</button>
        <h2>${esc(prod.nombre)}</h2>
        <div id="elPasos"></div>
        ${ps.some(x => x.tonos.some(y => y.color)) ? '<p class="ayuda">Los colores son orientativos: pueden variar según la pantalla, la piel o las uñas.</p>' : ""}
        <button type="button" class="btn" id="elListo"></button>
      </div>`);
    const listo = m.el.querySelector("#elListo");
    const estado = () => {
      const falta = ps.findIndex((x, i) => !sel[i]);
      listo.disabled = falta >= 0;
      listo.textContent = falta < 0 ? (enCarrito ? "Guardar" : "Agregar al pedido") : !ps[falta].tonos.length ? "Sin opciones por ahora" : "Elegí: " + ps[falta].etiqueta.toLowerCase();
      ps.forEach((x, i) => {
        const y = x.tonos.find(z => z.codigo === sel[i]);
        m.el.querySelector(`[data-elegido="${i}"]`).textContent = y ? y.nombre : "Sin elegir";
      });
      m.el.querySelectorAll("[data-tono]").forEach(b => b.setAttribute("aria-pressed", String(sel[b.dataset.paso] === b.dataset.tono)));
    };
    m.el.querySelector("#elPasos").innerHTML = ps.map((x, i) => `
      <div class="elegir-paso" role="group" aria-label="${esc(x.etiqueta)}">
        <p><b>${esc(x.etiqueta)}:</b> <span data-elegido="${i}"></span></p>
        <div class="tonos">${x.tonos.map(y => `<button type="button" class="tono${y.color ? "" : " sin-color"}" data-paso="${i}" data-tono="${esc(y.codigo)}">${muestra(y)}<span>${esc(y.nombre)}</span>${y.ultimos ? "<small>Últimos</small>" : ""}</button>`).join("")}</div>
      </div>`).join("");
    m.el.querySelectorAll("[data-tono]").forEach(b => b.onclick = () => { sel[b.dataset.paso] = b.dataset.tono; estado(); });
    listo.onclick = () => {
      const clave = id + "|" + sel.join(",");
      m.cerrar();
      if (enCarrito) {
        const p = pedido(), n = p[cambiar];
        if (clave !== cambiar) { delete p[cambiar]; p[clave] = (p[clave] || 0) + n; guardarPedido(p); }
      } else {
        const antes = cuentas()[id] || 0;
        cambiarCantidad(clave, 1);
        toast((cuentas()[id] || 0) > antes ? (ps.length > 1 ? "Agregado a tu pedido" : "Agregado: " + textoOps(id, sel)) : "Llegaste al máximo de este producto");
      }
      repintar();
    };
    estado();
  }
  function actualizarBarra() {
    const items = itemsPedido();
    const unidades = items.reduce((a, i) => a + i.cant, 0);
    const u2 = C.PROMO2 ? items.filter(i => i.prod.promo2).reduce((a, i) => a + i.cant, 0) : 0;
    const total = Math.max(0, items.reduce((a, i) => a + i.cant * i.prod.precio, 0) - Math.floor(u2 / 2) * (C.PROMO2 ? C.PROMO2.monto : 0));
    const enPedido = location.hash.startsWith("#/pedido");
    const enAdmin = location.hash.startsWith("#/admin");
    document.getElementById("barraPedido").hidden = !unidades || enPedido || enAdmin;
    document.getElementById("barraTexto").textContent = `Ver pedido · ${unidades} ${unidades === 1 ? "producto" : "productos"}`;
    document.getElementById("barraTotal").textContent = totalDe(total, items.some(i => !(i.prod.precio > 0)));
    const c = document.getElementById("contadorTop");
    c.hidden = !unidades;
    if (c.textContent !== String(unidades) && unidades) { const b = document.getElementById("btnPedidoTop"); b.classList.remove("salta"); void b.offsetWidth; b.classList.add("salta"); }
    c.textContent = unidades;
    document.getElementById("btnPedidoTop").hidden = enAdmin;
    document.getElementById("btnMenu").hidden = document.getElementById("linkProductos").hidden = enAdmin;
    actualizarWa(enAdmin || (enPedido && unidades > 0)); // en el carrito ya hay un botón de WhatsApp
  }

  // ---------- TIENDA ----------
  const norm = t => String(t || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
  const FRASES = [
    "Te contesta una persona, no un bot.",
    "Si no lo tenemos, te lo conseguimos.",
    "Perfumes y cosmética, a tu manera.",
    "Pedís hoy, coordinamos la entrega.",
    "Regalar bien no tiene que salir caro."
  ];

  function carrusel(titulo, bajada, lista, ped, id) {
    if (!lista.length) return "";
    return `
      <section class="seccion" id="${id}">
        <div class="seccion-top">
          <div><h2>${titulo}</h2>${bajada ? `<p>${bajada}</p>` : ""}</div>
        </div>
        <div class="fila-scroll">${lista.map(p => tarjeta(p, ped[p.id] || 0)).join("")}</div>
      </section>`;
  }

  function vistaTienda() {
    const prods = S.productos().filter(p => p.visible);
    const cats = ["Todo", ...new Set(prods.map(p => p.categoria))];
    if (!cats.includes(filtro)) filtro = "Todo";
    const q = norm(busqueda.trim());
    const rango = p => p.stock > 0 ? 0 : p.encargo ? 1 : 2;
    const lista = prods
      .filter(p => filtro === "Todo" || p.categoria === filtro)
      .filter(p => !q || q.split(/\s+/).every(w => textoBusqueda(p).includes(w)))
      .sort((a, b) => rango(a) - rango(b));
    const ped = cuentas();
    const enfoque = q || filtro !== "Todo";
    const enStock = prods.filter(p => p.stock > 0);
    const regalitos = prods.filter(p => p.precio > 0 && p.precio < 47500 && !["Perfumes árabes", "Combos"].includes(p.categoria)).sort((a, b) => a.precio - b.precio).slice(0, 12);
    const estrellas = (C.ESTRELLAS || []).map(id => prods.find(p => p.id === id)).filter(p => p && disponible(p) > 0);
    const rebajados = (() => { if (!C.SUPER_REBAJA) return []; const R = C.SUPER_REBAJA, todos = prods.filter(p => superRebaja(p) && disponible(p) > 0);
      const prim = (R.primeros || []).map(id => todos.find(p => p.id === id)).filter(Boolean);
      return [...prim, ...todos.filter(p => p.categoria === "Perfumes árabes"), ...todos].filter((p, i, a) => a.indexOf(p) === i).slice(0, 12); })();
    const maxRebaja = rebajados.reduce((a, p) => Math.max(a, pctRebaja(p)), 0);
    const arabes = prods.filter(p => p.categoria === "Perfumes árabes");
    const N = C.NAVIDAD && window.BnzNavidad;
    const esNavidad = p => p.categoria === "Combos" && /navide|amigo invisible/i.test(p.nombre);
    const combosNavidad = prods.filter(esNavidad);
    const combos = prods.filter(p => p.categoria === "Combos" && !(N && esNavidad(p)));
    const amigo = [...combosNavidad.filter(p => p.precio < 47500), ...regalitos];
    const regalos = [...new Map([...combosNavidad, ...combos, ...regalitos].map(p => [p.id, p])).values()];
    const buscador = `<div class="buscador"><input type="search" id="buscar" placeholder="¿Qué estás buscando?" value="${esc(busqueda)}" aria-label="Buscar productos"></div>`;

    const portada = () => `
      ${cuponVigente() ? `<button class="bienvenida-barra" id="promo" aria-label="Copiar código de descuento">
        ${mili("feliz", "mili-chico")}
        <span class="bb-txt"><b>${C.CUPON_PCT}% OFF</b> <code>${esc(C.CUPON)}</code></span>
        <span class="promo-cta">COPIAR</span>
      </button>` : ""}

      <section class="hero ${N ? "hero-navidad" : ""}">
        <h1>${N ? "Nos preparamos<br>para Navidad" : "Perfumes<br>y cosmética"}</h1>
        ${sello()}
        <div class="hero-botones">
          <a href="#/catalogo" class="btn-hero">Ver productos</a>
        </div>
      </section>
    `;
    app.innerHTML = `
      ${C.MUESTRA ? '<div class="aviso-demo">Los precios y la entrega se confirman al coordinar.</div>' : ""}
      ${N ? N.guirnalda(16) : ""}
      <section class="cat-inicio" id="categorias">
        ${buscador}
        ${enfoque ? "" : `<nav class="cat-nav" aria-label="Categorías"><a class="chip todos" href="#/catalogo">Todos (${prods.length})</a>${categorias(prods).map(x => `<a class="chip" href="#/catalogo/${encodeURIComponent(x)}">${esc(nombreCat(x))}</a>`).join("")}</nav>`}
      </section>
      ${enfoque ? "" : portada()}
      ${!enfoque && C.DESTACADO ? (() => { const ds = C.DESTACADO.productos.map(id => prods.find(p => p.id === id)).filter(Boolean); return ds.length ? `
      <section class="destacado">
        <div class="seccion-top"><div>${C.DESTACADO.kicker ? `<span class="hero-kicker">${esc(C.DESTACADO.kicker)}</span>` : ""}<h2>${esc(C.DESTACADO.titulo)}</h2></div>${C.DESTACADO.ver ? `<a class="destacado-ver" href="#/catalogo/${encodeURIComponent(C.DESTACADO.ver)}">Ver todas →</a>` : ""}</div>
        <div class="destacado-grilla">${ds.map(p => `
          <div class="destacado-item">
            <a class="destacado-foto" href="#/p/${encodeURIComponent(p.id)}" data-ver aria-label="Ver ${esc(p.nombre)}"><img src="${esc(p.foto)}" alt="${esc(p.nombre)}" loading="lazy"></a>
            <div class="destacado-pie">
              <a href="#/p/${encodeURIComponent(p.id)}" data-ver><b>${esc(p.nombre.replace(/ Candy Pop/i, ""))}</b>${enOferta(p) ? `<small class="destacado-antes"><s>${plata(p.precio_antes)}</s></small>` : ""}<span>${precioDe(p)}</span></a>
              <button class="destacado-mas" data-mas="${p.id}" aria-label="Agregar ${esc(p.nombre)}" ${(ped[p.id] || 0) >= disponible(p) ? "disabled" : ""}>${ped[p.id] ? ped[p.id] : "+"}</button>
            </div>
          </div>`).join("")}
        </div>
      </section>` : ""; })() : ""}
      ${enfoque ? "" : carrusel(C.SUPER_REBAJA ? C.SUPER_REBAJA.titulo : "", `Hasta ${maxRebaja}% menos · mujer, hombre y árabes${ofertaFin()} · <a href="#/catalogo/Perfumes%20mujer">Ver todos →</a>`, rebajados, ped, "rebajas")}
      ${enfoque ? "" : carrusel("Entrega inmediata ⚡", "", enStock, ped, "stock")}
      ${enfoque ? "" : carrusel("Estrellas ⭐", "", estrellas, ped, "estrellas")}
      ${enfoque ? "" : pasos()}
      ${"" /* 3/12: Mila sacó del inicio «Combos y regalos» (siguen en la categoría Combos) */}
      ${enfoque ? "" : `
      ${(C.VIDEOS || []).length ? `
      <section class="seccion">
        <div class="seccion-top"><div><h2>En video</h2></div></div>
        <div class="reels">${C.VIDEOS.slice(0, 4).map(v => `
          <div class="reel">
            <video src="${esc(v.src)}" poster="${esc(v.poster || "")}" muted loop playsinline preload="none" data-reel></video>
            <button class="sonido" data-sonido aria-label="Activar sonido: ${esc(v.titulo)}">🔇</button>
            <div class="reel-txt">${prods.some(p => p.id === v.producto && p.visible) ? `<a href="#/p/${esc(v.producto)}">Lo quiero</a>` : ""}</div>
          </div>`).join("")}
        </div>
      </section>` : ""}
`}

      ${enfoque ? `
      <section class="seccion" id="catalogo">
        <div class="seccion-top"><div><h2>${q ? "Resultados" : esc(filtro === "Arbell" ? "Cuidado personal" : filtro)}</h2><p>${lista.length} ${lista.length === 1 ? "producto" : "productos"} · <a href="#" id="limpiar">volver al inicio</a></p></div></div>
        <div class="chips" role="group" aria-label="Categorías">
          ${cats.filter(c => c !== "Todo" || q).map(c => `<button class="chip" data-cat="${esc(c)}" aria-pressed="${c === filtro}">${esc(c === "Arbell" ? "Cuidado personal" : c)}</button>`).join("")}
        </div>
        ${!q && filtro !== "Todo" && lista.some(conSena) ? avisoSena(lista.every(conSena) ? "Se encargan con seña" : "Algunos productos llevan seña", (lista.every(conSena) ? "" : "Son los que dicen «Con seña». ") + "Te confirmamos el monto al coordinar, antes de que pagues.") : ""}
        ${lista.length ? `<div class="grilla">${lista.map(p => tarjeta(p, ped[p.id] || 0)).join("")}</div>`
          : `<div class="vacio">${q ? "No lo encontramos. Escribinos y te lo conseguimos." : "Todavía no hay productos en esta categoría."}</div>`}
      </section>` : ""}

      ${enfoque ? "" : `
      <section class="ubicacion" id="envios">
        <h2>Entregas en San Lorenzo <img class="bandera" src="img/bandera.svg" alt="Bandera de Paraguay" width="24" height="16"></h2>
        <div class="mapa">
          <iframe title="Mapa de San Lorenzo, Departamento Central, Paraguay" loading="lazy" referrerpolicy="no-referrer"
            src="https://www.openstreetmap.org/export/embed.html?bbox=-57.576%2C-25.385%2C-57.442%2C-25.295&amp;layer=mapnik"></iframe>
          <span class="mapa-pin" aria-hidden="true">📍</span>
        </div>
        <a class="mapa-link" href="https://www.openstreetmap.org/?mlat=-25.3400&amp;mlon=-57.5090#map=13/-25.3400/-57.5090" target="_blank" rel="noopener">Ver mapa ↗</a>
      </section>`}

      <p class="pie"><a href="#/seguimiento">Seguí tu pedido</a>${S.esAdmin() ? ' · <a href="#/admin">Mi perfil</a>' : ""}<br>milastorepy</p>
    `;
    const irCatalogo = id => { const el = document.getElementById(id) || document.getElementById("catalogo") || document.getElementById("categorias"); if (el) el.scrollIntoView({ behavior: "smooth" }); };
    app.querySelectorAll("[data-cat]").forEach(b => b.onclick = () => {
      filtro = b.dataset.cat; vistaTienda();
    });
    app.querySelectorAll("[data-ir]").forEach(a => a.onclick = e => { e.preventDefault(); irCatalogo(a.dataset.ir); });
    // Al entrar al catálogo desde acá, no quedan una búsqueda ni filtros anteriores
    app.querySelectorAll('a[href^="#/catalogo"]').forEach(x => x.addEventListener("click", limpiarCatalogo));
    const limpiar = document.getElementById("limpiar");
    if (limpiar) limpiar.onclick = e => { e.preventDefault(); filtro = "Todo"; busqueda = ""; vistaTienda(); document.getElementById("categorias").scrollIntoView(); };
    const promoBtn = document.getElementById("promo"); if (promoBtn) promoBtn.onclick = () => copiarCodigo();
    // Videos: se reproducen solos (sin sonido) cuando se ven en pantalla
    const vids = app.querySelectorAll("[data-reel]");
    if (vids.length && "IntersectionObserver" in window) {
      const obs = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) e.target.play().catch(() => {}); else e.target.pause(); }), { threshold: 0.5 });
      vids.forEach(v => obs.observe(v));
    }
    app.querySelectorAll("[data-sonido]").forEach(b => b.onclick = () => {
      const v = b.parentElement.querySelector("video");
      vids.forEach(o => { if (o !== v) { o.muted = true; o.parentElement.querySelector("[data-sonido]").textContent = "🔇"; } });
      v.muted = !v.muted; b.textContent = v.muted ? "🔇" : "🔊"; if (!v.muted) v.play().catch(() => {});
    });
    const buscar = document.getElementById("buscar");
    buscar.oninput = () => {
      const estabaBuscando = !!document.getElementById("catalogo");
      busqueda = buscar.value;
      const pos = buscar.selectionStart;
      vistaTienda();
      const b2 = document.getElementById("buscar");
      b2.focus({ preventScroll: true }); b2.setSelectionRange(pos, pos);
      if (!!document.getElementById("catalogo") !== estabaBuscando) b2.scrollIntoView({ block: "center" });
    };
    const y = window.scrollY;
    app.querySelectorAll("[data-mas]").forEach(b => b.onclick = () => { const yy = window.scrollY; cambiarCantidad(b.dataset.mas, 1); vistaTienda(); window.scrollTo(0, yy); });
    app.querySelectorAll("[data-menos]").forEach(b => b.onclick = () => { const yy = window.scrollY; cambiarCantidad(b.dataset.menos, -1); vistaTienda(); window.scrollTo(0, yy); });
  }

  // ---------- CATÁLOGO COMPLETO (#/catalogo) ----------
  let catBusca = "", catOrden = "sector", catStock = false, catOferta = false; // se conservan al volver de un producto
  const CAT_ORDEN = ["Combos", "Perfumes mujer", "Perfumes hombre", "Perfumes árabes", "Fragancias Arbell", "Maquillaje", "Facial y cabello", "Arbell", "Hogar, chicos y bienestar"];
  const nombreCat = x => x === "Arbell" ? "Cuidado personal" : x;
  const textoBusqueda = p => norm([p.nombre, p.detalle, nombreCat(p.categoria), p.codigo, ...S.pasos(p.id).flatMap(x => x.tonos.map(y => y.nombre))].join(" "));
  function categorias(prods) {
    const lugar = x => { const i = CAT_ORDEN.indexOf(x); return i < 0 ? 99 : i; };
    return [...new Set(prods.map(p => p.categoria))].sort((a, b) => lugar(a) - lugar(b) || a.localeCompare(b, "es"));
  }
  function vistaCatalogo() {
    const prods = S.productos().filter(p => p.visible);
    const todas = categorias(prods);
    // La categoría va en el link: #/catalogo/Maquillaje. Vacío = todas
    let sel = "";
    try { sel = decodeURIComponent(location.hash.split("/")[2] || ""); } catch (e) {}
    if (!todas.includes(sel)) sel = "";
    // Se busca por nombre, detalle, sector, código y también por tono, aroma o sabor
    const textos = new Map(prods.map(p => [p.id, textoBusqueda(p)]));
    const ORDENES = [["sector", "Por categoría"], ["menor", "Menor precio"], ["mayor", "Mayor precio"], ["az", "De la A a la Z"]];
    app.innerHTML = `
      <section class="cat-todo">
        <div class="cat-titulo"><h2 id="catTitulo"></h2><span id="catCuenta" role="status"></span></div>
        <div class="buscador"><input type="search" id="catBuscar" placeholder="¿Qué estás buscando?" value="${esc(catBusca)}" aria-label="Buscar en todos los productos"></div>
        <div class="cat-barra">
          <label><span aria-hidden="true">↑↓ Ordenar</span><small id="catOrdenTxt" aria-hidden="true"></small>
            <select id="catOrden" aria-label="Ordenar los productos">${ORDENES.map(([v, x]) => `<option value="${v}" ${v === catOrden ? "selected" : ""}>${x}</option>`).join("")}</select></label>
          <button type="button" id="catFiltrar"><span><svg viewBox="0 0 24 24" width="17" height="17" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" d="M3 4h18l-7 9v6l-4 2v-8z"/></svg> Filtrar</span><small id="catFiltrosTxt"></small></button>
        </div>
        <div class="chips cat-chips" id="catChips" role="group" aria-label="Elegir categoría">${["", ...todas].map(x => `<button type="button" class="chip" data-sector="${esc(x)}">${x ? esc(nombreCat(x)) : "Todos"}</button>`).join("")}</div>
        <div id="catLista"></div>
        <div class="cat-final"><button type="button" id="catArriba">↑ Arriba</button><button type="button" id="catCompartir">Compartir</button></div>
      </section>
      <p class="pie"><a href="#/seguimiento">Seguí tu pedido</a><br>milastorepy</p>`;
    const $ = id => document.getElementById(id);
    const chips = $("catChips"), cab = document.querySelector("header.top");
    const alto = cab && getComputedStyle(cab).position === "sticky" ? cab.offsetHeight : 0;
    document.documentElement.style.setProperty("--cat-top", alto + "px");
    const hayStock = prods.some(p => p.stock > 0), hayOferta = prods.some(enOferta);
    if (!hayStock) catStock = false;
    if (!hayOferta) catOferta = false;
    // Búsqueda y filtros, sin contar la categoría
    const filtrados = () => {
      const pal = norm(catBusca.trim()).split(/\s+/).filter(Boolean);
      return prods.filter(p => pal.every(w => textos.get(p.id).includes(w)) && (!catStock || p.stock > 0) && (!catOferta || enOferta(p)));
    };
    const pintar = () => {
      const ped = cuentas(), enTodas = filtrados(), lista = sel ? enTodas.filter(p => p.categoria === sel) : enTodas;
      const activos = [sel && nombreCat(sel), catStock && "Entrega inmediata", catOferta && "Precio especial"].filter(Boolean);
      $("catTitulo").textContent = sel ? nombreCat(sel) : "Productos";
      $("catOrdenTxt").textContent = catOrden === "sector" ? "" : ORDENES.find(x => x[0] === catOrden)[1];
      $("catFiltrosTxt").textContent = activos.length > 1 ? activos.length + " filtros" : activos[0] || "";
      const agotado = p => disponible(p) > 0 ? 0 : 1; // lo que no se puede pedir va al final
      const az = (a, b) => a.nombre.localeCompare(b.nombre, "es");
      const precio = p => p.precio > 0 ? p.precio : Infinity; // sin precio, al final
      const grilla = l => `<div class="grilla">${l.map(p => tarjeta(p, ped[p.id] || 0)).join("")}</div>`;
      $("catCuenta").textContent = `${lista.length} ${lista.length === 1 ? "producto" : "productos"}`;
      const cats = categorias(lista);
      chips.querySelectorAll("[data-sector]").forEach(b => b.setAttribute("aria-pressed", String(b.dataset.sector === sel)));
      if (!lista.length && enTodas.length) {
        $("catLista").innerHTML = `<div class="vacio"><p>No está en ${esc(nombreCat(sel))}, pero sí en otra categoría.</p><button type="button" class="btn" id="catEnTodas">Ver en todas (${enTodas.length})</button></div>`;
        $("catEnTodas").onclick = () => elegir("");
      } else if (!lista.length && (catStock || catOferta)) {
        $("catLista").innerHTML = '<div class="vacio"><p>No hay productos con esos filtros.</p><button type="button" class="btn" id="catSinFiltros">Quitar filtros</button></div>';
        $("catSinFiltros").onclick = () => { catStock = catOferta = false; pintar(); };
      } else if (!lista.length) $("catLista").innerHTML = '<div class="vacio">No lo encontramos. Probá con otra palabra o escribinos y te lo conseguimos.</div>';
      else if (catOrden === "sector") $("catLista").innerHTML = cats.map(x => {
        const l = lista.filter(p => p.categoria === x);
        l.sort((a, b) => agotado(a) - agotado(b) || (b.stock > 0) - (a.stock > 0));
        return `<div class="cat-sector">${sel ? "" : `<h3>${esc(nombreCat(x))}</h3>`}${grilla(l)}</div>`;
      }).join("");
      else {
        const valor = (a, b) => precio(a) === precio(b) ? 0 : catOrden === "menor" || precio(a) === Infinity || precio(b) === Infinity ? (precio(a) < precio(b) ? -1 : 1) : precio(b) - precio(a);
        $("catLista").innerHTML = grilla([...lista].sort((a, b) => agotado(a) - agotado(b) || (catOrden === "az" ? 0 : valor(a, b)) || az(a, b)));
      }
      const cambiar = (b, n) => { const y = window.scrollY; cambiarCantidad(b, n); if (!document.querySelector(".elegir")) { pintar(); window.scrollTo(0, y); } };
      $("catLista").querySelectorAll("[data-mas]").forEach(b => b.onclick = () => cambiar(b.dataset.mas, 1));
      $("catLista").querySelectorAll("[data-menos]").forEach(b => b.onclick = () => cambiar(b.dataset.menos, -1));
    };
    const verChip = () => { const b = [...chips.children].find(x => x.dataset.sector === sel); if (b) chips.scrollLeft = b.offsetLeft - 16; };
    function elegir(x) {
      sel = x;
      history.replaceState(null, "", "#/catalogo" + (x ? "/" + encodeURIComponent(x) : "")); // no recarga la pantalla
      pintar(); verChip();
      if ($("catLista").getBoundingClientRect().top < alto + chips.offsetHeight) $("catLista").scrollIntoView();
    }
    chips.querySelectorAll("[data-sector]").forEach(b => b.onclick = () => elegir(b.dataset.sector));
    $("catFiltrar").onclick = () => {
      let cat = sel;
      const antes = [catStock, catOferta];
      const m = abrirModal(`
        <div class="cat-filtros">
          <button type="button" class="elegir-x" data-cerrar aria-label="Cerrar sin cambiar los filtros">✕</button>
          <h2>Filtrar</h2>
          ${hayStock ? `<label class="check"><input type="checkbox" id="fStockYa" ${catStock ? "checked" : ""}> ⚡ Entrega inmediata</label>` : ""}
          ${hayOferta ? `<label class="check"><input type="checkbox" id="fOferta" ${catOferta ? "checked" : ""}> Precio especial</label>` : ""}
          <p><b>Categoría</b></p>
          <div class="cat-opciones" role="group" aria-label="Categoría">${["", ...todas].map(x => `<button type="button" data-f="${esc(x)}"><span>${x ? esc(nombreCat(x)) : "Todas"}</span><small></small></button>`).join("")}</div>
          <div class="cat-pie"><button type="button" class="btn linea" id="fLimpiar">Limpiar</button><button type="button" class="btn" id="fVer"></button></div>
        </div>`);
      const q = x => m.el.querySelector(x), st = q("#fStockYa"), of = q("#fOferta");
      const ver = () => {
        // Cuenta con lo marcado en la ventana, pero no cambia la lista hasta tocar «Ver»
        const g = [catStock, catOferta];
        catStock = !!(st && st.checked); catOferta = !!(of && of.checked);
        const l = filtrados();
        [catStock, catOferta] = g;
        m.el.querySelectorAll("[data-f]").forEach(b => {
          b.setAttribute("aria-pressed", String(b.dataset.f === cat));
          b.querySelector("small").textContent = b.dataset.f ? l.filter(p => p.categoria === b.dataset.f).length : l.length;
        });
        const n = cat ? l.filter(p => p.categoria === cat).length : l.length;
        q("#fVer").textContent = `Ver ${n} ${n === 1 ? "producto" : "productos"}`;
      };
      m.el.querySelectorAll("[data-f]").forEach(b => b.onclick = () => { cat = b.dataset.f; ver(); });
      [st, of].forEach(x => { if (x) x.onchange = ver; });
      q("#fLimpiar").onclick = () => { cat = ""; [st, of].forEach(x => { if (x) x.checked = false; }); ver(); };
      q("#fVer").onclick = () => {
        catStock = !!(st && st.checked); catOferta = !!(of && of.checked);
        m.cerrar();
        if (cat !== sel || catStock !== antes[0] || catOferta !== antes[1]) elegir(cat);
      };
      ver();
    };
    $("catBuscar").oninput = e => { catBusca = e.target.value; pintar(); };
    $("catOrden").onchange = e => { catOrden = e.target.value; pintar(); };
    $("catArriba").onclick = () => window.scrollTo({ top: 0, behavior: "smooth" });
    $("catCompartir").onclick = async () => {
      const url = location.origin + location.pathname + "#/catalogo" + (sel ? "/" + encodeURIComponent(sel) : ""), texto = (sel ? `Mirá ${nombreCat(sel)} en ` : "Mirá el catálogo completo de ") + "milastorepy 💖";
      if (navigator.share) { try { await navigator.share({ title: "Catálogo de milastorepy", text: texto, url }); } catch (e) {} return; }
      try { await navigator.clipboard.writeText(`${texto} ${url}`); toast("Link del catálogo copiado"); } catch (e) { toast(url); }
    };
    pintar(); verChip();
  }

  // ---------- menú de arriba ----------
  const limpiarCatalogo = () => { catBusca = ""; catStock = catOferta = false; volverScroll = 0; };
  document.getElementById("linkProductos").addEventListener("click", limpiarCatalogo);
  document.getElementById("btnMenu").onclick = () => {
    if (document.querySelector(".modal-fondo")) return;
    const prods = S.productos().filter(p => p.visible);
    const fila = (url, txt, n) => `<a href="${url}"><span>${txt}</span>${n === undefined ? "" : `<small>${n}</small>`}</a>`;
    const m = abrirModal(`
      <div class="menu-lista">
        <button type="button" class="elegir-x" data-cerrar aria-label="Cerrar el menú">✕</button>
        <h2>Productos</h2>
        <nav aria-label="Menú">
          ${fila("#/catalogo", "<b>Todos los productos</b>", prods.length)}
          ${categorias(prods).map(x => fila("#/catalogo/" + encodeURIComponent(x), esc(nombreCat(x)), prods.filter(p => p.categoria === x).length)).join("")}
        </nav>
        <nav class="menu-mas" aria-label="Más"><button type="button" id="menuFinder">✨ Encontrá tu perfume</button>${fila("#/", "Inicio")}${fila("#/seguimiento", "Seguí tu pedido")}</nav>
      </div>`);
    const b = document.getElementById("btnMenu");
    const tecla = e => {
      if (!m.el.isConnected) { document.removeEventListener("keydown", tecla); return; }
      if (e.key === "Escape") { m.cerrar(); document.removeEventListener("keydown", tecla); b.focus(); }
    };
    document.addEventListener("keydown", tecla);
    m.el.querySelector("[data-cerrar]").focus();
    m.el.querySelector("#menuFinder").onclick = () => { m.cerrar(); finder(); };
    m.el.querySelectorAll(".menu-lista a").forEach(a => a.onclick = e => {
      e.preventDefault(); m.cerrar();
      const h = a.getAttribute("href");
      if (h.startsWith("#/catalogo")) limpiarCatalogo();
      if (h === "#/") { filtro = "Todo"; busqueda = ""; volverScroll = 0; }
      if ((location.hash || "#/") === h) ruta(); else location.hash = h; // si ya está ahí, la muestra desde el principio
    });
  };

  async function copiarCodigo() {
    localStorage.setItem("bnzpy_codigo", C.CUPON);
    try { await navigator.clipboard.writeText(C.CUPON); } catch (e) {}
    toast(`Código ${C.CUPON} guardado: se aplica en tu pedido`);
  }

  // ---------- bienvenida ----------
  // Estreno de la tienda: aparece una sola vez por persona
  function bienvenida() {
    if (document.body.classList.contains("en-pausa")) return;
    if (localStorage.getItem("bnzpy_estreno") || location.hash.startsWith("#/admin")) return;
    localStorage.setItem("bnzpy_estreno", "1");
    setTimeout(() => {
      if (location.hash.startsWith("#/admin") || document.querySelector(".modal-fondo")) return;
      const m = abrirModal(`
        <div class="bienvenida estreno">
          ${mili("feliz", "mili-bienvenida")}
          <h2>Estrenamos<br>tienda online</h2>
          ${sello()}
          <div class="botones">
            <button class="btn" id="bvVer">${hayPromo() ? "Ver ofertas" : "Ver la tienda"}</button>
            <button class="btn linea" data-cerrar>Ahora no</button>
          </div>
          <p class="ayuda">${hayPromo() ? `En productos seleccionados${ofertaFin()}.` : "Entregas en San Lorenzo"}</p>
        </div>`);
      m.el.classList.add("modal-centro");
      confeti(120);
      m.el.querySelector("#bvVer").onclick = () => {
        m.cerrar(); confeti(60);
        if (!document.getElementById("estrellas")) location.hash = "#/";
        setTimeout(() => { const el = document.getElementById("estrellas") || document.getElementById("categorias"); if (el) el.scrollIntoView({ behavior: "smooth" }); }, 150);
      };
    }, 350);
  }

  // ---------- perfume finder ----------
  const AROMAS = {
    dulce: { t: "Dulce y gourmand", d: "Vainilla, caramelo, ámbar", k: ["dulce", "gourmand", "vainilla", "ambar", "ambarado"] },
    floral: { t: "Floral", d: "Flores, rosa, jazmín", k: ["floral", "tuberosa", "violeta", "aldehidica"] },
    fresco: { t: "Fresco y cítrico", d: "Limpio, acuático, liviano", k: ["citric", "acuatic", "acuoso", "fresco", "aromatic", "fougere"] },
    intenso: { t: "Intenso", d: "Oriental, especiado, madera", k: ["oriental", "especiad", "amaderad", "chipre", "almizcle"] }
  };
  function finder() {
    const r = {};
    const m = abrirModal(`<div id="fd"></div>`);
    const paso = n => {
      const fd = m.el.querySelector("#fd");
      const top = `<div class="fd-top"><span class="hero-kicker">Perfume finder · ${Math.min(n, 3)}/3</span><button class="link-x" data-cerrar aria-label="Cerrar">✕</button></div>`;
      const opciones = (preg, clave, ops) => {
        fd.innerHTML = `${top}<h2>${preg}</h2><div class="fd-ops">${ops.map(([v, t, d]) => `<button class="fd-op" data-v="${v}"><b>${t}</b>${d ? `<small>${d}</small>` : ""}</button>`).join("")}</div>`;
        fd.querySelectorAll("[data-cerrar]").forEach(b => b.onclick = m.cerrar);
        fd.querySelectorAll(".fd-op").forEach(b => b.onclick = () => { r[clave] = b.dataset.v; paso(n + 1); });
      };
      if (n === 1) return opciones("¿Para quién es?", "para", [["F", "Para mí (femenino)"], ["M", "Para él (masculino)"], ["", "Me da igual"]]);
      if (n === 2) return opciones("¿Qué aroma te gusta?", "aroma", Object.entries(AROMAS).map(([v, a]) => [v, a.t, a.d]));
      if (n === 3) return opciones("¿Para cuándo?", "momento", [["dia", "De día", "Para todos los días"], ["noche", "De noche", "Salidas y ocasiones"]]);
      // resultado
      const a = AROMAS[r.aroma];
      const extra = r.momento === "noche" ? AROMAS.intenso.k.concat(AROMAS.dulce.k) : AROMAS.fresco.k.concat(AROMAS.floral.k);
      const puntos = p => {
        const t = norm(p.detalle);
        return a.k.filter(k => t.includes(k)).length * 3 + extra.filter(k => t.includes(k)).length + (p.categoria === "Perfumes árabes" ? 0.5 : 0);
      };
      const res = S.productos()
        .filter(p => p.visible && /^Perfumes/.test(p.categoria) && (!r.para || String(p.codigo || "").startsWith(r.para)))
        .map(p => ({ p, s: puntos(p) })).filter(x => x.s >= 3).sort((x, y) => y.s - x.s).slice(0, 6).map(x => x.p);
      const ped = cuentas();
      fd.innerHTML = `${top.replace(/· \d\/3/, "· tu resultado")}
        <h2>${res.length ? "Estos van con vos ✨" : "Mmm, no encontramos uno justo"}</h2>
        <p class="ayuda">${res.length ? `Aroma ${a.t.toLowerCase()}, ${r.momento === "noche" ? "para la noche" : "para el día"}.` : "Escribinos y te recomendamos uno."}</p>
        <div class="fd-res">${res.map(p => `
          <div class="fila-item">
            <div class="mini">${p.foto ? `<img src="${esc(p.foto)}" alt="">` : ""}</div>
            <div><h4>${esc(p.nombre)}</h4><small>${esc(p.detalle)}</small></div>
            <button class="btn" style="width:auto;padding:10px 12px" data-fmas="${p.id}">${ped[p.id] ? "✓" : "+"}</button>
          </div>`).join("")}</div>
        <div class="botones"><button class="btn linea" id="fdOtra">Probar de nuevo</button></div>`;
      fd.querySelectorAll("[data-cerrar]").forEach(b => b.onclick = () => { m.cerrar(); repintar(); });
      fd.querySelector("#fdOtra").onclick = () => { Object.keys(r).forEach(k => delete r[k]); paso(1); };
      fd.querySelectorAll("[data-fmas]").forEach(b => b.onclick = () => { if (!cuentas()[b.dataset.fmas]) cambiarCantidad(b.dataset.fmas, 1); b.textContent = "✓"; toast("Agregado a tu pedido"); });
    };
    paso(1);
  }

  // ---------- confeti ----------
  function confeti(cantidad = 160) {
    if (window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const cv = document.createElement("canvas");
    cv.className = "confeti";
    document.body.appendChild(cv);
    const ctx = cv.getContext("2d");
    const W = cv.width = innerWidth * devicePixelRatio, H = cv.height = innerHeight * devicePixelRatio;
    const colores = ["#D9307F", "#FF5FA8", "#FFC93C", "#2FBF71", "#8B5CF6", "#FFFFFF"];
    const ps = Array.from({ length: cantidad }, () => ({
      x: W / 2 + (Math.random() - .5) * W * .3, y: H * .45,
      vx: (Math.random() - .5) * 22 * devicePixelRatio, vy: (-Math.random() * 22 - 8) * devicePixelRatio,
      r: (Math.random() * 6 + 4) * devicePixelRatio, rot: Math.random() * 6, vr: (Math.random() - .5) * .4,
      c: colores[Math.floor(Math.random() * colores.length)]
    }));
    let t = 0;
    (function cuadro() {
      t++;
      ctx.clearRect(0, 0, W, H);
      ps.forEach(p => {
        p.vy += .6 * devicePixelRatio; p.vx *= .99; p.x += p.vx; p.y += p.vy; p.rot += p.vr;
        ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot);
        ctx.fillStyle = p.c; ctx.strokeStyle = "#D9307F"; ctx.lineWidth = devicePixelRatio * .6;
        ctx.fillRect(-p.r / 2, -p.r / 4, p.r, p.r / 2); ctx.strokeRect(-p.r / 2, -p.r / 4, p.r, p.r / 2);
        ctx.restore();
      });
      if (t < 170) requestAnimationFrame(cuadro); else cv.remove();
    })();
  }

  // «Elegir tono», «Elegir sabor»… En los kits, «Elegir opciones»
  const textoBoton = id => { const ps = S.pasos(id); return ps.length === 1 ? ps[0].etiqueta.toLowerCase() : "opciones"; };
  // El precio vale solo llevando 2: tiene que verse siempre al lado del precio
  const llevando2 = p => /llevando 2/i.test(p.detalle || "");
  const detalleFicha = p => (p.detalle || "").split(" · ").filter(x => !/^precio c\/u llevando 2$/i.test(x.trim())).map(x => x.replace(/^llevando 2, (iguales o diferentes)$/i, "$1")).join(" · ");
  function tarjeta(p, cant) {
    let badge = "";
    // «A pedido» se ve en la ficha y en el carrito; acá solo lo que cambia la compra
    if (p.encargo && p.stock <= 0) badge = "";
    else if (p.stock <= 0) badge = '<span class="badge agotado">Sin stock</span>';
    else if (p.stock === 1) badge = '<span class="badge ultimo">¡Último!</span>';
    else if (p.stock <= 3) badge = `<span class="badge">Quedan ${p.stock}</span>`;
    if (!badge && superRebaja(p)) badge = `<span class="badge rebaja">🔥 −${pctRebaja(p)}%</span>`;

    let acciones;
    const max = disponible(p);
    if (max <= 0) acciones = '<button class="btn" disabled>Sin stock</button>';
    else if (llevaOpciones(p.id)) acciones = hayOpciones(p.id)
      ? `<button class="btn" data-mas="${p.id}" ${cant >= max ? "disabled" : ""}>${cant ? `✓ ${cant} · Sumar` : "Elegir"}</button>` : '<button class="btn" disabled>Sin opciones</button>';
    else if (!cant) acciones = `<button class="btn" data-mas="${p.id}">Agregar</button>`;
    else acciones = `
      <div class="cantidad">
        <button data-menos="${p.id}" aria-label="Sacar uno">−</button>
        <span aria-live="polite">${cant}</span>
        <button data-mas="${p.id}" aria-label="Sumar uno" ${cant >= max ? "disabled" : ""}>+</button>
      </div>`;

    return `
      <article class="card">
        <a class="card-foto" href="#/p/${encodeURIComponent(p.id)}" data-ver aria-label="Ver ${esc(p.nombre)}">${foto(p)}${(() => { const f2 = fotosExtra(p)[0]; return f2 ? `<img class="foto-2" src="${esc(f2)}" alt="" loading="lazy">` : ""; })()}${badge}</a>
        <div class="card-cuerpo">
          <span class="card-cat">${esc(p.categoria)}</span>
          <h3><a href="#/p/${encodeURIComponent(p.id)}" data-ver>${esc(p.nombre)}</a></h3>
          ${chipSena(p)}${llevando2(p) ? '<span class="card-detalle">Precio c/u llevando 2</span>' : ""}${chipPromo2(p, "card-detalle")}
          <span class="card-precio${enOferta(p) ? " oferta" : ""}">${enOferta(p) ? `<s>${plata(p.precio_antes)}</s>` : ""}${precioDe(p)}</span>
          <div class="acciones">${acciones}</div>
        </div>
      </article>`;
  }

  // ---------- FICHA DE PRODUCTO ----------
  let volverScroll = 0;
  document.addEventListener("click", e => {
    if (e.target.closest("[data-ver]") && !location.hash.startsWith("#/p/")) volverScroll = window.scrollY;
  }, true);

  function vistaProducto(id) {
    const p = S.productos().find(x => x.id === id && x.visible);
    if (!p) { app.innerHTML = `<div class="vacio"><h2 class="titulo">No encontramos ese producto</h2><a class="btn" href="#/">Ver la tienda</a></div>`; return; }
    S.evento("producto", p.id);
    const fotos = [p.foto, ...fotosExtra(p)].filter(Boolean);
    const cant = cuentas()[p.id] || 0;
    const pasosP = S.pasos(p.id);
    const max = disponible(p);
    const parecidos = S.productos().filter(x => x.visible && x.id !== p.id && x.categoria === p.categoria).slice(0, 10);
    let badge = "";
    if (p.encargo && p.stock <= 0) badge = '<span class="badge encargo">A pedido</span>';
    else if (p.stock === 1) badge = '<span class="badge ultimo">¡Último!</span>';
    else if (p.stock > 1 && p.stock <= 3) badge = `<span class="badge">Quedan ${p.stock}</span>`;

    app.innerHTML = `
      <a href="#/" class="volver" id="volver">← Volver</a>
      <section class="ficha">
        <div class="galeria">
          <div class="galeria-fotos" id="galeria">
            ${fotos.length ? fotos.map((f, i) => `<button class="galeria-foto" data-zoom="${i}" aria-label="Agrandar foto ${i + 1}"><img src="${esc(f)}" alt="${esc(p.nombre)} · foto ${i + 1}"></button>`).join("") : `<div class="galeria-foto">${svgSinFoto}</div>`}
          </div>
          ${badge}
          ${fotos.length > 1 ? `<span class="galeria-contador" id="contador">1 / ${fotos.length}</span>` : ""}
          <span class="galeria-lupa" aria-hidden="true">⤢</span>
        </div>
        ${fotos.length > 1 ? `<div class="miniaturas">${fotos.map((f, i) => `<button class="mini-btn ${i ? "" : "activa"}" data-ir-foto="${i}" aria-label="Ver foto ${i + 1}"><img src="${esc(f)}" alt=""></button>`).join("")}</div>` : ""}

        <div class="ficha-info">
          <h1>${esc(p.nombre)}</h1>
          ${chipSena(p)}
          <p class="ficha-precio${enOferta(p) ? " oferta" : ""}">${enOferta(p) ? `<s>${plata(p.precio_antes)}</s>` : ""}${precioDe(p)}</p>
          ${enOferta(p) ? `<details class="nota-oferta"><summary>${nombreOferta(p)}${ofertaFin()}</summary><p>${esComboPropio(p) ? "Comprando todo por separado" : "Precio regular del catálogo pasado a guaraníes"}: <b>${plata(p.precio_antes)}</b>. Vale${ofertaFin(true)}; después puede cambiar. Sujeto a disponibilidad.</p></details>` : ""}
          ${superRebaja(p) ? `<p class="ficha-rebaja">🔥 Súper rebajado: −${pctRebaja(p)}%, ahorrás ${plata(p.precio_antes - p.precio)}</p>` : ""}
          ${llevando2(p) ? '<p class="ficha-llevando">Precio c/u llevando 2</p>' : ""}
          ${enPromo2(p) ? `<p class="ficha-llevando promo2-chip">🧢 Llevando 2 gorras: ${plata(precioPromo2(p))} cada una<br><small>Ahorrás ${plata(C.PROMO2.monto / 2)} en cada gorra (${plata(C.PROMO2.monto)} en el par). Se combinan modelos.</small></p>` : ""}
          ${detalleFicha(p) ? `<p class="ficha-texto">${esc(detalleFicha(p))}</p>` : ""}
          <div class="ficha-estado">${p.stock > 0 ? `✓ En stock${p.stock <= 3 ? ` · quedan ${p.stock}` : ""}` : p.encargo ? "⏳ A pedido · tarda unos días" : "Sin stock por ahora"}</div>
          ${conSena(p) ? avisoSena("Se encarga con seña", "Te confirmamos el monto al coordinar, antes de que pagues.") : ""}
          ${max > 0 && pasosP.length === 1 && pasosP[0].tonos.length ? `<div class="ficha-tonos"><p><b>${esc(pasosP[0].etiqueta)}</b></p>
            <div class="tonos">${pasosP[0].tonos.map(y => `<button type="button" class="tono${y.color ? "" : " sin-color"}" data-elegir="${esc(y.codigo)}" aria-pressed="false">${muestra(y)}<span>${esc(y.nombre)}</span>${y.ultimos ? "<small>Últimos</small>" : ""}</button>`).join("")}</div></div>` : ""}
          <div class="ficha-acciones">
            ${max <= 0 ? '<button class="btn" disabled>Sin stock</button>'
              : pasosP.length ? (hayOpciones(p.id) ? `<button class="btn" data-mas="${p.id}" ${cant >= max ? "disabled" : ""}>${cant ? `✓ ${cant} en tu pedido · Sumar otro` : `Elegir ${textoBoton(p.id)}`}</button>` : '<button class="btn" disabled>Sin opciones por ahora</button>')
              : !cant ? `<button class="btn" data-mas="${p.id}">Agregar al pedido</button>`
              : `<div class="cantidad"><button data-menos="${p.id}" aria-label="Sacar uno">−</button><span>${cant}</span><button data-mas="${p.id}" aria-label="Sumar uno" ${cant >= max ? "disabled" : ""}>+</button></div>`}
          </div>
          <div class="ficha-links">${C.WHATSAPP ? `<a class="ficha-consulta" href="https://wa.me/${esc(C.WHATSAPP)}?text=${encodeURIComponent(`¡Hola milastorepy! Quería consultar por: ${p.nombre}`)}" target="_blank" rel="noopener">Consultar</a>` : ""}<button type="button" id="compartir">Compartir</button></div>
        </div>
      </section>
      ${(C.VIDEOS || []).some(v => v.producto === p.id) ? `<section class="seccion"><div class="seccion-top"><div><h2>Miralo en video</h2></div></div>
        <div class="reels">${C.VIDEOS.filter(v => v.producto === p.id).map(v => `<div class="reel"><video src="${esc(v.src)}" poster="${esc(v.poster || "")}" muted loop playsinline autoplay preload="metadata"></video></div>`).join("")}</div></section>` : ""}
      ${parecidos.length ? carrusel("También te puede gustar", "", parecidos, cuentas(), "parecidos") : ""}
    `;
    document.getElementById("volver").onclick = e => { if (history.length > 1) { e.preventDefault(); history.back(); } };
    const gal = document.getElementById("galeria");
    const marcar = () => {
      const i = Math.round(gal.scrollLeft / gal.clientWidth);
      const c = document.getElementById("contador"); if (c) c.textContent = `${i + 1} / ${fotos.length}`;
      app.querySelectorAll(".mini-btn").forEach((b, j) => b.classList.toggle("activa", j === i));
    };
    gal.addEventListener("scroll", () => { clearTimeout(marcar._t); marcar._t = setTimeout(marcar, 60); });
    app.querySelectorAll("[data-ir-foto]").forEach(b => b.onclick = () => gal.scrollTo({ left: gal.clientWidth * Number(b.dataset.irFoto), behavior: "smooth" }));
    app.querySelectorAll("[data-zoom]").forEach(b => b.onclick = () => lightbox(fotos, Number(b.dataset.zoom), p.nombre));
    app.querySelectorAll(".ficha [data-mas]").forEach(b => b.onclick = () => {
      const clave = b.dataset.mas, ops = opsDe(clave), antes = cuentas()[id] || 0;
      cambiarCantidad(clave, 1);
      if (!ops && llevaOpciones(id)) return; // se abrió la ventana para elegir
      const y = window.scrollY; vistaProducto(id); window.scrollTo(0, y);
      if (ops) toast((cuentas()[id] || 0) > antes ? "Agregado: " + textoOps(id, ops) : "Llegaste al máximo de este producto");
    });
    app.querySelectorAll(".ficha [data-menos]").forEach(b => b.onclick = () => { cambiarCantidad(b.dataset.menos, -1); vistaProducto(id); });
    app.querySelectorAll("#parecidos [data-mas]").forEach(b => b.onclick = () => { cambiarCantidad(b.dataset.mas, 1); vistaProducto(id); });
    app.querySelectorAll("#parecidos [data-menos]").forEach(b => b.onclick = () => { cambiarCantidad(b.dataset.menos, -1); vistaProducto(id); });
    // Lo elegido en la ficha se agrega con el botón, sin abrir otra ventana
    app.querySelectorAll("[data-elegir]").forEach(b => b.onclick = () => {
      app.querySelectorAll("[data-elegir]").forEach(x => x.setAttribute("aria-pressed", String(x === b)));
      const boton = app.querySelector(".ficha-acciones [data-mas]");
      if (!boton || boton.disabled) return;
      boton.dataset.mas = p.id + "|" + b.dataset.elegir;
      boton.textContent = "Agregar · " + textoOps(p.id, [b.dataset.elegir]);
      boton.scrollIntoView({ block: "nearest" }); // con muchos tonos, el botón quedaba fuera de la pantalla
    });
    document.getElementById("compartir").onclick = async () => {
      const url = location.origin + location.pathname + "#/p/" + encodeURIComponent(p.id);
      const texto = `Mirá este producto de milastorepy: ${p.nombre}${p.precio > 0 ? " a " + plata(p.precio) : ""}`;
      if (navigator.share) { try { await navigator.share({ title: p.nombre, text: texto, url }); return; } catch (e) { return; } }
      try { await navigator.clipboard.writeText(`${texto} ${url}`); toast("Link copiado"); } catch (e) { toast(url); }
    };
  }

  // foto a pantalla completa con zoom (tocar para acercar, deslizar para moverse)
  function lightbox(fotos, i, nombre) {
    const fondo = document.createElement("div");
    fondo.className = "lightbox";
    fondo.setAttribute("role", "dialog");
    fondo.setAttribute("aria-label", "Foto ampliada");
    const pintar = () => {
      fondo.innerHTML = `
        <button class="lb-cerrar" aria-label="Cerrar">✕</button>
        <div class="lb-marco"><img src="${esc(fotos[i])}" alt="${esc(nombre)}"></div>
        ${fotos.length > 1 ? `<button class="lb-ant" aria-label="Foto anterior">‹</button><button class="lb-sig" aria-label="Foto siguiente">›</button><span class="lb-cont">${i + 1} / ${fotos.length}</span>` : ""}
        <span class="lb-ayuda">Tocá la foto para acercar</span>`;
      const marco = fondo.querySelector(".lb-marco");
      marco.onclick = e => {
        const zoom = marco.classList.toggle("zoom");
        if (zoom) {
          const r = marco.getBoundingClientRect();
          const fx = (e.clientX - r.left) / r.width, fy = (e.clientY - r.top) / r.height;
          requestAnimationFrame(() => { marco.scrollLeft = (marco.scrollWidth - marco.clientWidth) * fx; marco.scrollTop = (marco.scrollHeight - marco.clientHeight) * fy; });
        }
      };
      fondo.querySelector(".lb-cerrar").onclick = cerrar;
      const ant = fondo.querySelector(".lb-ant"), sig = fondo.querySelector(".lb-sig");
      if (ant) ant.onclick = () => { i = (i - 1 + fotos.length) % fotos.length; pintar(); };
      if (sig) sig.onclick = () => { i = (i + 1) % fotos.length; pintar(); };
    };
    const tecla = e => { if (e.key === "Escape") cerrar(); if (e.key === "ArrowRight" && fotos.length > 1) { i = (i + 1) % fotos.length; pintar(); } if (e.key === "ArrowLeft" && fotos.length > 1) { i = (i - 1 + fotos.length) % fotos.length; pintar(); } };
    function cerrar() { fondo.remove(); document.body.style.overflow = ""; document.removeEventListener("keydown", tecla); }
    document.addEventListener("keydown", tecla);
    document.body.appendChild(fondo);
    document.body.style.overflow = "hidden";
    pintar();
  }

  // ---------- PEDIDO ----------
  let notaPedido = "";
  let cupon = null; // {valido, tipo, porcentaje, monto, minimo, codigo, tel}
  const textoCupon = c => c.tipo === "monto" ? `${plata(c.monto)} OFF` : `${c.porcentaje}% OFF`;
  const faltaPara = (c, sub, uni) => !c || !c.valido ? null
    : uni < (c.minimo_unidades || 0) ? { unidades: c.minimo_unidades - uni }
    : sub < (c.minimo || 0) ? { plata: c.minimo - sub } : null;
  const descuentoDe = (c, sub, uni, base) => !c || !c.valido || faltaPara(c, sub, uni) ? 0
    : c.tipo === "monto" ? Math.min(c.monto, base) : Math.round(base * c.porcentaje / 100);
  const telLimpio = t => S.telLimpio(t);
  // Promo gorras: por cada 2 con promo2, C.PROMO2.monto menos (la base hace la misma cuenta)
  const enPromo2 = p => !!(C.PROMO2 && p && p.promo2);
  const unidadesPromo2 = items => items.filter(i => enPromo2(i.prod)).reduce((a, i) => a + i.cant, 0);
  const descPromo2 = items => C.PROMO2 ? Math.floor(unidadesPromo2(items) / 2) * C.PROMO2.monto : 0;
  const precioPromo2 = p => p.precio - C.PROMO2.monto / 2; // lo que sale cada gorra llevando 2
  const chipPromo2 = (p, cls) => enPromo2(p) ? `<span class="${cls} promo2-chip">🧢 Llevando 2: ${plata(precioPromo2(p))} c/u</span>` : "";

  function vistaPedido() {
    const items = itemsPedido();
    if (!items.length) {
      app.innerHTML = `<div class="vacio"><h2 class="titulo">Tu pedido está vacío</h2><p>Todavía no elegiste nada… ¡pero hay muchísimo para ver!</p><a class="btn" href="#/">Ver productos</a></div>`;
      return;
    }
    const subtotal = items.reduce((a, i) => a + i.cant * i.prod.precio, 0);
    const hayEncargo = items.some(i => i.prod.encargo && i.prod.stock <= 0);
    const nombreGuardado = localStorage.getItem("bnzpy_nombre") || "";
    const telGuardado = localStorage.getItem("bnzpy_tel") || "";
    const codigoGuardado = localStorage.getItem("bnzpy_codigo") || "";
    const mailGuardado = localStorage.getItem("bnzpy_mail") || "";
    const entregaGuardada = localStorage.getItem("bnzpy_entrega") || "envio";
    const zonaGuardada = localStorage.getItem("bnzpy_zona") || "";
    const unidades = items.reduce((a, i) => a + i.cant, 0);
    const base = items.filter(i => !i.prod.sin_cupon).reduce((a, i) => a + i.cant * i.prod.precio, 0);
    const descCupon = descuentoDe(cupon, subtotal, unidades, base);
    const descP2 = descPromo2(items);
    const desc = Math.min(subtotal, descCupon + descP2);
    const impar2 = C.PROMO2 && unidadesPromo2(items) % 2 === 1;
    const falta = faltaPara(cupon, subtotal, unidades);
    const textoFalta = !falta ? "" : falta.unidades
      ? `Sumá ${falta.unidades} ${falta.unidades === 1 ? "producto más" : "productos más"} y se aplica tu ${textoCupon(cupon)}. Ojo: si mandás este pedido así, el código ya no te va a servir.`
      : `Te faltan ${plata(falta.plata)} para usar tu código. Ojo: si mandás este pedido así, el código ya no te va a servir.`;

    app.innerHTML = `
      <h2 class="titulo">Tu pedido</h2>
      <section class="panel">
        ${items.map(({ prod, cant, clave, falta, opciones }) => `
          <div class="fila-item">
            <div class="mini">${prod.foto ? `<img src="${esc(prod.foto)}" alt="">` : ""}</div>
            <div><h4>${esc(prod.nombre)}</h4><small>${prod.precio > 0 ? plata(prod.precio) + " c/u" : A_CONFIRMAR}${prod.encargo && prod.stock <= 0 ? " · a pedido" : ""}${llevando2(prod) ? " · precio llevando 2" : ""}${conSena(prod) ? " · <b>con seña</b>" : ""}</small>
              ${llevaOpciones(prod.id) ? `<button type="button" class="item-op${falta ? " falta" : ""}" data-cambiar="${esc(clave)}">${falta ? "⚠️ Elegí " + textoBoton(prod.id) : esc(opciones) + " · <u>cambiar</u>"}</button>` : ""}</div>
            <div class="cantidad">
              <button data-menos="${esc(clave)}" aria-label="Sacar uno">−</button>
              <span>${cant}</span>
              <button data-mas="${esc(clave)}" aria-label="Sumar uno" ${falta || cuentas()[prod.id] >= disponible(prod) ? "disabled" : ""}>+</button>
            </div>
          </div>`).join("")}
        ${desc ? `<div class="linea-total"><span>Subtotal</span><span>${plata(subtotal)}</span></div>
          ${descP2 ? `<div class="linea-total descuento"><span>${esc(C.PROMO2.nombre)}</span><span>−${plata(descP2)}</span></div>` : ""}
          ${descCupon ? `<div class="linea-total descuento"><span>Código ${esc(cupon.codigo)}</span><span>−${plata(descCupon)}</span></div>` : ""}` : ""}
        ${impar2 ? `<p class="ayuda promo2-falta">🧢 Sumá 1 gorra más y cada una te sale ${plata(C.PROMO2.monto / 2)} menos. <a href="#/catalogo/Gorras">Ver gorras</a></p>` : ""}
        <div class="total"><span>Total</span><strong>${totalDe(subtotal - desc, items.some(i => !(i.prod.precio > 0)))}</strong></div>
        ${items.some(i => enOferta(i.prod)) && C.OFERTA_HASTA ? `<p class="ayuda">Precios especiales${ofertaFin(true)}, sujetos a disponibilidad.</p>` : ""}
        ${items.some(i => conSena(i.prod)) ? avisoSena("Tu pedido lleva seña", `Es por: ${items.filter(i => conSena(i.prod)).map(i => esc(i.prod.nombre)).join(", ")}. Te confirmamos el monto al coordinar, antes de que pagues.`) : ""}
        ${hayEncargo ? '<p class="ayuda">Lo que es a pedido tarda unos días.</p>' : ""}
      </section>

      ${C.WHATSAPP ? `<section class="panel panel-wa">
        <b style="display:block;margin-bottom:12px">¿Preferís WhatsApp?</b>
        ${botonWa("Pedir por WhatsApp", ["¡Hola milastorepy! 💖 Quiero hacer este pedido:", "",
          ...items.map(i => `• ${i.cant} x ${i.prod.nombre}${i.opciones ? ` (${i.opciones})` : i.falta ? " (opción a confirmar)" : ""}: ${i.prod.precio > 0 ? plata(i.cant * i.prod.precio) : "precio a confirmar"}${conSena(i.prod) ? " (con seña)" : ""}`), "",
          ...(descP2 ? [`${C.PROMO2.nombre}: −${plata(descP2)}`] : []),
          `Total: ${totalDe(subtotal - desc, items.some(i => !(i.prod.precio > 0)))}`].join("\n"))}
      </section>
      <p class="o-form">o completá tus datos</p>` : ""}

      <section class="panel">
        <div class="campo">
          <label for="nombre">Tu nombre</label>
          <input type="text" id="nombre" autocomplete="name" placeholder="Ej.: Yani" value="${esc(nombreGuardado)}">
        </div>
        <div class="campo">
          <label for="tel">Tu celular</label>
          <input type="tel" id="tel" autocomplete="tel" inputmode="tel" placeholder="Ej.: 0981 123 456" value="${esc(telGuardado)}">
          
        </div>
        <div class="campo">
          <label for="email">Tu mail (opcional)</label>
          <input type="email" id="email" autocomplete="email" inputmode="email" placeholder="Ej.: yani@gmail.com" value="${esc(mailGuardado)}">
          
        </div>
        <div class="campo">
          <span class="label">¿Cómo lo recibís?</span>
          <div class="entrega-opciones">
            <label class="opcion"><input type="radio" name="entrega" value="envio" ${entregaGuardada !== "retiro" ? "checked" : ""}><span><b>🚚 Envío</b><small>San Lorenzo</small></span></label>
            <label class="opcion"><input type="radio" name="entrega" value="retiro" ${entregaGuardada === "retiro" ? "checked" : ""}><span><b>📍 Retiro</b><small>San Lorenzo</small></span></label>
          </div>
        </div>
        <div class="campo" id="campoZona" ${entregaGuardada === "retiro" ? "hidden" : ""}>
          <label for="zona">Tu barrio en San Lorenzo</label>
          <input type="text" id="zona" autocomplete="address-level2" placeholder="Barrio o zona" value="${esc(zonaGuardada)}">
        </div>
        ${cuponVigente() || codigoGuardado ? `<details class="campo opcional"${codigoGuardado || cupon ? " open" : ""}>
          <summary>Tengo un código de descuento</summary>
          <div class="codigo-fila">
            <input type="text" id="codigo" aria-label="Código de descuento" autocapitalize="characters" placeholder="Ej.: ${esc(C.CUPON)}" value="${esc(cupon && cupon.valido ? cupon.codigo : codigoGuardado)}">
            <button class="btn" id="aplicar" type="button">${cupon && cupon.valido ? "✓" : "Aplicar"}</button>
          </div>
          <p class="ayuda" id="codigoMsg">${cupon ? (cupon.valido ? (falta ? textoFalta : `¡Listo! Tenés ${textoCupon(cupon)}${base < subtotal ? " (no se suma a los combos)" : ""} 🎉`) : msgCupon(cupon.motivo, cupon)) : ""}</p>
        </details>` : ""}
        <details class="campo opcional"${notaPedido ? " open" : ""}>
          <summary>Agregar una nota</summary>
          <textarea id="nota" aria-label="Nota para tu pedido" placeholder="Ej.: el horario que te queda cómodo">${esc(notaPedido)}</textarea>
        </details>
        <div class="aviso-pago">
          <b>Te contactamos. No pagás hasta coordinar.</b>
        </div>
        <button class="btn" id="enviar">Confirmar pedido</button>
      </section>
      <a href="#/" class="btn linea" style="display:block;text-align:center;text-decoration:none">Seguir comprando</a>
    `;
    app.querySelectorAll("[data-mas]").forEach(b => b.onclick = () => { guardarDatos(); cambiarCantidad(b.dataset.mas, 1); vistaPedido(); });
    app.querySelectorAll("[data-menos]").forEach(b => b.onclick = () => { guardarDatos(); cambiarCantidad(b.dataset.menos, -1); vistaPedido(); });
    app.querySelectorAll("[data-cambiar]").forEach(b => b.onclick = () => elegirOpciones(idDe(b.dataset.cambiar), b.dataset.cambiar));
    const $ = id => document.getElementById(id);
    const entrega = () => (app.querySelector("[name=entrega]:checked") || {}).value || "envio";
    guardarDatos = () => { if ($("nombre")) { guardarCampos(); notaPedido = $("nota").value; } };
    function guardarCampos() {
      localStorage.setItem("bnzpy_nombre", $("nombre").value.trim());
      localStorage.setItem("bnzpy_tel", $("tel").value.trim());
      localStorage.setItem("bnzpy_mail", $("email").value.trim());
      localStorage.setItem("bnzpy_entrega", entrega());
      localStorage.setItem("bnzpy_zona", $("zona").value.trim());
    }
    app.querySelectorAll("[name=entrega]").forEach(r => r.onchange = () => { $("campoZona").hidden = entrega() === "retiro"; guardarCampos(); });
    $("tel").oninput = () => { if (cupon && telLimpio($("tel").value) !== cupon.tel) { cupon = null; if ($("codigoMsg")) { $("codigoMsg").textContent = ""; $("aplicar").textContent = "Aplicar"; } } };

    async function aplicar() {
      const cod = $("codigo") ? $("codigo").value.trim().toUpperCase() : "";
      if (!cod) { cupon = null; return true; }
      if (!telOk($("tel").value)) { $("tel").focus(); toast("Poné tu celular completo para validar el código"); return false; }
      $("aplicar").disabled = true;
      try {
        const r = await S.validarCupon(cod, $("tel").value);
        cupon = { ...r, tel: telLimpio($("tel").value) };
        localStorage.setItem("bnzpy_codigo", cod);
      } catch (e) { toast("No pudimos validar el código. Probá de nuevo."); $("aplicar").disabled = false; return false; }
      guardarCampos();
      vistaPedido();
      if (cupon.valido && !faltaPara(cupon, subtotal, unidades)) confeti(70);
      return true;
    }
    if ($("aplicar")) $("aplicar").onclick = aplicar;

    $("enviar").onclick = async () => {
      const nombre = $("nombre").value.trim();
      const tel = $("tel").value.trim();
      const email = $("email").value.trim();
      const nota = $("nota").value.trim();
      const zona = $("zona").value.trim();
      if (!nombre) { $("nombre").focus(); toast("Poné tu nombre así sabemos de quién es"); return; }
      if (!telOk(tel)) { $("tel").focus(); toast("Poné tu celular completo (ej.: 0981 123 456)"); return; }
      if (email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) { $("email").focus(); toast("Revisá tu mail o dejalo vacío"); return; }
      if (entrega() === "envio" && !zona) { $("zona").focus(); toast("Contanos tu barrio para coordinar el envío"); return; }
      guardarCampos();
      const cod = $("codigo") ? $("codigo").value.trim().toUpperCase() : "";
      const sinElegir = items.find(i => i.falta);
      if (sinElegir) { toast("Falta elegir " + textoBoton(sinElegir.prod.id) + ": " + sinElegir.prod.nombre); elegirOpciones(sinElegir.prod.id, sinElegir.clave); return; }
      const btn = $("enviar");
      btn.disabled = true; btn.textContent = "Guardando tu pedido…";
      let r;
      try {
        r = await S.crearPedido(nombre, tel, items.map(i => ({ id: i.prod.id, cantidad: i.cant, ...(llevaOpciones(i.prod.id) ? { opciones: i.ops } : {}) })), cod, nota, { email, entrega: entrega(), zona: entrega() === "envio" ? zona : "" });
      } catch (e) {
        console.error(e);
        btn.disabled = false; btn.textContent = "Confirmar pedido";
        if (/opcion no disponible/.test(e && e.message)) {
          await S.recargarTonos(); guardarDatos(); vistaPedido();
          toast("Una opción que elegiste ya no está disponible. Elegí otra.");
          return;
        }
        if (/en pausa/.test(e && e.message)) {
          await S.revisarPausa();
          if (!S.enPausa()) return location.reload();
          ruta(); toast("Justo estamos actualizando la tienda. Tu carrito queda guardado 💖");
          return;
        }
        toast(/email/.test(e && e.message) ? "Revisá tu mail: parece que tiene un error" : "No pudimos guardar el pedido. Revisá tu conexión y probá de nuevo.");
        return;
      }
      const avisoCupon = cod && !r.descuento ? msgCupon(r.cupon && r.cupon.motivo, r.cupon) : "";
      const mios = JSON.parse(localStorage.getItem("bnzpy_mis_pedidos") || "[]");
      localStorage.setItem("bnzpy_mis_pedidos", JSON.stringify([{ numero: r.numero, tel }, ...mios.filter(x => x.numero !== r.numero)].slice(0, 10)));
      localStorage.removeItem(CLAVE_PEDIDO);
      localStorage.removeItem("bnzpy_codigo");
      cupon = null; notaPedido = "";
      actualizarBarra();
      vistaGracias(nombre, r, { tel, email, entrega: entrega() }, avisoCupon);
    };
  }

  function msgCupon(motivo, c) {
    if (motivo === "minimo") return c && c.minimo_unidades ? `El código es llevando ${c.minimo_unidades} productos o más: este pedido no llegó.` : "Este pedido no llegó al mínimo del código.";
    if (motivo === "vencido") return "Este código ya venció. ¡Gracias igual por elegirnos! 💖";
    if (motivo === "usado") return "Este celular ya hizo una compra: el código es solo para la primera 🙈";
    if (motivo === "telefono") return "Revisá tu celular: ej.: 0981 123 456.";
    return "Ese código no existe o ya no está activo.";
  }

  function vistaGracias(nombre, r, datos, avisoCupon) {
    app.innerHTML = `
      <section class="gracias">
        <span class="hero-kicker">Pedido #${r.numero}</span>
        <h2>¡Gracias, ${esc(nombre)}!</h2>
        <p><b>Te contactamos a la brevedad</b> para coordinar ${datos.entrega === "retiro" ? "el retiro" : "el envío"}.</p>
        <div class="gracias-total"><small>Total${r.descuento ? ` con ${plata(r.descuento)} OFF` : ""}</small><strong>${totalDe(r.total, sinPrecio(r.detalle))}</strong></div>
        ${avisoCupon ? `<p class="ayuda">${esc(avisoCupon)}</p>` : ""}
        <div class="aviso-pago"><b>No abones hasta coordinar.</b></div>
        ${(r.detalle || []).some(x => conSena(S.productos().find(p => p.id === x.id))) ? avisoSena("Tu pedido lleva seña", "Te confirmamos el monto cuando te contactemos.") : ""}
        ${botonWa("Avisanos por WhatsApp", [`¡Hola milastorepy! 💖 Soy ${nombre} y acabo de hacer el pedido #${r.numero}:`, "",
          ...(r.detalle || []).map(i => `• ${i.cantidad} x ${i.nombre}`), "", `Total: ${totalDe(r.total, sinPrecio(r.detalle))}`].join("\n"))}
        <a class="btn linea" style="display:block;text-align:center;text-decoration:none" href="#/seguimiento/${r.numero}">Seguir mi pedido</a>
        <a href="#/" class="btn linea" style="display:block;text-align:center;text-decoration:none">Volver a la tienda</a>
      </section>`;
    window.scrollTo(0, 0);
    confeti();
  }

  // ---------- seguimiento del pedido (clientas) ----------
  const PASOS = [
    ["nuevo", "Recibimos tu pedido", "Ya lo tenemos anotado."],
    ["contactado", "Te contactamos", "Te escribimos o llamamos para coordinar."],
    ["coordinado", "Coordinado", "Quedó acordada la entrega y el pago."],
    ["en_camino", "En camino / listo para retirar", "Tu pedido está preparado."],
    ["entregado", "Entregado", "¡Que lo disfrutes! 💖"]
  ];
  const NOMBRE_ESTADO = { nuevo: "Nuevo", contactado: "Contactado", coordinado: "Coordinado", en_camino: "En camino / para retirar", entregado: "Entregado", cancelado: "Cancelado", vendido: "Entregado" };

  async function vistaSeguimiento(numero) {
    const mios = JSON.parse(localStorage.getItem("bnzpy_mis_pedidos") || "[]");
    const guardado = mios.find(x => String(x.numero) === String(numero)) || (!numero && mios[0]) || {};
    const n = numero || guardado.numero || "";
    const tel = guardado.tel || localStorage.getItem("bnzpy_tel") || "";
    app.innerHTML = `
      <h2 class="titulo">Seguí tu pedido</h2>
      <section class="panel">
        <form id="formSeg" class="seg-form">
          <div class="campo"><label for="segNum">Número de pedido</label><input id="segNum" type="text" inputmode="numeric" placeholder="Ej.: 12" value="${esc(String(n))}"></div>
          <div class="campo"><label for="segTel">Tu celular</label><input id="segTel" type="tel" inputmode="tel" placeholder="Ej.: 0981 123 456" value="${esc(tel)}"></div>
          <button class="btn">Ver estado</button>
        </form>
      </section>
      <div id="segResultado"></div>
      <a href="#/" class="btn linea" style="display:block;text-align:center;text-decoration:none">Volver a la tienda</a>`;
    const buscar = async () => {
      const num = document.getElementById("segNum").value.replace(/\D/g, "");
      const t = document.getElementById("segTel").value;
      const caja = document.getElementById("segResultado");
      if (!num || !telOk(t)) { toast("Poné el número de pedido y tu celular"); return; }
      caja.innerHTML = '<div class="vacio">Buscando…</div>';
      let pe = null;
      try { pe = await S.seguimiento(num, t); } catch (e) { caja.innerHTML = '<div class="vacio">No pudimos buscarlo. Probá de nuevo en un ratito.</div>'; return; }
      if (!pe) { caja.innerHTML = '<div class="vacio">No encontramos ese pedido con ese celular. Revisá los datos.</div>'; return; }
      const est = pe.estado === "vendido" ? "entregado" : pe.estado;
      const idx = PASOS.findIndex(x => x[0] === est);
      const fechaDe = e => { const h = (pe.historial || []).filter(x => x.estado === e).pop(); return h ? new Date(h.fecha).toLocaleDateString("es-PY", { day: "numeric", month: "short" }) : ""; };
      caja.innerHTML = `
        <section class="panel seguimiento">
          <div class="venta-top"><div><strong>Pedido #${pe.numero}</strong><br><small>${new Date(pe.fecha).toLocaleDateString("es-PY")} · ${pe.entrega === "retiro" ? "Retiro a coordinar" : "Envío"}</small></div><div style="text-align:right"><strong>${totalDe(pe.total, sinPrecio(pe.detalle))}</strong>${pe.pagado ? '<br><small>Pagado ✓</small>' : ""}</div></div>
          ${est === "cancelado" ? '<div class="aviso-pago"><b>Pedido cancelado</b><span>Si fue un error, hacé un pedido nuevo y te contactamos.</span></div>' : `
          <ol class="pasos">${PASOS.map(([k, t, d], i) => `<li class="${i < idx ? "hecho" : i === idx ? "actual" : ""}"><b>${t}</b><small>${i <= idx ? (fechaDe(k) ? fechaDe(k) + " · " : "") + d : d}</small></li>`).join("")}</ol>`}
          <ul>${(pe.detalle || []).map(d => `<li>${d.cantidad} x ${esc(d.nombre)}</li>`).join("")}</ul>
          ${!pe.pagado && est !== "cancelado" && idx < 2 ? '<p class="ayuda">Recordá: no abones nada hasta que coordinemos el envío o retiro.</p>' : ""}
        </section>`;
    };
    document.getElementById("formSeg").onsubmit = e => { e.preventDefault(); buscar(); };
    if (n && telOk(tel)) buscar();
  }

  // ---------- ADMIN ----------
  function vistaAdmin() {
    const ok = S.remoto ? S.esAdmin() : sessionStorage.getItem(CLAVE_ADMIN) === "1";
    if (!ok) return vistaPin();
    const prods = S.productos();
    const ventas = S.ventas();
    const mes = new Date().toISOString().slice(0, 7);
    const ventasMes = ventas.filter(v => v.fecha.slice(0, 7) === mes);
    const aPedido = prods.filter(p => p.encargo).length;
    const unidades = prods.reduce((a, p) => a + Math.max(0, p.stock), 0);
    const valorStock = prods.reduce((a, p) => a + Math.max(0, p.stock) * p.precio, 0);
    const vis = S.visitas();
    const pedidos = S.pedidos();
    const nuevos = pedidos.filter(x => x.estado === "nuevo").length;
    const activos = pedidos.filter(x => !["entregado", "cancelado", "vendido"].includes(x.estado));
    const porCobrar = activos.filter(x => !x.pagado && x.estado !== "nuevo").reduce((a, x) => a + x.total, 0);

    app.innerHTML = `
      ${S.remoto ? "" : `<div class="aviso-demo">Modo prueba: lo que cargás queda guardado solo en este navegador. Cuando conectemos la base de datos, lo ven todos.</div>`}
      ${S.remoto ? bloquePausa() : ""}
      <div class="kpis">
        ${vis ? `<div class="kpi"><span>Visitas hoy</span><strong>${vis.hoy}</strong><span>${vis.semana} en 7 días</span></div>
        <div class="kpi"><span>Visitas del mes</span><strong>${vis.mes}</strong><span>${vis.total} en total</span></div>` : ""}
        <div class="kpi"><span>Pedidos activos</span><strong>${activos.length}</strong><span>${nuevos} sin contactar</span></div>
        <div class="kpi"><span>Por cobrar</span><strong>${plata(porCobrar)}</strong><span>coordinados sin pagar</span></div>
        <div class="kpi"><span>Unidades en stock</span><strong>${unidades}</strong>${aPedido ? `<span>${aPedido} productos a pedido</span>` : ""}</div>
        <div class="kpi"><span>Stock a precio de venta</span><strong>${plata(valorStock)}</strong></div>
        <div class="kpi"><span>Abonan los clientes</span><strong>${plata(ventasMes.reduce((a, v) => a + v.total, 0))}</strong><span>ventas de este mes</span></div>
        <div class="kpi"><span>Abonás al proveedor</span><strong>${plata(ventasMes.reduce((a, v) => a + v.total - v.ganancia, 0))}</strong><span>ventas de este mes</span></div>
        <div class="kpi"><span>Tu ganancia</span><strong>${plata(ventasMes.reduce((a, v) => a + v.ganancia, 0))}</strong><span>ventas de este mes</span></div>
      </div>
      <div class="tabs" role="tablist">
        <button role="tab" data-tab="pedidos" aria-selected="${tabAdmin === "pedidos"}">Pedidos${nuevos ? ` <span class="burbuja">${nuevos}</span>` : ""}</button>
        <button role="tab" data-tab="clientes" aria-selected="${tabAdmin === "clientes"}">Clientas</button>
        <button role="tab" data-tab="productos" aria-selected="${tabAdmin === "productos"}">Productos</button>
        <button role="tab" data-tab="ventas" aria-selected="${tabAdmin === "ventas"}">Ventas</button>
      </div>
      <div id="tabCuerpo"></div>
      <p class="pie"><a href="#/">Ver la tienda como compradora</a> · <a href="#" id="salir">Salir</a></p>
      ${tabAdmin === "clientes" ? "" : `<button class="fab" id="fab" aria-label="${tabAdmin === "productos" ? "Agregar producto" : "Cargar venta externa"}">+</button>`}
    `;
    conectarPausa();
    app.querySelectorAll("[data-tab]").forEach(b => b.onclick = () => { tabAdmin = b.dataset.tab; vistaAdmin(); });
    document.getElementById("salir").onclick = async e => { e.preventDefault(); sessionStorage.removeItem(CLAVE_ADMIN); await S.salir(); location.hash = "#/"; };
    const fab = document.getElementById("fab");
    if (fab) fab.onclick = () => tabAdmin === "productos" ? formProducto() : formVenta();
    if (tabAdmin === "clientes") {
      const cuerpoC = document.getElementById("tabCuerpo");
      const mapa = new Map();
      for (const pe of pedidos) {
        const k = pe.telefono || ("sin-" + (pe.nombre || "").toLowerCase());
        const c = mapa.get(k) || { nombre: pe.nombre, telefono: pe.telefono, email: null, pedidos: [], total: 0, ultimo: pe.fecha, canales: new Set() };
        if (!c.email && pe.email) c.email = pe.email;
        c.pedidos.push(pe); c.canales.add(pe.canal || "web");
        if (pe.estado !== "cancelado") c.total += pe.total;
        if (pe.fecha > c.ultimo) { c.ultimo = pe.fecha; c.nombre = pe.nombre; }
        mapa.set(k, c);
      }
      const clientes = [...mapa.values()].sort((a, b) => b.ultimo.localeCompare(a.ultimo));
      cuerpoC.innerHTML = `
        <div class="campo"><input type="search" id="cBuscar" placeholder="Buscar por nombre, celular o mail…" aria-label="Buscar clienta"></div>
        <section class="panel" id="cLista"></section>`;
      const pintarC = q => {
        const vis = clientes.filter(c => !q || norm([c.nombre, c.telefono, c.email].join(" ")).includes(norm(q)));
        document.getElementById("cLista").innerHTML = vis.length ? vis.map(c => `
          <details class="cliente">
            <summary>
              <div><strong>${esc(c.nombre)}</strong><br><small>${c.telefono ? esc(telLindo(c.telefono)) : "sin celular"}${c.email ? " · " + esc(c.email) : ""}</small></div>
              <div style="text-align:right"><strong>${plata(c.total)}</strong><br><small>${c.pedidos.length} ${c.pedidos.length === 1 ? "pedido" : "pedidos"} · ${[...c.canales].map(x => CANALES[x] || x).join(", ")}</small></div>
            </summary>
            <ul>${c.pedidos.map(pe => `<li>#${pe.numero} · ${new Date(pe.fecha).toLocaleDateString("es-PY")} · ${plata(pe.total)} · ${NOMBRE_ESTADO[pe.estado] || pe.estado}${pe.pagado ? " · pagado" : ""}</li>`).join("")}</ul>
            ${c.telefono ? `<div class="adm-acciones"><a class="btn linea" href="https://wa.me/595${esc(c.telefono)}" target="_blank" rel="noopener">WhatsApp</a><a class="btn linea" href="tel:+595${esc(c.telefono)}">Llamar</a>${c.email ? `<a class="btn linea" href="mailto:${esc(c.email)}">Mail</a>` : ""}</div>` : ""}
          </details>`).join("") : '<div class="vacio">Todavía no hay clientas. Aparecen solas cuando entra un pedido o cargás una venta externa.</div>';
      };
      pintarC("");
      document.getElementById("cBuscar").oninput = e => pintarC(e.target.value.trim());
      return;
    }

    const cuerpo = document.getElementById("tabCuerpo");
    if (tabAdmin === "pedidos") {
      const FILTROS = [["activos", "Activos"], ["nuevo", "Sin contactar"], ["sinpagar", "Sin pagar"], ["entregado", "Entregados"], ["cancelado", "Cancelados"], ["todos", "Todos"]];
      const pasa = x => filtroPedidos === "todos" ? true : filtroPedidos === "activos" ? activos.includes(x)
        : filtroPedidos === "sinpagar" ? !x.pagado && x.estado !== "cancelado" : filtroPedidos === "entregado" ? ["entregado", "vendido"].includes(x.estado) : x.estado === filtroPedidos;
      const lista = pedidos.filter(pasa);
      cuerpo.innerHTML = `
        <button class="btn celeste" id="nuevaExterna" style="margin-bottom:12px">+ Cargar venta externa</button>
        <div class="chips">${FILTROS.map(([k, t]) => `<button class="chip ${filtroPedidos === k ? "activo" : ""}" data-filtro="${k}">${t}</button>`).join("")}</div>
        <section class="panel">${lista.length ? lista.map(itemPedido).join("") : '<div class="vacio">No hay pedidos acá. Los de la web y las ventas externas que cargues aparecen en esta lista.</div>'}</section>`;
      document.getElementById("nuevaExterna").onclick = () => formVenta();
      cuerpo.querySelectorAll("[data-filtro]").forEach(b => b.onclick = () => { filtroPedidos = b.dataset.filtro; vistaAdmin(); });
      cuerpo.querySelectorAll("[data-estado]").forEach(sel => sel.onchange = () => cambiarEstado(pedidos.find(x => x.id === sel.dataset.estado), sel.value));
      cuerpo.querySelectorAll("[data-pagado]").forEach(ch => ch.onchange = () => { S.actualizarPedido(ch.dataset.pagado, { pagado: ch.checked }); vistaAdmin(); toast(ch.checked ? "Marcado como pagado ✓" : "Marcado sin pagar"); });
      cuerpo.querySelectorAll("[data-notai]").forEach(t => t.onchange = () => { S.actualizarPedido(t.dataset.notai, { nota_interna: t.value.trim() || null }); toast("Nota guardada"); });
    } else if (tabAdmin === "productos") {
      cuerpo.innerHTML = `${notaCambio()}<section class="panel">${prods.length ? prods.map(itemAdmin).join("") : '<div class="vacio">Cargá tu primer producto con el botón +</div>'}</section>`;
      cuerpo.querySelectorAll("[data-stock]").forEach(b => b.onclick = () => {
        const p = S.productos().find(x => x.id === b.dataset.stock);
        p.stock = Math.max(0, p.stock + Number(b.dataset.d));
        S.guardarProducto(p);
        vistaAdmin();
      });
      cuerpo.querySelectorAll("[data-editar]").forEach(b => b.onclick = () => formProducto(S.productos().find(x => x.id === b.dataset.editar)));
      // Cambio rápido de precio, sin abrir todo el formulario
      cuerpo.querySelectorAll("[data-precio]").forEach(b => b.onclick = () => {
        const caja = document.getElementById("pr-" + b.dataset.precio);
        const p = S.productos().find(x => x.id === b.dataset.precio);
        const inP = caja.querySelector("[data-pr-precio]"), inA = caja.querySelector("[data-pr-antes]"), queda = caja.querySelector("[data-pr-queda]");
        const calc = () => { const v = Number(inP.value) || 0; queda.innerHTML = p.costo && v ? htmlReparto(p.costo, v - p.costo, v, "Por unidad") + htmlComparar(p.id, v - p.costo) : p.costo ? "" : avisoReparto("Falta cargar cuánto le abonás al proveedor (en Editar)"); };
        inP.oninput = calc; calc();
        caja.hidden = !caja.hidden; if (!caja.hidden) inP.focus();
      });
      cuerpo.querySelectorAll("[data-pr-cerrar]").forEach(b => b.onclick = () => { document.getElementById("pr-" + b.dataset.prCerrar).hidden = true; });
      cuerpo.querySelectorAll("[data-pr-guardar]").forEach(b => b.onclick = () => {
        const caja = document.getElementById("pr-" + b.dataset.prGuardar);
        const p = S.productos().find(x => x.id === b.dataset.prGuardar);
        const nuevo = Math.round(Number(caja.querySelector("[data-pr-precio]").value));
        const antes = Math.round(Number(caja.querySelector("[data-pr-antes]").value)) || null;
        if (!nuevo || nuevo <= 0) { toast("Poné un precio válido"); return; }
        p.precio = nuevo; p.precio_antes = antes && antes > nuevo ? antes : null;
        S.guardarProducto(p); vistaAdmin(); toast("Precio actualizado: " + plata(nuevo));
      });
    } else {
      cuerpo.innerHTML = `
        <button class="btn celeste" id="nuevaVenta" style="margin-bottom:14px">Registrar una venta</button>
        <section class="panel">${ventas.length ? ventas.map(itemVenta).join("") : '<div class="vacio">Cuando vendas algo, registralo acá y el stock baja solo.</div>'}</section>`;
      document.getElementById("nuevaVenta").onclick = () => formVenta();
      cuerpo.querySelectorAll("[data-borrar-venta]").forEach(b => b.onclick = () => {
        if (confirm("¿Borrar esta venta? El stock vuelve a sumarse.")) { S.borrarVenta(b.dataset.borrarVenta); vistaAdmin(); }
      });
    }
  }

  function itemAdmin(p) {
    const gan = p.costo && p.precio > 0 ? p.precio - p.costo : null;
    return `
      <div class="adm-item">
        <div class="mini" style="width:60px;height:60px">${p.foto ? `<img src="${esc(p.foto)}" alt="">` : ""}</div>
        <div>
          <h4>${esc(p.nombre)}${p.visible ? "" : '<span class="oculto-tag">Oculto</span>'}</h4>
          <div class="adm-meta">
            ${p.codigo ? `<span class="codigo">${esc(p.codigo)}</span> · ` : ""}${esc(p.categoria)} · <b>${precioDe(p)}</b>
          </div>
          ${gan !== null ? htmlReparto(p.costo, gan, p.precio, "Por unidad") + htmlComparar(p.id, gan) : avisoReparto(p.precio > 0 ? "Falta cargar cuánto le abonás al proveedor" : "Falta confirmar el precio")}
          <div class="adm-acciones">
            ${p.encargo ? '<span class="badge-adm">A pedido</span>' : ""}
            <div class="cantidad">
              <button data-stock="${p.id}" data-d="-1" aria-label="Restar stock" ${p.stock <= 0 ? "disabled" : ""}>−</button>
              <span>${p.stock}</span>
              <button data-stock="${p.id}" data-d="1" aria-label="Sumar stock">+</button>
            </div>
            <button class="btn linea" data-precio="${p.id}">Gs Precio</button>
            <button class="btn linea" data-editar="${p.id}">Editar</button>
          </div>
          <div class="precio-rapido" id="pr-${p.id}" hidden>
            <label>Abona el cliente<input type="number" inputmode="numeric" min="0" step="100" data-pr-precio value="${p.precio || ""}"></label>
            <label>Precio antes (tachado, opcional)<input type="number" inputmode="numeric" min="0" step="100" data-pr-antes value="${p.precio_antes || ""}" placeholder="vacío = sin tachado"></label>
            <div data-pr-queda></div>
            <div class="pr-botones"><button class="btn" data-pr-guardar="${p.id}">Guardar precio</button><button class="btn linea" data-pr-cerrar="${p.id}">Cancelar</button></div>
          </div>
        </div>
      </div>`;
  }

  const CANALES = { web: "Web", whatsapp: "WhatsApp", persona: "En persona", instagram: "Instagram", otro: "Otro" };
  const ESTADOS_VENTA = ["coordinado", "en_camino", "entregado"];

  // Cambia el estado. La venta (y la baja de stock) se registra una sola vez, al coordinar.
  function cambiarEstado(pe, estado) {
    if (!pe || pe.estado === estado) return;
    const cambios = { estado };
    if (ESTADOS_VENTA.includes(estado) && !pe.venta_id && sinPrecio(pe.detalle)) {
      // si ya se cargó el precio del producto, se completa el pedido
      const detalle = pe.detalle.map(d => d.precio > 0 ? d : { ...d, precio: (S.productos().find(p => p.id === d.id) || {}).precio || 0 });
      const falta = detalle.find(d => !(d.precio > 0));
      if (falta) { vistaAdmin(); toast("Primero cargá el precio de " + falta.nombre); return; }
      const subtotal = detalle.reduce((a, d) => a + d.cantidad * d.precio, 0);
      Object.assign(cambios, { detalle, subtotal, total: subtotal - (pe.descuento || 0) });
      S.actualizarPedido(pe.id, { detalle, subtotal, total: cambios.total });
    }
    if (ESTADOS_VENTA.includes(estado) && !pe.venta_id) {
      const v = S.registrarVenta(pe.detalle.map(d => ({ id: d.id, cantidad: d.cantidad, nombre: d.nombre })), `${pe.nombre} (#${pe.numero})`, pe.descuento);
      if (v) cambios.venta_id = v.id;
      if (estado === "entregado") confeti(80);
    }
    if (estado === "cancelado" && pe.venta_id) {
      if (!confirm(`El pedido #${pe.numero} ya estaba como venta. ¿Cancelarlo y devolver el stock?`)) { vistaAdmin(); return; }
      S.borrarVenta(pe.venta_id); cambios.venta_id = null;
    }
    S.actualizarPedido(pe.id, cambios);
    vistaAdmin();
    toast(`Pedido #${pe.numero}: ${NOMBRE_ESTADO[estado]}`);
  }

  function itemPedido(pe) {
    const f = new Date(pe.fecha);
    const tel = String(pe.telefono || "");
    const est = pe.estado === "vendido" ? "entregado" : pe.estado;
    return `
      <div class="venta pedido-${est}">
        <div class="venta-top">
          <div><strong>#${pe.numero} · ${esc(pe.nombre)}</strong> <span class="badge-adm">${CANALES[pe.canal] || "Web"}</span><br>
            <small>${f.toLocaleDateString("es-PY")} ${f.toLocaleTimeString("es-PY", { hour: "2-digit", minute: "2-digit" })}
            ${tel ? ` · <a href="https://wa.me/595${esc(tel)}" target="_blank" rel="noopener">${esc(telLindo(tel))}</a> · <a href="tel:+595${esc(tel)}">llamar</a>` : ""}
            ${pe.email ? ` · <a href="mailto:${esc(pe.email)}">${esc(pe.email)}</a>` : ""}</small><br>
            <small>${pe.entrega === "retiro" ? "📍 Retiro a coordinar" : pe.entrega === "envio" ? `🚚 Envío${pe.zona ? " a " + esc(pe.zona) : ""}` : ""}</small></div>
          <div style="text-align:right"><strong>${totalDe(pe.total, sinPrecio(pe.detalle))}</strong>${pe.descuento ? `<br><small>${esc(pe.codigo || "desc.")} −${plata(pe.descuento)}</small>` : ""}</div>
        </div>
        <ul>${pe.detalle.map(d => `<li>${d.cantidad} x ${esc(d.nombre)}${d.a_pedido ? " · a pedido" : ""}</li>`).join("")}</ul>
        ${(() => { const x = repartoPedido(pe); return !x ? "" : x.falta ? avisoReparto(x.falta === "precio" ? "Falta confirmar un precio" : "Falta cargar cuánto le abonás al proveedor por " + esc(x.falta)) : htmlReparto(x.proveedor, x.queda, pe.total); })()}
        ${pe.nota ? `<p class="ayuda">“${esc(pe.nota)}”</p>` : ""}
        <div class="crm-fila">
          <label>Estado
            <select data-estado="${pe.id}">${Object.entries(NOMBRE_ESTADO).filter(([k]) => k !== "vendido").map(([k, t]) => `<option value="${k}" ${est === k ? "selected" : ""}>${t}</option>`).join("")}</select>
          </label>
          <label class="check"><input type="checkbox" data-pagado="${pe.id}" ${pe.pagado ? "checked" : ""}> Pagado</label>
        </div>
        <textarea class="nota-interna" data-notai="${pe.id}" placeholder="Nota interna (solo la ves vos): ej. paga el viernes, entregar después de las 18">${esc(pe.nota_interna || "")}</textarea>
        ${pe.venta_id ? '<small class="ayuda">✓ Venta registrada (stock descontado)</small>' : ""}
      </div>`;
  }

  function itemVenta(v) {
    const f = new Date(v.fecha);
    return `
      <div class="venta">
        <div class="venta-top">
          <div><strong>${esc(v.cliente || "Venta")}</strong><br><small>${f.toLocaleDateString("es-PY")} ${f.toLocaleTimeString("es-PY", { hour: "2-digit", minute: "2-digit" })}</small></div>
          <div style="text-align:right"><strong>${plata(v.total)}</strong></div>
        </div>
        ${htmlReparto(v.total - v.ganancia, v.ganancia, v.total)}
        <ul>${v.detalle.map(d => `<li>${d.cantidad} x ${esc(d.nombre)}</li>`).join("")}</ul>
        <button class="link-chico" data-borrar-venta="${v.id}">Borrar venta</button>
      </div>`;
  }

  function vistaPin() {
    app.innerHTML = `
      <div class="pin-caja panel">
        <h2 class="titulo">Perfil de carga</h2>
        <p class="ayuda" style="margin-bottom:16px">Solo para la dueña de la tienda.</p>
        <div id="formCodigo"></div>
        <p class="pie"><a href="#/">Volver a la tienda</a></p>
      </div>`;
    S.montarAcceso(document.getElementById("formCodigo"), () => {
      sessionStorage.setItem(CLAVE_ADMIN, "1");
      if (location.hash.startsWith("#/admin")) vistaAdmin();
    });
  }

  // ---------- modales ----------
  function abrirModal(html) {
    const fondo = document.createElement("div");
    fondo.className = "modal-fondo";
    fondo.innerHTML = `<div class="modal" role="dialog" aria-modal="true">${html}</div>`;
    document.body.appendChild(fondo);
    document.body.style.overflow = "hidden";
    const cerrar = () => { fondo.remove(); document.body.style.overflow = ""; };
    fondo.addEventListener("click", e => { if (e.target === fondo) cerrar(); });
    fondo.querySelectorAll("[data-cerrar]").forEach(b => b.onclick = cerrar);
    return { el: fondo, cerrar };
  }

  function achicarFoto(archivo) {
    return new Promise((ok, mal) => {
      const r = new FileReader();
      r.onerror = mal;
      r.onload = () => {
        const img = new Image();
        img.onerror = mal;
        img.onload = () => {
          const max = 700;
          const k = Math.min(1, max / Math.max(img.width, img.height));
          const cv = document.createElement("canvas");
          cv.width = Math.round(img.width * k);
          cv.height = Math.round(img.height * k);
          const ctx = cv.getContext("2d");
          ctx.fillStyle = "#fff";
          ctx.fillRect(0, 0, cv.width, cv.height);
          ctx.drawImage(img, 0, 0, cv.width, cv.height);
          ok(cv.toDataURL("image/jpeg", 0.82));
        };
        img.src = r.result;
      };
      r.readAsDataURL(archivo);
    });
  }

  function formProducto(p) {
    const nuevo = !p;
    p = p ? { ...p } : { nombre: "", categoria: "Arbell", codigo: "", detalle: "", precio: "", costo: "", stock: 1, encargo: false, foto: "", visible: true };
    const cats = [...new Set(["Arbell", "Maquillaje", "Facial y cabello", "Fragancias Arbell", "Hogar, chicos y bienestar", "Combos", "Perfumes árabes", "Perfumes mujer", "Perfumes hombre", ...S.productos().map(x => x.categoria)])];
    const tonosP = nuevo ? [] : S.pasos(p.id, true).filter((x, i, l) => l.findIndex(y => y.lista === x.lista) === i);
    const m = abrirModal(`
      <h2>${nuevo ? "Nuevo producto" : "Editar producto"}</h2>
      <form id="fp">
        <div class="campo foto-carga">
          <div class="mini" id="fotoPrev">${p.foto ? `<img src="${esc(p.foto)}" alt="">` : ""}</div>
          <div>
            <label class="btn claro" for="fotoInput">${p.foto ? "Cambiar foto" : "Subir foto"}</label>
            <input type="file" id="fotoInput" accept="image/*">
            <p class="ayuda">Desde la galería o la cámara.</p>
          </div>
        </div>
        <div class="campo">
          <label>Más fotos (galería)</label>
          <div class="fotos-extra" id="fotosExtra"></div>
          <label class="btn linea" for="fotosInput" style="display:block;text-align:center;margin-top:8px">+ Agregar fotos</label>
          <input type="file" id="fotosInput" accept="image/*" multiple style="display:none">
          <p class="ayuda">Podés elegir varias juntas. Se ven al tocar el producto en la tienda.</p>
        </div>
        <div class="campo"><label for="fNombre">Nombre</label><input type="text" id="fNombre" required value="${esc(p.nombre)}" placeholder="Ej.: Perfume"></div>
        <div class="campo">
          <label for="fCat">Categoría</label>
          <input type="text" id="fCat" list="listaCats" value="${esc(p.categoria)}">
          <datalist id="listaCats">${cats.map(c => `<option value="${esc(c)}">`).join("")}</datalist>
        </div>
        <div class="campo"><label for="fCod">Código de catálogo (opcional)</label><input type="text" id="fCod" value="${esc(p.codigo || "")}" placeholder="Ej.: F284"></div>
        <div class="campo"><label for="fDet">Detalle (opcional)</label><input type="text" id="fDet" value="${esc(p.detalle)}" placeholder="Ej.: 150 ml, aroma frutal"></div>
        <div class="dos">
          <div class="campo"><label for="fPrecio">Abona el cliente</label><input type="number" id="fPrecio" inputmode="numeric" min="0" step="100" required value="${p.precio}"></div>
          <div class="campo"><label for="fCosto">Abonás al proveedor</label><input type="number" id="fCosto" inputmode="numeric" min="0" step="10" value="${p.costo || ""}" placeholder="Solo lo ves vos"></div>
        </div>
        <div id="fReparto" style="margin:-6px 0 14px"></div>
        <div class="dos">
          <div class="campo"><label for="fAntes">Precio tachado (opcional)</label><input type="number" id="fAntes" inputmode="numeric" min="0" step="100" value="${p.precio_antes || ""}" placeholder="Ej.: suma suelta"></div>
          <div class="campo"><label class="check" style="margin-top:28px"><input type="checkbox" id="fSinCupon" ${p.sin_cupon ? "checked" : ""}> Combo (sin cupón)</label></div>
        </div>
        <div class="campo"><label for="fStock">Stock</label><input type="number" id="fStock" inputmode="numeric" min="0" step="1" value="${p.stock}"></div>
        <div class="campo"><label class="check"><input type="checkbox" id="fEncargo" ${p.encargo ? "checked" : ""}> Se puede pedir aunque no tenga stock (a pedido)</label></div>
        ${tonosP.length ? `<div class="campo"><label>Opciones disponibles</label>
          <p class="ayuda">Destildá lo que no haya. Se guarda al instante y vale para las dos tiendas y los kits que lo usan.</p>
          ${tonosP.map(x => `<div class="tonos-adm">${x.tonos.map(y => `<label class="check"><input type="checkbox" data-tlista="${esc(y.lista)}" data-tcod="${esc(y.codigo)}" ${y.activo ? "checked" : ""}> ${muestra(y)} ${esc(y.nombre)} <small>${esc(y.codigo)}</small></label>`).join("")}</div>`).join("")}</div>` : ""}
        <div class="campo"><label class="check"><input type="checkbox" id="fVisible" ${p.visible ? "checked" : ""}> Mostrar en la tienda</label></div>
        <div class="botones">
          <button class="btn celeste" type="submit">Guardar</button>
          ${nuevo ? "" : '<button class="btn peligro" type="button" id="borrarProd">Borrar producto</button>'}
          <button class="btn linea" type="button" data-cerrar>Cancelar</button>
        </div>
      </form>`);

    m.el.querySelectorAll("[data-tcod]").forEach(ch => ch.onchange = async () => {
      ch.disabled = true;
      try { await S.cambiarTono(ch.dataset.tlista, ch.dataset.tcod, ch.checked); toast(ch.checked ? "Disponible" : "Ya no se puede elegir"); }
      catch (e) { console.error(e); ch.checked = !ch.checked; toast("No se pudo guardar. Revisá la conexión y probá de nuevo."); }
      ch.disabled = false;
    });
    const calcReparto = () => {
      const v = Number(m.el.querySelector("#fPrecio").value) || 0, c = Number(m.el.querySelector("#fCosto").value) || 0;
      const el = m.el.querySelector("#fReparto");
      el.innerHTML = v && c ? htmlReparto(c, v - c, v, "Por unidad") + htmlComparar(p.id, v - c) : v ? `<p class="ayuda">Si comprás por catálogo, le abonás el 70%: ${plata(v * 0.7)}</p>` : "";
    };
    m.el.querySelector("#fPrecio").oninput = m.el.querySelector("#fCosto").oninput = calcReparto; calcReparto();

    p.fotos = Array.isArray(p.fotos) ? [...p.fotos] : [];
    const pintarExtra = () => {
      m.el.querySelector("#fotosExtra").innerHTML = p.fotos.length
        ? p.fotos.map((f, i) => `<div class="fe"><img src="${esc(f)}" alt=""><button type="button" data-quitar="${i}" aria-label="Quitar foto">✕</button></div>`).join("")
        : '<p class="ayuda" style="margin:0">Todavía no hay fotos extra.</p>';
      m.el.querySelectorAll("[data-quitar]").forEach(b => b.onclick = () => { p.fotos.splice(Number(b.dataset.quitar), 1); pintarExtra(); });
    };
    pintarExtra();
    m.el.querySelector("#fotosInput").onchange = async e => {
      const archivos = [...e.target.files].slice(0, 8);
      for (const f of archivos) {
        try { p.fotos.push(await achicarFoto(f)); } catch (err) { toast("No se pudo leer una foto"); }
      }
      e.target.value = "";
      pintarExtra();
    };
    m.el.querySelector("#fotoInput").onchange = async e => {
      const f = e.target.files[0];
      if (!f) return;
      try {
        p.foto = await achicarFoto(f);
        m.el.querySelector("#fotoPrev").innerHTML = `<img src="${p.foto}" alt="">`;
      } catch (err) { toast("No se pudo leer esa foto"); }
    };
    const borrar = m.el.querySelector("#borrarProd");
    if (borrar) borrar.onclick = () => {
      if (confirm(`¿Borrar "${p.nombre}"? Si solo no hay stock, mejor dejalo en 0.`)) { S.borrarProducto(p.id); m.cerrar(); vistaAdmin(); toast("Producto borrado"); }
    };
    m.el.querySelector("#fp").onsubmit = e => {
      e.preventDefault();
      const q = id => m.el.querySelector(id);
      p.nombre = q("#fNombre").value.trim();
      p.categoria = q("#fCat").value.trim() || "Otros";
      p.detalle = q("#fDet").value.trim();
      p.codigo = q("#fCod").value.trim();
      p.encargo = q("#fEncargo").checked;
      p.precio = Number(q("#fPrecio").value) || 0;
      p.costo = Number(q("#fCosto").value) || 0;
      p.precio_antes = Number(q("#fAntes").value) || null;
      p.sin_cupon = q("#fSinCupon").checked;
      p.stock = Math.max(0, parseInt(q("#fStock").value, 10) || 0);
      p.visible = q("#fVisible").checked;
      if (!p.nombre) return toast("Falta el nombre");
      S.guardarProducto(p);
      m.cerrar();
      vistaAdmin();
      toast(nuevo ? "Producto cargado" : "Cambios guardados");
    };
  }

  // Venta externa (WhatsApp, en persona, Instagram…): queda en el CRM como pedido
  function formVenta() {
    const prods = S.productos().filter(p => p.precio > 0 && (p.stock > 0 || p.encargo))
      .sort((a, b) => (b.stock > 0) - (a.stock > 0));
    if (!prods.length) return toast("No hay productos con stock");
    const cant = {};
    const m = abrirModal(`
      <h2>Cargar venta externa</h2>
      <p class="ayuda" style="margin-bottom:10px">Para lo que vendés por WhatsApp, en persona o por redes. Queda con la clienta en tu lista.</p>
      <div class="campo"><label for="vCliente">Nombre</label><input type="text" id="vCliente" placeholder="Ej.: Marie"></div>
      <div class="campo"><label for="vTel">Celular (opcional)</label><input type="tel" id="vTel" inputmode="tel" placeholder="Ej.: 0981 123 456"></div>
      <div class="campo"><label for="vMail">Mail (opcional)</label><input type="email" id="vMail" inputmode="email" placeholder="Ej.: marie@gmail.com"></div>
      <div class="crm-fila">
        <label>Canal<select id="vCanal">${Object.entries(CANALES).filter(([k]) => k !== "web").map(([k, t]) => `<option value="${k}">${t}</option>`).join("")}</select></label>
        <label>Estado<select id="vEstado">${["coordinado", "en_camino", "entregado", "nuevo", "contactado"].map(k => `<option value="${k}">${NOMBRE_ESTADO[k]}</option>`).join("")}</select></label>
        <label class="check"><input type="checkbox" id="vPagado"> Pagado</label>
      </div>
      <div class="campo"><input type="search" id="vBuscar" placeholder="Buscar producto…" aria-label="Buscar producto"></div>
      <section class="panel" id="vLista"></section>
      <div class="campo"><label for="vDesc">Descuento en Gs (opcional)</label><input type="number" id="vDesc" inputmode="numeric" min="0" step="100" placeholder="0"></div>
      <div class="total" style="padding:0 4px 14px"><span>Total</span><strong id="vTotal">Gs 0</strong></div>
      <div id="vReparto"></div>
      <div class="campo"><textarea id="vNota" class="nota-interna" placeholder="Nota interna (opcional)"></textarea></div>
      <div class="botones">
        <button class="btn celeste" id="vGuardar" disabled>Guardar venta</button>
        <button class="btn linea" data-cerrar>Cancelar</button>
      </div>`);
    let vq = "";
    const q = sel => m.el.querySelector(sel);
    const totalVenta = () => Math.max(0, prods.reduce((a, p) => a + (cant[p.id] || 0) * p.precio, 0) - (Number(q("#vDesc").value) || 0));
    const pintarTotal = () => {
      const total = totalVenta(), elegidos = prods.filter(p => cant[p.id] > 0);
      q("#vTotal").textContent = plata(total);
      const falta = elegidos.find(p => !p.costo);
      const prov = elegidos.reduce((a, p) => a + cant[p.id] * (p.costo || 0), 0);
      q("#vReparto").innerHTML = !elegidos.length ? "" : falta ? avisoReparto("Falta cargar cuánto le abonás al proveedor por " + esc(falta.nombre)) : htmlReparto(prov, total - prov, total);
    };
    const pintar = () => {
      const vis = prods.filter(p => (cant[p.id] || 0) > 0 || !vq || (p.nombre + " " + (p.codigo || "")).toLowerCase().includes(vq)).slice(0, 40);
      q("#vLista").innerHTML = vis.map(p => `
        <div class="fila-item">
          <div class="mini">${p.foto ? `<img src="${esc(p.foto)}" alt="">` : ""}</div>
          <div><h4>${esc(p.nombre)}</h4><small>${plata(p.precio)} · ${p.encargo && p.stock <= 0 ? "a pedido" : "stock " + p.stock}</small></div>
          <div class="cantidad">
            <button data-v="${p.id}" data-d="-1" ${!cant[p.id] ? "disabled" : ""} aria-label="Sacar uno">−</button>
            <span>${cant[p.id] || 0}</span>
            <button data-v="${p.id}" data-d="1" ${(cant[p.id] || 0) >= disponible(p) ? "disabled" : ""} aria-label="Sumar uno">+</button>
          </div>
        </div>`).join("");
      pintarTotal();
      q("#vGuardar").disabled = !Object.values(cant).some(c => c > 0);
      m.el.querySelectorAll("[data-v]").forEach(b => b.onclick = () => {
        const id = b.dataset.v;
        cant[id] = Math.max(0, (cant[id] || 0) + Number(b.dataset.d));
        pintar();
      });
    };
    pintar();
    q("#vBuscar").oninput = e => { vq = e.target.value.trim().toLowerCase(); pintar(); };
    q("#vDesc").oninput = () => { pintarTotal(); };
    q("#vGuardar").onclick = async () => {
      const items = Object.entries(cant).filter(([, c]) => c > 0).map(([id, cantidad]) => ({ id, cantidad }));
      const tel = q("#vTel").value.trim();
      if (tel && !telOk(tel)) { q("#vTel").focus(); toast("Revisá el celular (o dejalo vacío)"); return; }
      q("#vGuardar").disabled = true;
      const estado = q("#vEstado").value;
      let pe;
      try {
        pe = await S.crearPedidoExterno({ nombre: q("#vCliente").value.trim(), telefono: tel, email: q("#vMail").value.trim(), canal: q("#vCanal").value,
          items, descuento: Number(q("#vDesc").value) || 0, estado: "nuevo", pagado: q("#vPagado").checked, nota_interna: q("#vNota").value.trim() });
      } catch (e) { q("#vGuardar").disabled = false; return; }
      m.cerrar();
      if (estado !== "nuevo") cambiarEstado(pe, estado);
      tabAdmin = "pedidos"; filtroPedidos = "todos";
      vistaAdmin();
      toast(`Venta de ${plata(pe.total)} guardada`);
    };
  }

  // ---------- rutas ----------
  // Toques en los botones de WhatsApp de la tienda (no los del perfil, que van a las clientas)
  document.addEventListener("click", e => {
    const a = e.target.closest && e.target.closest('a[href*="wa.me/"]');
    if (!a || !C.WHATSAPP || !a.href.includes("wa.me/" + C.WHATSAPP) || location.hash.startsWith("#/admin")) return;
    const origen = a.id === "waFlotante" ? "flotante" : a.classList.contains("ficha-consulta") ? "ficha"
      : a.closest(".panel-wa") ? "carrito" : a.closest(".gracias") ? "gracias" : "entregas";
    const prod = location.hash.startsWith("#/p/") ? decodeURIComponent(location.hash.slice(4)) : null;
    S.evento("whatsapp", prod, origen);
  }, true);

  // ---------- tienda en pausa ----------
  // La dueña entra igual; las clientas ven el mensaje (y pueden seguir su pedido).
  const libreEnPausa = h => h.startsWith("#/admin") || h.startsWith("#/seguimiento");
  let recargar = false;
  function vistaPausa() {
    const hay = Object.keys(pedido()).length > 0;
    app.innerHTML = `
      <section class="pausa" role="status">
        ${mili("feliz", "mili-bienvenida")}
        <h1>Nos estamos<br>actualizando</h1>
        <p>Estamos poniendo al día los precios y el stock. Volvemos en un ratito ✨</p>
        ${hay ? "<p><strong>Tu carrito queda guardado 💖</strong></p>" : ""}
        <button class="btn" id="pausaVer">Ver si ya volvimos</button>
        ${botonWa("Escribinos por WhatsApp", "¡Hola milastorepy! 💖 Quería hacer una consulta.")}
        <p class="pie"><a href="#/seguimiento">Seguí tu pedido</a>${S.esAdmin() ? ' · <a href="#/admin">Mi perfil</a>' : ""}<br>milastorepy</p>
      </section>`;
    document.getElementById("pausaVer").onclick = async e => {
      const b = e.currentTarget; b.disabled = true;
      await S.revisarPausa();
      if (!S.enPausa()) return location.reload();
      b.disabled = false; toast("Todavía estamos actualizando. ¡Ya casi!");
    };
  }
  async function vigilarPausa() {
    if (document.hidden || S.esAdmin()) return;
    if (!(await S.revisarPausa())) return;
    if (!S.enPausa()) {
      // Reabrió: se recarga para mostrar los precios y el stock nuevos
      if (app.querySelector(".gracias") || libreEnPausa(location.hash)) recargar = true; else location.reload();
    } else if (!app.querySelector(".gracias") && !libreEnPausa(location.hash)) ruta();
  }
  function bloquePausa() {
    const p = S.enPausa();
    return `<div class="pausa-adm${p ? " si" : ""}"><div><strong>${p ? "⏸️ Tienda en pausa" : "🟢 Tienda abierta"}</strong><br><small>${p ? "Los clientes ven «Nos estamos actualizando» y no pueden pedir." : "Pausala mientras cambiás precios o stock."}</small></div>
      <button class="btn${p ? "" : " linea"}" id="btnPausa">${p ? "Reabrir la tienda" : "Pausar la tienda"}</button></div>`;
  }
  function conectarPausa() {
    const b = document.getElementById("btnPausa");
    if (!b) return;
    const quiero = !S.enPausa(); // lo que muestra el botón, aunque después cambie desde el CRM
    b.onclick = async () => {
      if (!confirm(quiero ? "¿Pausar milastorepy? Los clientes van a ver «Nos estamos actualizando» hasta que la reabras." : "¿Reabrir milastorepy? Los clientes van a poder comprar de nuevo.")) return;
      b.disabled = true;
      try { await S.cambiarPausa(quiero); toast(quiero ? "Tienda en pausa" : "¡Tienda abierta!"); }
      catch (e) { console.error(e); toast("No se pudo cambiar. Revisá la conexión y probá de nuevo."); await S.revisarPausa(); }
      if (location.hash.startsWith("#/admin")) vistaAdmin();
    };
  }

  function ruta() {
    const h = location.hash || "#/";
    if (recargar && !libreEnPausa(h)) return location.reload();
    const frenada = S.enPausa() && !S.esAdmin() && !libreEnPausa(h);
    document.body.classList.toggle("en-pausa", frenada);
    document.body.style.overflow = "";
    document.querySelectorAll(".modal-fondo").forEach(m => m.remove());
    let y = 0;
    if (frenada) vistaPausa();
    else if (h.startsWith("#/p/")) vistaProducto(decodeURIComponent(h.slice(4)));
    else if (h.startsWith("#/pedido")) vistaPedido();
    else if (h.startsWith("#/catalogo")) { vistaCatalogo(); y = volverScroll; volverScroll = 0; }
    else if (h.startsWith("#/admin")) vistaAdmin();
    else if (h.startsWith("#/seguimiento")) vistaSeguimiento(decodeURIComponent(h.split("/")[2] || ""));
    else { vistaTienda(); y = volverScroll; volverScroll = 0; }
    actualizarBarra();
    if (S.enPausa() && S.esAdmin() && !h.startsWith("#/admin")) app.insertAdjacentHTML("afterbegin", '<div class="aviso-demo">⏸️ La tienda está en pausa: solo vos la ves así. <a href="#/admin">Ir a tu perfil para reabrirla</a></div>');
    window.scrollTo(0, y);
  }
  // Flechas para deslizar carruseles y videos (tipo reel)
  function agregarFlechas() {
    app.querySelectorAll(".fila-scroll, .reels").forEach(fila => {
      if (fila.parentElement.classList.contains("desliza")) return;
      const caja = document.createElement("div");
      caja.className = "desliza";
      fila.parentNode.insertBefore(caja, fila);
      caja.appendChild(fila);
      caja.insertAdjacentHTML("beforeend", '<button class="flecha izq" aria-label="Anteriores">‹</button><button class="flecha der" aria-label="Siguientes">›</button>');
      const izq = caja.querySelector(".flecha.izq"), der = caja.querySelector(".flecha.der");
      const paso = () => Math.max(160, fila.clientWidth * 0.8);
      izq.onclick = () => fila.scrollBy({ left: -paso(), behavior: "smooth" });
      der.onclick = () => fila.scrollBy({ left: paso(), behavior: "smooth" });
      const ver = () => {
        izq.hidden = fila.scrollLeft < 30;
        der.hidden = fila.scrollLeft + fila.clientWidth >= fila.scrollWidth - 30;
      };
      fila.addEventListener("scroll", ver, { passive: true });
      setTimeout(ver, 50); setTimeout(ver, 800);
    });
  }
  // Secciones que aparecen suavemente al bajar
  const aparecer = "IntersectionObserver" in window && !matchMedia("(prefers-reduced-motion: reduce)").matches
    ? new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add("visto"); aparecer.unobserve(e.target); } }), { threshold: 0, rootMargin: "0px 0px -40px 0px" }) : null;
  function animarSecciones() {
    if (!aparecer) return;
    app.querySelectorAll(".seccion, .destacado, .navidad, .finder-card, .ubicacion, .destacado-item").forEach(el => {
      if (el.dataset.anim || ["catalogo", "stock", "estrellas"].includes(el.id)) return; // los primeros productos se ven enseguida el.dataset.anim = "1"; el.classList.add("aparece"); aparecer.observe(el);
    });
  }
  // Cuenta regresiva: los números van bajando hasta los días que faltan
  function animarCuenta() {
    const el = app.querySelector(".cuenta-num");
    if (!el || el.dataset.anim) return;
    el.dataset.anim = "1";
    const hasta = +el.dataset.hasta;
    if (cuentaHecha || matchMedia("(prefers-reduced-motion: reduce)").matches) { el.textContent = hasta; return; }
    const arrancar = () => {
      const desde = +el.textContent, dur = 2600, t0 = performance.now();
      const paso = t => {
        const k = Math.min(1, (t - t0) / dur), e = 1 - Math.pow(1 - k, 3);
        const v = Math.round(desde - (desde - hasta) * e);
        if (String(v) !== el.textContent) { el.textContent = v; el.classList.remove("tic"); void el.offsetWidth; el.classList.add("tic"); }
        if (k < 1) requestAnimationFrame(paso); else { cuentaHecha = true; el.classList.add("llego"); confeti(30); }
      };
      requestAnimationFrame(paso);
    };
    if ("IntersectionObserver" in window) {
      const o = new IntersectionObserver(es => { if (es[0].isIntersecting) { o.disconnect(); arrancar(); } }, { threshold: 0.6 });
      o.observe(el);
    } else arrancar();
  }

  // ---------- Música de Navidad (Jingle Bells, melodía de dominio público, tocada por la página) ----------
  const musica = (() => {
    let ctx = null, sonando = false, timer = null, siguiente = 0, i = 0, master = null;
    const f = { C4: 261.63, D4: 293.66, E4: 329.63, F4: 349.23, G4: 392.0, A4: 440, C5: 523.25, G3: 196, C3: 130.81, F3: 174.61, D3: 146.83 };
    // [nota, pulsos]
    const M = [["E4",1],["E4",1],["E4",2],["E4",1],["E4",1],["E4",2],["E4",1],["G4",1],["C4",1.5],["D4",.5],["E4",4],
      ["F4",1],["F4",1],["F4",1.5],["F4",.5],["F4",1],["E4",1],["E4",1],["E4",.5],["E4",.5],["E4",1],["D4",1],["D4",1],["E4",1],["D4",2],["G4",2],
      ["E4",1],["E4",1],["E4",2],["E4",1],["E4",1],["E4",2],["E4",1],["G4",1],["C4",1.5],["D4",.5],["E4",4],
      ["F4",1],["F4",1],["F4",1.5],["F4",.5],["F4",1],["E4",1],["E4",1],["E4",.5],["E4",.5],["G4",1],["G4",1],["F4",1],["D4",1],["C4",4]];
    const BAJO = ["C3","G3","C3","G3","C3","G3","C3","G3","F3","C3","C3","G3","D3","G3","G3","G3"];
    const pulso = 0.3;
    function campana(t, frec, dur, vol) {
      [1, 2.01, 3.98].forEach((m, k) => {
        const o = ctx.createOscillator(), g = ctx.createGain();
        o.type = k ? "sine" : "triangle"; o.frequency.value = frec * m;
        const v = vol / (k * 2.2 + 1);
        g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v, t + 0.012);
        g.gain.exponentialRampToValueAtTime(0.0001, t + Math.max(0.35, dur * 1.6));
        o.connect(g); g.connect(master); o.start(t); o.stop(t + dur * 1.6 + 0.1);
      });
    }
    function cascabel(t) {
      const n = ctx.createBufferSource(), b = ctx.createBuffer(1, ctx.sampleRate * 0.08, ctx.sampleRate), d = b.getChannelData(0);
      for (let k = 0; k < d.length; k++) d[k] = (Math.random() * 2 - 1) * Math.pow(1 - k / d.length, 3);
      const hp = ctx.createBiquadFilter(), g = ctx.createGain();
      hp.type = "highpass"; hp.frequency.value = 6000; g.gain.value = 0.05;
      n.buffer = b; n.connect(hp); hp.connect(g); g.connect(master); n.start(t);
    }
    function programar() {
      while (siguiente < ctx.currentTime + 0.6) {
        const [nota, p] = M[i % M.length];
        campana(siguiente, f[nota], p * pulso, 0.22);
        const comp = Math.floor(M.slice(0, i % M.length).reduce((a, x) => a + x[1], 0) / 4);
        if (M.slice(0, i % M.length).reduce((a, x) => a + x[1], 0) % 4 === 0) campana(siguiente, f[BAJO[comp % BAJO.length]], 4 * pulso, 0.12);
        cascabel(siguiente); if (p >= 1) cascabel(siguiente + pulso / 2);
        siguiente += p * pulso; i++;
        if (i % M.length === 0) siguiente += pulso * 2;
      }
    }
    return {
      activar() {
        if (!ctx) { ctx = new (window.AudioContext || window.webkitAudioContext)(); master = ctx.createGain(); master.gain.value = 0.5; master.connect(ctx.destination); }
        ctx.resume(); sonando = true; siguiente = ctx.currentTime + 0.1; i = 0;
        programar(); timer = setInterval(programar, 200);
      },
      parar() { sonando = false; clearInterval(timer); if (ctx) ctx.suspend(); },
      get sonando() { return sonando; }
    };
  })();
  if (C.NAVIDAD) {
    const bm = document.createElement("button");
    bm.className = "btn-musica"; bm.setAttribute("aria-label", "Música de Navidad");
    bm.innerHTML = '<span class="nota">♪</span><span class="btn-musica-txt">Música</span>';
    document.querySelector(".top").insertBefore(bm, document.getElementById("btnPedidoTop"));
    bm.onclick = () => {
      if (musica.sonando) { musica.parar(); bm.classList.remove("on"); localStorage.setItem("bnzpy_musica", "0"); }
      else { musica.activar(); bm.classList.add("on"); localStorage.setItem("bnzpy_musica", "1"); }
    };
    // Arranca sola con el primer toque en cualquier parte de la página
    // (los navegadores no dejan sonar antes de que la persona toque algo).
    // Si alguna vez la apagó, respetamos eso.
    if (localStorage.getItem("bnzpy_musica") !== "0") {
      const primerToque = e => {
        if (location.hash.startsWith("#/admin") || e.target.closest(".btn-musica")) return;
        ["pointerdown", "keydown", "touchend"].forEach(ev => window.removeEventListener(ev, primerToque, true));
        if (!musica.sonando) { musica.activar(); bm.classList.add("on"); }
      };
      ["pointerdown", "keydown", "touchend"].forEach(ev => window.addEventListener(ev, primerToque, true));
    }
  }

  new MutationObserver(() => { agregarFlechas(); animarSecciones(); animarCuenta(); }).observe(app, { childList: true, subtree: true });
  // ---------- Mili, la guía ----------
  const PASOS_GUIA = [
    { sel: null, txt: "¡Hola! Soy <b>Mili</b> 💖 Te acompaño a comprar en milastorepy. Son 4 pasitos." },
    { sel: "#stock .btn, .card .btn", txt: "<b>1.</b> Tocá <b>Agregar</b> en lo que te guste." },
    { sel: ".destacado-item, .card-foto", txt: "<b>2.</b> Tocá una foto para ver más fotos, videos y el detalle." },
    { sel: "#btnPedidoTop", txt: "<b>3.</b> Acá arriba está <b>tu pedido</b>. Cuando termines, tocalo." },
    { sel: "#promo", txt: () => cuponVigente() ? `<b>4.</b> Si es tu primera compra, usá <b>${esc(C.CUPON)}</b> y tenés ${C.CUPON_PCT}% OFF llevando ${C.CUPON_UNIDADES}.` : "<b>4.</b> Dejá tu celu y te contactamos." },
    { sel: null, txt: "Confirmás tu pedido en la web o lo mandás por <b>WhatsApp</b>. <b>No pagás nada hasta coordinar.</b> ¿Dudas? Tocá el botón verde 💚" }
  ];
  const guia = document.createElement("div");
  guia.className = "guia";
  guia.innerHTML = `<div class="guia-globo" hidden><p class="guia-txt"></p><div class="guia-botones"><button class="guia-cerrar">Cerrar</button><button class="guia-sig">Siguiente</button></div></div>
    <button class="guia-reno" aria-label="Chat con Mili: te ayudo a encontrar lo tuyo">${mili("feliz")}<span class="guia-pregunta">💬</span></button>`;
  document.body.appendChild(guia);
  const globo = guia.querySelector(".guia-globo"), txtG = guia.querySelector(".guia-txt"), sig = guia.querySelector(".guia-sig");
  let pasoG = 0, marcado = null;
  const desmarcar = () => { if (marcado) marcado.classList.remove("guia-marca"); marcado = null; };
  function mostrarPaso() {
    desmarcar();
    const enPedido = location.hash.startsWith("#/pedido");
    if (enPedido) {
      txtG.innerHTML = "Completá <b>nombre y celular</b>, elegí envío o retiro y tocá <b>Confirmar pedido</b>. <b>No pagás nada todavía</b>: te contactamos para coordinar. 😉";
      sig.hidden = true; globo.hidden = false; return;
    }
    const p = PASOS_GUIA[pasoG];
    cara(["feliz", "", "pensando", "sorpresa", "", "risa"][pasoG]);
    txtG.innerHTML = typeof p.txt === "function" ? p.txt() : p.txt;
    sig.hidden = false; sig.textContent = pasoG === PASOS_GUIA.length - 1 ? "¡Dale!" : "Siguiente";
    globo.hidden = false;
    const el = p.sel && document.querySelector(p.sel);
    if (el) { marcado = el; el.classList.add("guia-marca"); el.scrollIntoView({ behavior: "smooth", block: "center" }); }
  }
  function cara(c) { guia.querySelector(".guia-reno .mili").src = `img/mili/mili${c ? "-" + c : ""}.png`; }
  function cerrarGuia() { cara("feliz"); globo.hidden = true; desmarcar(); localStorage.setItem("bnzpy_guia", "1"); }
  guia.querySelector(".guia-reno").onclick = () => { if (!globo.hidden) return cerrarGuia(); pasoG = 0; mostrarPaso(); };
  guia.querySelector(".guia-cerrar").onclick = cerrarGuia;
  sig.onclick = () => { if (pasoG >= PASOS_GUIA.length - 1) { cerrarGuia(); confeti(40); return; } pasoG++; mostrarPaso(); };
  window.addEventListener("hashchange", () => {
    guia.hidden = /^#\/(admin|pedido|catalogo|p\/)/.test(location.hash);
    if (!globo.hidden) { pasoG = 0; mostrarPaso(); }
  });
  guia.hidden = /^#\/(admin|pedido|catalogo|p\/)/.test(location.hash);
  // La primera vez se presenta solo (después del cartel de bienvenida)
  setTimeout(() => { if (!localStorage.getItem("bnzpy_guia") && !document.querySelector(".modal-fondo") && !guia.hidden) { pasoG = 0; mostrarPaso(); } }, 9000);

  // ---------- Mili, el chat (sin IA: busca en el catálogo ya cargado, costo cero) ----------
  const VACIAS = new Set("quiero busco buscando tenes tienen tenés hay algo algun alguna alguno un una unos unas el la los las de del para por con sin me mi mis que y o a al en es son lo le se te tu vos como cual cuales cuanto cuesta sale precio precios hola buenas buen dia tarde noches gracias porfa favor necesito ver mostrame mostra dame".split(" "));
  const SINONIMOS = {
    labial: ["labial", "gloss", "lip", "balsamo", "boca"], gloss: ["gloss", "labial", "lip"], boca: ["labial", "gloss", "balsamo"],
    crema: ["crema", "cream", "hidrat", "locion", "lotion"], hidratante: ["hidrat", "crema", "locion"],
    cara: ["facial", "rostro", "serum", "juvenne"], facial: ["facial", "rostro", "serum"], arrugas: ["retinol", "juvenne", "antiedad", "serum"],
    pelo: ["cabello", "shampoo", "acondicion"], cabello: ["cabello", "shampoo", "acondicion"],
    perfume: ["perfume", "fragancia", "colonia", "eau"], fragancia: ["fragancia", "perfume", "colonia"], colonia: ["colonia", "fragancia", "perfume"],
    gorra: ["gorra", "gorro", "cap"], gorras: ["gorra", "gorro"], sombrero: ["sombrero", "australiano"], bandolera: ["bandolera", "rinonera", "bolso"],
    maquillaje: ["maquillaje", "base", "mascara", "rimel", "sombra", "delineador", "labial", "rubor"], rimel: ["mascara", "pestan"],
    desodorante: ["desodorante", "deo", "antitranspirante"], nenes: ["chicos", "infantil", "kids"], chicos: ["chicos", "infantil", "kids"]
  };
  const PREGUNTAS = [
    { k: ["envio", "entrega", "delivery", "mandan", "llevan", "llega", "zona", "barrio", "donde", "ubicacion", "retiro", "retirar", "buscar"],
      r: "Entregamos en <b>San Lorenzo</b> 🚚 y también podés <b>retirar</b>. Elegís la opción al confirmar el pedido y coordinamos día y lugar por WhatsApp." },
    { k: ["pago", "pagar", "pagas", "abono", "abonar", "tarjeta", "efectivo", "transferencia", "giro", "cuotas", "sena"],
      r: "<b>No pagás nada al hacer el pedido.</b> Te contactamos y coordinamos el pago al momento de la entrega o el retiro 💖" },
    { k: ["tarda", "demora", "cuando", "dias", "pedido", "encargo"],
      r: "Lo que está en stock sale enseguida. Lo que dice <b>«A pedido»</b> tarda unos días: te avisamos cuando llega." },
    { k: ["oferta", "ofertas", "descuento", "promo", "liquidacion", "rebaja", "rebajado", "barato", "baratos"], ofertas: true },
    { k: ["regalo", "regalar", "navidad", "cumple", "cumpleanos", "amiga", "mama", "novia", "novio", "papa"], regalo: true },
    { k: ["comprar", "compro", "funciona", "pasos"], r: "Es fácil: 1) tocás <b>Agregar</b>, 2) abrís <b>tu pedido</b> arriba a la derecha, 3) dejás nombre y celu. Te contactamos y <b>pagás al coordinar</b>." },
    { k: ["original", "originales", "inspiracion", "replica"], r: "Los productos Arbell son originales del catálogo. Si tenés una duda puntual de un producto, escribinos y te contamos todo 😊" }
  ];
  const sinPlural = w => w.length > 4 ? w.replace(/(es|s)$/, "") : w;
  function topePrecio(t) {
    const m = t.match(/(\d[\d.]*)\s*(mil|k)?/);
    if (!m || !/(hasta|menos|maximo|max|gs|mil|\d{4,})/.test(t)) return 0;
    let n = +m[1].replace(/\./g, "");
    if (m[2] || n < 1000) n *= 1000;
    return n >= 5000 ? n : 0;
  }
  function buscarProductos(texto, tope) {
    const t = norm(texto);
    const palabras = t.replace(/[^a-z0-9ñ ]/g, " ").split(/\s+/).filter(w => w && !VACIAS.has(w) && !/^\d/.test(w) && w !== "mil" && w !== "hasta" && w !== "menos");
    if (!palabras.length && !tope) return [];
    const grupos = palabras.map(w => [...new Set([sinPlural(w), ...(SINONIMOS[w] || SINONIMOS[sinPlural(w)] || [])])]);
    const genero = /\b(hombre|el|masculin|varon|papa|novio)\b/.test(t) ? "M" : /\b(mujer|ella|femenin|mama|novia|amiga)\b/.test(t) ? "F" : "";
    return S.productos()
      .filter(p => p.visible && disponible(p) > 0 && (!tope || (p.precio > 0 && p.precio <= tope)))
      .map(p => {
        const nom = norm(p.nombre), cat = norm(p.categoria), det = norm(p.detalle);
        let s = 0, todas = true;
        grupos.forEach(g => {
          const v = Math.max(...g.map(k => nom.includes(k) ? 4 : cat.includes(k) ? 3 : det.includes(k) ? 1 : 0));
          if (!v) todas = false; s += v;
        });
        if (grupos.length && !s) return null;
        if (todas) s += 3;
        if (genero && /^Perfumes/.test(p.categoria)) s += String(p.codigo || "").startsWith(genero) ? 2 : -3;
        if (p.stock > 0) s += 1;
        if (enOferta(p)) s += 0.5;
        return { p, s };
      })
      .filter(x => x && (grupos.length ? x.s > 1 : true))
      .sort((a, b) => b.s - a.s || (tope ? b.p.precio - a.p.precio : a.p.precio - b.p.precio))
      .slice(0, 6).map(x => x.p);
  }
  function ofertasTop() {
    return S.productos().filter(p => p.visible && disponible(p) > 0 && enOferta(p))
      .sort((a, b) => pctRebaja(b) - pctRebaja(a)).slice(0, 6);
  }
  function regalos(para, tope) {
    const cats = para === "M" ? ["Perfumes hombre", "Perfumes árabes", "Gorras", "Combos"]
      : para === "chicos" ? ["Hogar, chicos y bienestar", "Gorras", "Combos"]
      : ["Combos", "Perfumes mujer", "Fragancias Arbell", "Maquillaje", "Facial y cabello"];
    return S.productos()
      .filter(p => p.visible && disponible(p) > 0 && p.precio > 0 && (!tope || p.precio <= tope) && cats.includes(p.categoria)
        && (para !== "M" || p.categoria !== "Perfumes árabes" || String(p.codigo || "").startsWith("M"))
        && (para !== "chicos" || p.categoria !== "Gorras" || /nin|chic|kids|infantil/.test(norm(p.nombre + " " + p.detalle))))
      .map(p => ({ p, s: cats.length - cats.indexOf(p.categoria) + (enOferta(p) ? 2 : 0) + (p.stock > 0 ? 1 : 0) + p.precio / (tope || 300000) }))
      .sort((a, b) => b.s - a.s).map(x => x.p)
      .filter((p, i, l) => l.slice(0, i).filter(q => q.categoria === p.categoria).length < 2).slice(0, 6);
  }

  const chat = document.createElement("div");
  chat.className = "chat-mili";
  chat.hidden = true;
  chat.setAttribute("role", "dialog");
  chat.setAttribute("aria-label", "Chat con Mili");
  chat.innerHTML = `
    <div class="chat-top">${mili("feliz")}<div><b>Mili</b><small>Te ayudo a encontrar lo tuyo</small></div><button type="button" class="chat-x" aria-label="Cerrar chat">✕</button></div>
    <div class="chat-msgs" aria-live="polite"></div>
    <form class="chat-form"><input type="text" maxlength="120" placeholder="Escribí qué buscás…" aria-label="Escribí qué buscás"><button type="submit" aria-label="Enviar">➤</button></form>`;
  guia.appendChild(chat);
  const msgs = chat.querySelector(".chat-msgs"), entrada = chat.querySelector("input");
  const abajo = () => { msgs.scrollTop = msgs.scrollHeight; };
  function decir(html, quien = "mili") {
    const d = document.createElement("div");
    d.className = "chat-msg " + quien;
    d.innerHTML = html;
    msgs.appendChild(d); abajo();
    return d;
  }
  function opciones(lista) {
    const d = decir(`<div class="chat-ops">${lista.map(([t], i) => `<button type="button" data-i="${i}">${t}</button>`).join("")}</div>`, "ops");
    d.querySelectorAll("button").forEach(b => b.onclick = () => { const [t, fn] = lista[+b.dataset.i]; decir(esc(t.replace(/<[^>]+>/g, "")), "yo"); d.remove(); fn(); });
  }
  function mostrar(lista, titulo) {
    if (!lista.length) return false;
    const ped = cuentas();
    const d = decir(`${titulo ? `<p>${titulo}</p>` : ""}<div class="chat-prods">${lista.map(p => `
      <div class="chat-prod">
        <a href="#/p/${encodeURIComponent(p.id)}" class="chat-foto" data-ir>${p.foto ? `<img src="${esc(p.foto)}" alt="" loading="lazy">` : ""}</a>
        <div class="chat-info"><a href="#/p/${encodeURIComponent(p.id)}" data-ir>${esc(p.nombre)}</a>
          <span>${enOferta(p) ? `<s>${plata(p.precio_antes)}</s> ` : ""}<b>${precioDe(p)}</b>${p.stock > 0 ? "" : " · a pedido"}</span></div>
        <button type="button" class="chat-mas" data-mas="${esc(p.id)}" aria-label="Agregar ${esc(p.nombre)}">${ped[p.id] ? "✓" : "+"}</button>
      </div>`).join("")}</div>`);
    d.querySelectorAll("[data-ir]").forEach(a => a.onclick = () => cerrarChat());
    d.querySelectorAll("[data-mas]").forEach(b => b.onclick = () => {
      const id = b.dataset.mas;
      if (llevaOpciones(id)) { cerrarChat(); elegirOpciones(id); return; }
      cambiarCantidad(id, 1); b.textContent = "✓"; toast("Agregado a tu pedido 💖");
    });
    return true;
  }
  function menu(txt) {
    if (txt) decir(txt);
    opciones([
      ["🔎 Buscar un producto", () => { decir("¡Dale! Escribime qué buscás. Por ejemplo: <i>labial</i>, <i>perfume dulce</i> o <i>gorra hasta 60 mil</i>."); entrada.focus(); }],
      ["🎁 Ideas de regalo", flujoRegalo],
      ["🔥 Ofertas", () => { mostrar(ofertasTop(), `Lo más rebajado${ofertaFin(false)} 🔥`) || decir("Hoy no hay rebajas activas, pero mirá el catálogo completo 😊"); seguir(); }],
      ["🌸 Elegir perfume", () => { cerrarChat(); finder(); }],
      ["🚚 Envíos y pago", () => { decir(PREGUNTAS[0].r); decir(PREGUNTAS[1].r); seguir(); }],
      ["💬 Hablar con una persona", aWhatsApp]
    ]);
  }
  function seguir() { opciones([["Otra cosa", () => menu("¿En qué más te ayudo?")], ["💬 Hablar por WhatsApp", aWhatsApp]]); }
  function aWhatsApp(consulta) {
    const txt = typeof consulta === "string" && consulta ? `Hola! Busco: ${consulta}` : "Hola! Tengo una consulta de milastorepy";
    decir(`Te contesta una persona, no un bot 😉<br><a class="chat-wa" href="${esc(linkWa(txt))}" target="_blank" rel="noopener">Escribir por WhatsApp</a>`);
  }
  function flujoRegalo() {
    decir("¡Me encanta! 🎁 ¿Para quién es?");
    const tope = para => () => {
      decir("¿Hasta cuánto querés gastar?");
      opciones([["Hasta Gs 50.000", 50000], ["Hasta Gs 100.000", 100000], ["Hasta Gs 200.000", 200000], ["No importa", 0]]
        .map(([t, n]) => [t, () => { mostrar(regalos(para, n), "Mirá estas ideas ✨") || decir("Con ese monto no encontré algo justo. Escribinos y te armamos algo a medida 💖"); seguir(); }]));
    };
    opciones([["Para ella", tope("F")], ["Para él", tope("M")], ["Para chicos", tope("chicos")]]);
  }
  function responder(texto) {
    const t = norm(texto);
    const crudas = t.replace(/[^a-z0-9ñ ]/g, " ").split(/\s+/).filter(Boolean);
    const palabras = [...new Set(crudas.concat(crudas.map(sinPlural)))];
    const tope = topePrecio(t);
    const pregunta = PREGUNTAS.find(q => q.k.some(k => palabras.includes(k)));
    const encontrados = buscarProductos(texto, tope);
    if (pregunta && pregunta.regalo && encontrados.length < 3) return flujoRegalo();
    if (pregunta && pregunta.ofertas) { mostrar(ofertasTop(), "Lo más rebajado 🔥") || decir("Hoy no hay rebajas activas."); return seguir(); }
    if (pregunta && pregunta.r && (!encontrados.length || crudas.length <= 4)) { decir(pregunta.r); return seguir(); }
    if (/\b(hola|buenas|buen dia|que tal)\b/.test(t) && !encontrados.length) return menu("¡Hola! 💖 ¿Qué andás buscando?");
    if (/\b(gracias|genial|listo|dale)\b/.test(t) && !encontrados.length) { decir("¡De nada! Cuando quieras, acá estoy 💖"); return seguir(); }
    if (mostrar(encontrados, tope ? `Esto encontré hasta ${plata(tope)} 👇` : "Esto encontré 👇")) {
      decir("Tocá <b>+</b> para sumarlo a tu pedido, o la foto para ver más.");
      return seguir();
    }
    decir(`Mmm, no lo encontré en la tienda 🤔 Pero si no lo tenemos, <b>te lo conseguimos</b>.`);
    aWhatsApp(texto.slice(0, 80));
    seguir();
  }
  chat.querySelector(".chat-form").onsubmit = e => {
    e.preventDefault();
    const v = entrada.value.trim();
    if (!v) return;
    entrada.value = "";
    msgs.querySelectorAll(".chat-msg.ops").forEach(x => x.remove());
    decir(esc(v), "yo");
    setTimeout(() => responder(v), 250);
  };
  function abrirChat() {
    cerrarGuia(); chat.hidden = false; guia.classList.add("con-chat");
    if (!msgs.children.length) menu("¡Hola! Soy <b>Mili</b> 💖 ¿Qué andás buscando? Elegí una opción o escribime.");
    abajo();
  }
  function cerrarChat() { chat.hidden = true; guia.classList.remove("con-chat"); }
  chat.querySelector(".chat-x").onclick = cerrarChat;
  guia.querySelector(".guia-reno").onclick = () => {
    if (!globo.hidden) return cerrarGuia();
    if (!chat.hidden) return cerrarChat();
    abrirChat();
  };
  window.addEventListener("hashchange", () => { if (/^#\/(admin|pedido|catalogo|p\/)/.test(location.hash)) cerrarChat(); });

  S.alFallar(msg => toast(msg));
  window.addEventListener("hashchange", ruta);
  app.innerHTML = '<div class="vacio">Cargando productos…</div>';
  if (C.NAVIDAD && window.BnzNavidad) { document.body.classList.add("navidad-on"); window.BnzNavidad.nieve(); }
  S.iniciar().then(() => {
    ruta(); S.visita(); bienvenida();
    setInterval(vigilarPausa, 30000);
    document.addEventListener("visibilitychange", vigilarPausa);
  }).catch(err => {
    console.error(err);
    app.innerHTML = '<div class="vacio"><h2 class="titulo">No pudimos cargar la tienda</h2><p>Revisá tu conexión y volvé a intentar.</p><button class="btn" onclick="location.reload()">Reintentar</button></div>';
  });
})();
