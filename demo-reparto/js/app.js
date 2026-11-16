// Reparto — demo pública.
// Pensada como las apps de conductores: cargar en dos toques, una sola lista de movimientos
// y los números que importan (lo que queda limpio, por hora y por paquete).

const $app = document.getElementById("app");
const $tabbar = document.getElementById("tabbar"); // barra de abajo (celu)
const $side = document.getElementById("side"); // menú al costado (compu)
const $sideFoot = document.getElementById("side-foot");

const esc = (s) =>
  String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const fmtDate = (s) => (s ? parseDate(s).toLocaleDateString("es-AR", { weekday: "short", day: "numeric", month: "short" }).replace(/\./g, "") : "—");
const diaTitulo = (s) => (s === today() ? "Hoy" : s === addDays(today(), -1) ? "Ayer" : cap1(fmtDate(s)));
const plural = (n, uno, varios) => `${num(n)} ${n === 1 ? uno : varios}`;
const horasTxt = (h) => {
  const hh = Math.floor(h), mm = Math.round((h - hh) * 60);
  return mm ? `${hh} h ${mm} min` : `${hh} h`;
};

const state = { per: "quincena", ref: today(), tipo: "todo", lastPath: "" };
try { state.per = localStorage.getItem("reparto:per") || "quincena"; } catch (e) {}

function toast(msg) {
  const t = document.getElementById("toast");
  t.textContent = msg;
  t.classList.add("show");
  clearTimeout(toast._t);
  toast._t = setTimeout(() => t.classList.remove("show"), 2400);
}
function go(hash) {
  if (location.hash === hash) render();
  else location.hash = hash;
}
function parseHash() {
  const raw = location.hash.replace(/^#/, "") || "/";
  const [path, query] = raw.split("?");
  return { path, parts: path.split("/").filter(Boolean), q: new URLSearchParams(query || "") };
}
async function guard(fn) {
  // Mientras guarda, el botón queda bloqueado (si se toca dos veces no se carga dos veces)
  const btn = document.querySelector('#form button[type="submit"]');
  const texto = btn && btn.textContent;
  if (btn) {
    if (btn.disabled) return;
    btn.disabled = true;
    btn.textContent = "Guardando…";
  }
  try {
    await fn();
  } catch (e) {
    console.error(e);
    toast("No se pudo guardar: " + (e.message || e));
  } finally {
    if (btn && btn.isConnected) {
      btn.disabled = false;
      btn.textContent = texto;
    }
  }
}
const miliReact = (kind, data) => typeof Mili !== "undefined" && Mili.react(kind, data);
const valNum = (id) => {
  const v = document.getElementById(id).value.trim().replace(",", ".");
  return v === "" ? null : Number(v);
};
const valTxt = (id) => document.getElementById(id).value.trim() || null;
const nombreUsuario = () => (db.user && db.miembros && db.miembros[(db.user.email || "").toLowerCase()]) || "";
const encabezado = (titulo, bajada = "", extra = "") => `<div class="top"><div><h1>${titulo}</h1>${bajada ? `<p>${bajada}</p>` : ""}</div>${extra}</div>`;
const volver = (href = "#/") => `<a class="back" href="${href}">‹ Volver</a>`;
const cajaVacia = (texto, href, boton) => `<div class="card vacia"><p>${texto}</p>${href ? `<a class="btn" href="${href}">${boton}</a>` : ""}</div>`;

/* ───────────────────────── Filtro de tiempo (uno solo para toda la app) ───────────────────────── */

const FILTROS = { semana: "Semana", quincena: "Quincena", mes: "Mes", todo: "Todo" };
const periodoActual = () => periodo(state.per, state.ref);

function filtro() {
  const p = periodoActual();
  const ultimo = p.tipo === "todo" || p.hasta >= today();
  return `<div class="filtro" id="filtro">
      <div class="seg">${Object.entries(FILTROS).map(([k, t]) => `<button data-act="per" data-p="${k}" class="${p.tipo === k ? "on" : ""}">${t}</button>`).join("")}</div>
      <div class="periodo">
        <button class="icon-btn" data-act="mover" data-d="-1" aria-label="Anterior" ${p.tipo === "todo" ? "disabled" : ""}>‹</button>
        <span>${esc(p.tipo === "todo" ? `Desde el ${fmtCorta(p.desde)}` : p.label)}</span>
        <button class="icon-btn" data-act="mover" data-d="1" aria-label="Siguiente" ${ultimo ? "disabled" : ""}>›</button>
      </div>
    </div>`;
}

/* ───────────────────────── Mili en las pantallas (semáforo) ───────────────────────── */

const NIVELES = {
  verde: { icon: "●", label: "Bien" },
  amarillo: { icon: "▲", label: "Atención" },
  rojo: { icon: "■", label: "Alerta" },
  gris: { icon: "○", label: "Sin datos" },
};
const ORDEN = { verde: 0, amarillo: 1, rojo: 2 };
const MOOD_NIVEL = { verde: "risa", amarillo: "pensando", rojo: "sorpresa", gris: "feliz" };
const miliCara = (n, size = "") => `<img class="mili-cara ${n} ${size}" src="img/avatar/${MOOD_NIVEL[n]}.png" alt="Mili: ${NIVELES[n].label}" />`;
const estado = (n) => `<span class="estado ${n}"><i aria-hidden="true">${NIVELES[n].icon}</i>${NIVELES[n].label}</span>`;

// Mili lee los números del período y los compara con lo de siempre
function calcularSalud(p) {
  const d = db.data;
  const n = numeros(d, p.desde, p.hasta);
  const h = numeros(d, primeraFecha(d), today());
  const ref = p.tipo === "todo" ? numeros(d, addDays(today(), -29), today()) : n; // con "Todo", el último mes contra todo
  const ritmo = ref.dias ? ref.paquetes / ref.dias : null;
  const ritmoH = h.dias ? h.paquetes / h.dias : null;
  const nivel = (v, a, b, masEsMejor) => (v == null || !isFinite(v) ? "gris" : masEsMejor ? (v >= a ? "verde" : v >= b ? "amarillo" : "rojo") : v <= a ? "verde" : v <= b ? "amarillo" : "rojo");
  const items = [];
  if (ritmo && ritmoH) {
    const nv = nivel(ritmo / ritmoH, 0.95, 0.8, true);
    items.push({ id: "ritmo", nivel: nv, texto: nv === "verde" ? `Ritmo bueno: <b>${num(Math.round(ritmo))} paquetes por día</b> (lo de siempre son ${num(Math.round(ritmoH))}).` : `Se hicieron <b>${num(Math.round(ritmo))} paquetes por día</b>, menos que lo de siempre (${num(Math.round(ritmoH))}). ¿Hubo menos trabajo o días cortos?` });
  }
  if (n.pctGastos != null) {
    const nv = nivel(n.pctGastos, 0.3, 0.45);
    items.push({ id: "gastos", nivel: nv, texto: nv === "verde" ? `Los gastos se llevan el <b>${pct(n.pctGastos)}</b> de lo ganado: está bien.` : `Nafta y auto se llevan el <b>${pct(n.pctGastos)}</b> de lo ganado. ${n.auto > n.nafta ? "Pesó mucho el auto." : "Conviene mirar la nafta."}` });
  }
  if (n.porHora != null && h.porHora) {
    const nv = p.tipo === "todo" ? "verde" : nivel(n.porHora / h.porHora, 0.95, 0.8, true);
    items.push({ id: "hora", nivel: nv, texto: `Quedaron <b>${money(n.porHora)} limpios por hora</b>${p.tipo === "todo" ? "" : ` (lo de siempre: ${money(h.porHora)})`}.` });
  }
  if (n.neto < 0) items.push({ id: "neto", nivel: "rojo", texto: "Se gastó más de lo que se ganó. Si fue por un arreglo grande puede pasar; si se repite, hay que revisarlo." });
  const colores = items.map((i) => i.nivel).filter((x) => x !== "gris");
  const general = colores.length ? colores.reduce((a, b) => (ORDEN[b] > ORDEN[a] ? b : a)) : "gris";
  const frase = { verde: "Viene bien 💪", amarillo: "Viene bien, con algo para mirar", rojo: "Hay algo que se come la plata", gris: "Todavía faltan datos para opinar" }[general];
  return { n, h, items, general, frase };
}

/* ───────────────────────── Inicio ───────────────────────── */

function viewInicio() {
  const d = db.data;
  const hayAlgo = d.actividad.length || d.nafta.length || d.pagos.length || d.auto.length;
  const hola = `Hola${nombreUsuario() ? ", " + esc(nombreUsuario()) : ""} 👋`;
  const fecha = cap1(parseDate(today()).toLocaleDateString("es-AR", { weekday: "long", day: "numeric", month: "long" }));
  const demo = REMOTE ? "" : `<div class="banner"><span><b>Esto es una demo:</b> los datos son inventados y lo que cargues queda solo en tu navegador. <a href="../" target="_top">← Volver a mila·ops</a></span>${hayAlgo ? "" : `<button class="btn sm" data-act="sample">Ver un ejemplo</button>`}</div>`;

  if (!hayAlgo)
    return { html: `${encabezado(hola, fecha)}${demo}
      <div class="card vacia"><p style="font-size:17px;color:var(--ink)"><b>Empecemos por hoy</b></p><p>Anotá cuántas entregas y colectas hiciste. Con eso ya ves cómo te va.</p><a class="btn" href="#/dia/${today()}">📦 Anotar el día de hoy</a></div>` };

  // Quincena en curso: lo que va ganado (estimado) y lo que faltaría cobrar
  const q = quincenaEnCurso(d);
  const hero = `<a class="card hero" href="#/numeros" data-act="verQuincena" id="hero">
      <div class="label">${cap1(quincenaLabel(q.q))}${q.est != null ? `<span class="chip-est">estimado</span>` : ""}</div>
      <div class="big">${q.est != null ? money(q.est) : `${num(q.paq)} paq.`}</div>
      <div class="sub">${q.est != null ? `ganados con ${plural(q.paq, "paquete", "paquetes")}` : "Cuando cobres el primer sueldo, te calculo lo que vas ganando"}</div>
      <div class="barra"><span style="width:${Math.min(100, q.avance * 100)}%"></span></div>
      <div class="hero-fila">
        <div><span>Adelantos</span><b>${money(q.adelantos)}</b></div>
        <div><span>${q.falta != null ? "Faltaría cobrar" : "Cierra en"}</span><b>${q.falta != null ? "≈ " + money(Math.max(0, q.falta)) : plural(q.quedan, "día", "días")}</b></div>
      </div></a>`;

  // Hoy
  const h = d.actividad.find((a) => a.fecha === today());
  const hoy = h
    ? `<a class="card hoy" href="#/dia/${today()}"><div class="ico">📦</div><div><div class="label">Hoy</div><b>${num(h.entregas)} entregas · ${num(h.colectas)} colectas</b><div class="small muted">${h.horas ? horasTxt(h.horas) : "Sin horas cargadas"}</div></div><span class="muted">Editar ›</span></a>`
    : `<a class="card hoy" href="#/dia/${today()}"><div class="ico">➕</div><div><div class="label">Hoy</div><b>Anotar el día</b><div class="small muted">Entregas, colectas y horas</div></div><span class="muted">›</span></a>`;

  // Meta de la semana
  const meta = Number(db.ajustes.meta_semanal) || 0;
  const sem = periodo("semana");
  const paqSem = paqDe(d, sem.desde, sem.hasta);
  const metaHtml = meta
    ? `<a class="card" href="#/mas" id="meta" style="margin-top:12px"><div class="row" style="justify-content:space-between"><span class="label">Meta de la semana</span><b class="num">${num(paqSem)} / ${num(meta)}</b></div>
        <div class="barra ${paqSem >= meta ? "ok" : ""}"><span style="width:${Math.min(100, (paqSem / meta) * 100)}%"></span></div>
        <div class="small muted" style="margin-top:6px">${paqSem >= meta ? "¡Meta cumplida! 🎉" : `Faltan ${plural(meta - paqSem, "paquete", "paquetes")}`}</div></a>`
    : `<a class="card" href="#/mas" id="meta" style="margin-top:12px"><span class="label">Meta de la semana</span><div class="small muted" style="margin-top:4px">Poné cuántos paquetes querés hacer por semana y te muestro cómo vas →</div></a>`;

  // Lo que dice Mili
  const s = calcularSalud(periodo("quincena"));
  const dicho = s.items.find((i) => i.nivel !== "verde") || s.items[0];
  const insight = `<a class="card insight" href="#/numeros" style="margin-top:12px">${miliCara(s.general)}
      <div><div class="who">Mili · ${NIVELES[s.general].label}</div><p>${dicho ? dicho.texto : s.frase}</p></div></a>`;

  const ultimos = movimientos(d).slice(0, 5);
  return {
    // En el celu va todo en una columna; en la compu, en dos (izquierda: la quincena y hoy; derecha: Mili y lo último)
    html: `${encabezado(hola, fecha)}${demo}
      <div class="dash"><div class="col">${hero}
        <div style="margin-top:12px">${hoy}</div>
        ${metaHtml}</div>
      <div class="col">${insight}
      <section class="sec"><div class="sec-head"><h2>Últimos movimientos</h2><a href="#/movimientos">Ver todos</a></div>
        <div class="lista">${ultimos.map(filaMov).join("")}</div></section></div></div>`,
  };
}

/* ───────────────────────── Movimientos: todo en una sola lista ───────────────────────── */

const TIPOS = { todo: "Todo", dia: "📦 Días", nafta: "⛽ Nafta", pago: "💵 Cobros", auto: "🔧 Auto" };

function movimientos(data) {
  return [
    ...data.actividad.map((x) => ({ x, t: "dia", ico: "📦", titulo: `${num(x.entregas)} entregas · ${num(x.colectas)} colectas`, sub: [x.horas ? horasTxt(x.horas) : "", x.notas].filter(Boolean).join(" · ") || "Día de reparto", monto: null, href: "#/dia/" + x.fecha })),
    ...data.nafta.map((x) => ({ x, t: "nafta", ico: "⛽", titulo: "Nafta", sub: x.notas || (x.comprobante ? "Con ticket" : ""), monto: -x.monto, href: "#/nafta/" + x.id })),
    ...data.pagos.map((x) => ({ x, t: "pago", ico: x.tipo === "sueldo" ? "💵" : "⏩", titulo: x.tipo === "sueldo" ? "Sueldo" : "Adelanto", sub: cap1(quincenaLabel(x.quincena || quincenaDe(x.fecha))), monto: x.monto, href: "#/pago/" + x.id })),
    ...data.auto.map((x) => ({ x, t: "auto", ico: "🔧", titulo: x.descripcion || "Arreglo", sub: [x.taller, (x.repuestos || []).length ? plural(x.repuestos.length, "repuesto", "repuestos") : ""].filter(Boolean).join(" · "), monto: -totalAuto(x), href: "#/arreglo/" + x.id })),
  ].sort((a, b) => (b.x.fecha + (b.x.created_at || "")).localeCompare(a.x.fecha + (a.x.created_at || "")));
}

const filaMov = (m) => `<a class="mov" href="${m.href}"><span class="ico ${m.t}">${m.ico}</span>
    <div class="txt"><div class="t">${esc(m.titulo)}${m.x.comprobante ? " 📎" : ""}</div><div class="s">${esc(m.sub)}</div></div>
    ${m.monto != null ? `<span class="m ${m.monto < 0 ? "" : "pos"}">${m.monto < 0 ? "−" : "+"}${money(Math.abs(m.monto))}</span>` : `<span class="m muted">›</span>`}</a>`;

function viewMovimientos() {
  const p = periodoActual();
  const t = state.tipo;
  const d = db.data;
  const enP = (arr) => enRango(arr, p.desde, p.hasta);
  const lista = movimientos({ actividad: enP(d.actividad), nafta: enP(d.nafta), pagos: enP(d.pagos), auto: enP(d.auto) }).filter((m) => t === "todo" || m.t === t);
  // Totales de lo que se ve
  const tot = {
    todo: () => [`${plural(lista.length, "movimiento", "movimientos")}`],
    dia: () => [`<b>${num(sum(lista, (m) => m.x.entregas))}</b> entregas`, `<b>${num(sum(lista, (m) => m.x.colectas))}</b> colectas`, horasTxt(sum(lista, (m) => m.x.horas || 0))],
    nafta: () => [`<b>${money(-sum(lista, "monto"))}</b> en ${plural(lista.length, "carga", "cargas")}`],
    pago: () => [`<b>${money(sum(lista, "monto"))}</b> cobrados`, `${money(sum(lista.filter((m) => m.x.tipo === "adelanto"), "monto"))} en adelantos`],
    auto: () => [`<b>${money(-sum(lista, "monto"))}</b>`, `mano de obra ${money(sum(lista, (m) => m.x.mano_obra))}`, `repuestos ${money(sum(lista, (m) => totalRepuestos(m.x)))}`],
  }[t]();
  const dias = [];
  for (const m of lista) {
    let g = dias[dias.length - 1];
    if (!g || g.fecha !== m.x.fecha) dias.push((g = { fecha: m.x.fecha, items: [] }));
    g.items.push(m);
  }
  return {
    html: `${encabezado("Movimientos", "Todo lo que se cargó, en una sola lista")}
      ${filtro()}
      <div class="chips" style="margin-bottom:12px">${Object.entries(TIPOS).map(([k, l]) => `<button class="chip ${t === k ? "on" : ""}" data-act="tipo" data-t="${k}">${l}</button>`).join("")}</div>
      ${lista.length ? `<p class="totales">${tot.join(" · ")}</p>` + dias.map((g) => `<div class="dia-head"><span>${diaTitulo(g.fecha)}</span></div><div class="lista">${g.items.map(filaMov).join("")}</div>`).join("")
        : cajaVacia("No hay nada cargado en este período.", null)}`,
  };
}

/* ───────────────────────── Números ───────────────────────── */

function viewNumeros() {
  const d = db.data;
  const p = periodoActual();
  const n = numeros(d, p.desde, p.hasta);
  const s = calcularSalud(p);
  const est = n.g.estimado ? `<span class="chip-est">incluye estimado</span>` : "";

  // Gráfico: los últimos 8 períodos (con "Todo", mes por mes)
  const paso = p.tipo === "todo" ? periodo("mes") : p;
  const cols = [];
  for (let x = paso, i = 0; i < 8 && x.hasta >= primeraFecha(d); i++, x = moverPeriodo(x, -1)) cols.unshift({ x, n: numeros(d, x.desde, x.hasta) });
  const max = Math.max(1, ...cols.map((c) => Math.abs(c.n.neto)));
  const corto = (v) => (Math.abs(v) >= 1e6 ? (v / 1e6).toLocaleString("es-AR", { maximumFractionDigits: 1 }) + " M" : Math.round(v / 1000) + " mil");

  const total = n.nafta + n.auto;
  return {
    html: `${encabezado("Números", "Cuánto queda limpio, por hora y por paquete")}
      ${filtro()}
      <div class="card hero" id="limpio">
        <div class="label">Te quedó limpio${est}</div>
        <div class="big">${money(n.neto)}</div>
        <div class="sub">Ganado ${money(n.ganado)} − gastos ${money(n.gastos)}</div>
      </div>
      <div class="tiles">
        <div class="tile"><small>Limpio por hora</small><b>${n.porHora != null ? money(n.porHora) : "—"}</b><small>${n.horas ? horasTxt(n.horas) + " trabajadas" : "Cargá las horas del día"}</small></div>
        <div class="tile"><small>Limpio por paquete</small><b>${n.porPaquete != null ? money(n.porPaquete) : "—"}</b><small>${plural(n.paquetes, "paquete", "paquetes")}</small></div>
        <div class="tile"><small>Entregas</small><b>${num(n.entregas)}</b><small>${plural(n.dias, "día", "días")} trabajados</small></div>
        <div class="tile"><small>Colectas</small><b>${num(n.colectas)}</b><small>${n.dias ? num(Math.round(n.paquetes / n.dias)) + " paq. por día" : ""}</small></div>
      </div>
      ${n.g.sinTarifa ? `<p class="small muted" style="margin:10px 4px 0">Hay paquetes de quincenas sin cobrar: cuando llegue el primer sueldo, los estimo.</p>` : n.g.estimado ? `<p class="small muted" style="margin:10px 4px 0">Lo de quincenas que todavía no se cobraron está estimado con lo que pagaron por paquete antes.</p>` : ""}

      <div class="dash"><div class="col">
      <section class="sec" id="mili-dice"><div class="sec-head"><h2>Lo que dice Mili</h2>${estado(s.general)}</div>
        <div class="card"><div class="insight">${miliCara(s.general, "lg")}<div><div class="who">Mili</div><p><b>${s.frase}</b></p></div></div>
          ${s.items.length ? `<ul class="salud-lista">${s.items.map((i) => `<li>${estado(i.nivel)}<span>${i.texto}</span></li>`).join("")}</ul>` : ""}</div></section>
      </div><div class="col">

      ${cols.length > 1 ? `<section class="sec"><div class="sec-head"><h2>Limpio por ${FILTROS[paso.tipo].toLowerCase()}</h2></div>
        <div class="card"><div class="graf">${cols.map((c) => `<div class="col ${c.x.desde === paso.desde ? "on" : ""}">
            <span class="v">${corto(c.n.neto)}</span><div class="bar ${c.n.neto < 0 ? "neg" : ""}" style="height:${(Math.abs(c.n.neto) / max) * 100}%"></div><span class="x">${esc(c.x.corto)}</span></div>`).join("")}</div></div></section>` : ""}

      <section class="sec"><div class="sec-head"><h2>Gastos</h2><b class="num">${money(total)}</b></div>
        <div class="card">${total ? `<div class="reparto-gastos"><span style="width:${(n.nafta / total) * 100}%"></span><span style="width:${(n.auto / total) * 100}%"></span></div>
          <div class="leyenda"><span><i style="background:var(--accent)"></i>Nafta ${money(n.nafta)}</span><span><i style="background:#6a5acd"></i>Auto ${money(n.auto)}</span></div>` : `<span class="muted small">Sin gastos en este período 🙌</span>`}</div></section>
      </div></div>`,
  };
}

/* ───────────────────────── Más ───────────────────────── */

function viewMas() {
  const dark = document.documentElement.dataset.theme === "dark" ||
    (!document.documentElement.dataset.theme && matchMedia("(prefers-color-scheme: dark)").matches);
  const hayAlgo = Object.values(db.data).some((a) => a.length);
  return {
    html: `${encabezado("Más")}
      <form class="card" id="form">
        <div class="field"><label for="f-meta">Meta de paquetes por semana</label>
          <input id="f-meta" type="number" inputmode="numeric" min="0" value="${esc(db.ajustes.meta_semanal ?? "")}" placeholder="Ej.: 300" />
          <span class="hint">Entregas + colectas. Se ve en el inicio con una barrita.</span></div>
        <button class="btn" type="submit">Guardar meta</button>
      </form>
      <div class="card opciones" style="margin-top:12px">
        <button class="opcion" data-act="theme"><span>${dark ? "☀️ Modo claro" : "🌙 Modo oscuro"}</span><span class="flecha">›</span></button>
        <button class="opcion" data-act="exportar"><span>⬇️ Bajar todo en planilla<small>Para Excel o Google Sheets</small></span><span class="flecha">›</span></button>
        ${REMOTE ? `<button class="opcion" data-act="logout"><span>🔒 Bloquear<small>La próxima vez pide el PIN de nuevo</small></span><span class="flecha">›</span></button>`
        : `<button class="opcion" data-act="sample"><span>🧪 Cargar datos de ejemplo</span><span class="flecha">›</span></button>
        ${hayAlgo ? `<button class="opcion" data-act="vaciar"><span style="color:var(--critical-ink)">🗑️ Borrar todo y empezar de cero</span><span class="flecha">›</span></button>` : ""}`}
      </div>
      <p class="small muted" style="text-align:center;margin-top:18px">Reparto · ${REMOTE ? "conectado, lo que cargues lo ven los dos" : "modo demo, datos en este navegador"}</p>`,
    mount() {
      document.getElementById("form").onsubmit = (e) => {
        e.preventDefault();
        guard(async () => {
          await db.guardarAjustes({ ...db.ajustes, meta_semanal: valNum("f-meta") });
          toast("Meta guardada ✓");
          go("#/");
        });
      };
    },
  };
}

/* ───────────────────────── Cargar (la hoja del "+") ───────────────────────── */

function abrirCargar() {
  if (document.querySelector(".sheet-fondo")) return;
  const f = document.createElement("div");
  f.className = "sheet-fondo";
  f.innerHTML = `<div class="sheet" role="dialog" aria-label="¿Qué querés cargar?"><div class="asa"></div><h2>¿Qué querés cargar?</h2>
    <div class="sheet-grid">
      <a href="#/dia/${today()}"><span>📦</span>El día<small>Entregas, colectas y horas</small></a>
      <a href="#/nafta/nuevo"><span>⛽</span>Nafta<small>Monto y foto del ticket</small></a>
      <a href="#/pago/nuevo"><span>💵</span>Cobro<small>Sueldo o adelanto</small></a>
      <a href="#/arreglo/nuevo"><span>🔧</span>Arreglo<small>Mecánico y repuestos</small></a>
    </div></div>`;
  f.onclick = (e) => (e.target === f || e.target.closest("a")) && f.remove();
  document.body.appendChild(f);
}

/* ───────────────────────── Formularios ───────────────────────── */

// Botones rápidos de fecha (hoy / ayer) para no abrir el calendario
const fechaRapida = (id, valor) => `<div class="field"><label for="${id}">Día</label>
    <div class="rapidos"><button type="button" class="chip" data-fecha="${today()}" data-para="${id}">Hoy</button><button type="button" class="chip" data-fecha="${addDays(today(), -1)}" data-para="${id}">Ayer</button></div>
    <input id="${id}" type="date" value="${valor}" max="${today()}" required /></div>`;
function montarFechas(onChange) {
  const marcar = () => document.querySelectorAll("[data-fecha]").forEach((b) => b.classList.toggle("on", document.getElementById(b.dataset.para).value === b.dataset.fecha));
  document.querySelectorAll("[data-fecha]").forEach((b) => (b.onclick = () => {
    const i = document.getElementById(b.dataset.para);
    i.value = b.dataset.fecha;
    i.dispatchEvent(new Event("change"));
  }));
  document.querySelectorAll('input[type="date"]').forEach((i) => i.addEventListener("change", () => { marcar(); onChange && onChange(); }));
  marcar();
}
const contador = (id, label, ayuda) => `<div class="field"><span class="label-txt">${label}</span>
    <div class="contador"><button type="button" data-paso="-1" data-para="${id}" aria-label="Uno menos">−</button>
    <input id="${id}" type="number" inputmode="numeric" min="0" placeholder="0" aria-label="${label}" />
    <button type="button" data-paso="1" data-para="${id}" aria-label="Uno más">+</button></div><span class="hint">${ayuda}</span></div>`;
function montarContadores() {
  document.querySelectorAll("[data-paso]").forEach((b) => (b.onclick = () => {
    const i = document.getElementById(b.dataset.para);
    i.value = Math.max(0, (Number(i.value) || 0) + Number(b.dataset.paso));
  }));
}
const accionesForm = (borrar, volverA) => `<div class="acciones-form">${borrar ? `<button class="btn danger" type="button" id="f-borrar">Borrar</button>` : ""}<a class="btn ghost" href="${volverA}">Cancelar</a><button class="btn" type="submit">Guardar</button></div>`;
const atras = () => "#" + (state.volverA || "/");

// El día: entregas, colectas y horas (un renglón por día; si ya estaba, se corrige)
function viewDia(fecha) {
  fecha = /^\d{4}-\d{2}-\d{2}$/.test(fecha || "") ? fecha : today();
  const delDia = (f) => db.data.actividad.find((a) => a.fecha === f);
  return {
    html: `${volver(atras())}${encabezado("El día", "Si ya estaba cargado, lo corregís acá")}
      <form class="card" id="form">
        ${fechaRapida("f-fecha", fecha)}
        ${contador("f-ent", "📦 Entregas", "Paquetes entregados a clientes")}
        ${contador("f-col", "🏪 Colectas", "Paquetes retirados en el vendedor y llevados al depósito")}
        <div class="field"><label for="f-horas">⏱️ Horas trabajadas</label>
          <div class="rapidos">${[6, 8, 9, 10].map((h) => `<button type="button" class="chip" data-horas="${h}">${h} h</button>`).join("")}</div>
          <input id="f-horas" type="number" inputmode="decimal" min="0" max="24" step="0.5" placeholder="Ej.: 8,5" />
          <span class="hint">Con las horas te calculo cuánto queda limpio por hora</span></div>
        <div class="field"><label for="f-notas">Notas</label><input id="f-notas" placeholder="Opcional" /></div>
        ${accionesForm(true, atras())}
      </form>`,
    mount() {
      const $ = (i) => document.getElementById(i);
      const llenar = () => {
        const x = delDia($("f-fecha").value);
        $("f-ent").value = x ? x.entregas ?? "" : "";
        $("f-col").value = x ? x.colectas ?? "" : "";
        $("f-horas").value = x && x.horas ? x.horas : "";
        $("f-notas").value = x ? x.notas || "" : "";
        $("f-borrar").hidden = !x;
      };
      llenar();
      montarFechas(llenar);
      montarContadores();
      document.querySelectorAll("[data-horas]").forEach((b) => (b.onclick = () => ($("f-horas").value = b.dataset.horas)));
      $("f-borrar").onclick = () => actions.borrar({ t: "actividad", id: delDia($("f-fecha").value).id });
      $("form").onsubmit = (e) => {
        e.preventDefault();
        guard(async () => {
          const row = { fecha: $("f-fecha").value, entregas: valNum("f-ent") || 0, colectas: valNum("f-col") || 0, horas: valNum("f-horas"), notas: valTxt("f-notas") };
          const x = delDia(row.fecha);
          if (x) await db.update("actividad", x.id, row);
          else await db.insert("actividad", row);
          toast("Día guardado ✓");
          miliReact("dia", row);
          go(atras());
        });
      };
    },
  };
}

function viewNafta(id) {
  const x = id && id !== "nuevo" ? db.data.nafta.find((a) => a.id === id) : null;
  if (id && id !== "nuevo" && !x) return notFound();
  const ultimos = [...new Set(db.data.nafta.slice(-8).map((n) => n.monto))].slice(-3);
  return {
    html: `${volver(atras())}${encabezado(x ? "Editar nafta" : "Nafta")}
      <form class="card" id="form">
        <div class="field"><label for="f-monto">Monto</label><input id="f-monto" class="monto-grande" type="number" inputmode="numeric" min="1" value="${esc(x ? x.monto : "")}" placeholder="$ 0" required />
          ${ultimos.length && !x ? `<div class="rapidos">${ultimos.map((m) => `<button type="button" class="chip" data-monto="${m}">${money(m)}</button>`).join("")}</div>` : ""}</div>
        ${fechaRapida("f-fecha", x ? x.fecha : today())}
        ${campoComprobante(x && x.comprobante, "Sacale foto al ticket")}
        <div class="field"><label for="f-notas">Notas</label><input id="f-notas" value="${esc(x ? x.notas || "" : "")}" placeholder="Opcional" /></div>
        ${accionesForm(!!x, atras())}
      </form>`,
    mount() {
      const est = montarComprobante();
      montarFechas();
      document.querySelectorAll("[data-monto]").forEach((b) => (b.onclick = () => (document.getElementById("f-monto").value = b.dataset.monto)));
      if (x) document.getElementById("f-borrar").onclick = () => actions.borrar({ t: "nafta", id: x.id });
      document.getElementById("form").onsubmit = (e) => {
        e.preventDefault();
        guard(async () => {
          const row = { fecha: document.getElementById("f-fecha").value, monto: valNum("f-monto"), notas: valTxt("f-notas") };
          row.comprobante = await guardarComprobante(est, "nafta", x ? x.comprobante : null);
          if (x) await db.update("nafta", x.id, row);
          else await db.insert("nafta", row);
          toast("Nafta guardada ✓");
          miliReact("nafta", row);
          go(atras());
        });
      };
    },
  };
}

function viewPago(id) {
  const x = id && id !== "nuevo" ? db.data.pagos.find((a) => a.id === id) : null;
  if (id && id !== "nuevo" && !x) return notFound();
  let tipo = x ? x.tipo : "sueldo";
  // El sueldo suele ser de la quincena anterior; el adelanto, de la que está corriendo
  const qDef = (t) => (t === "sueldo" ? quincenaMover(quincenaDe(today()), -1) : quincenaDe(today()));
  const opciones = [];
  for (let k = quincenaDe(today()), i = 0; i < 6; i++, k = quincenaMover(k, -1)) opciones.push(k);
  if (x && x.quincena && !opciones.includes(x.quincena)) opciones.push(x.quincena);
  return {
    html: `${volver(atras())}${encabezado(x ? "Editar cobro" : "Cobro")}
      <form class="card" id="form">
        <div class="seg" id="f-tipo"><button type="button" data-v="sueldo" class="${tipo === "sueldo" ? "on" : ""}">💵 Sueldo</button><button type="button" data-v="adelanto" class="${tipo === "adelanto" ? "on" : ""}">⏩ Adelanto</button></div>
        <div class="field"><label for="f-monto">Monto</label><input id="f-monto" class="monto-grande" type="number" inputmode="numeric" min="1" value="${esc(x ? x.monto : "")}" placeholder="$ 0" required /></div>
        <div class="field"><label for="f-q">Es de la</label>
          <select id="f-q">${opciones.map((k) => `<option value="${k}" ${(x ? x.quincena : qDef(tipo)) === k ? "selected" : ""}>${cap1(quincenaLabel(k))}</option>`).join("")}</select>
          <span class="hint" id="h-q"></span></div>
        ${fechaRapida("f-fecha", x ? x.fecha : today())}
        ${campoComprobante(x && x.comprobante, "Captura de la transferencia o foto del recibo")}
        <div class="field"><label for="f-notas">Notas</label><input id="f-notas" value="${esc(x ? x.notas || "" : "")}" placeholder="Opcional" /></div>
        ${accionesForm(!!x, atras())}
      </form>`,
    mount() {
      const $ = (i) => document.getElementById(i);
      const est = montarComprobante();
      montarFechas();
      const hint = () => ($("h-q").textContent = tipo === "sueldo" ? "El sueldo que llega a principio de mes suele ser de la quincena anterior" : "El adelanto se descuenta del sueldo de esta quincena");
      hint();
      $("f-tipo").onclick = (e) => {
        const b = e.target.closest("button[data-v]");
        if (!b) return;
        $("f-tipo").querySelectorAll("button").forEach((y) => y.classList.toggle("on", y === b));
        tipo = b.dataset.v;
        if (!x) $("f-q").value = qDef(tipo);
        hint();
      };
      if (x) $("f-borrar").onclick = () => actions.borrar({ t: "pagos", id: x.id });
      $("form").onsubmit = (e) => {
        e.preventDefault();
        guard(async () => {
          const row = { fecha: $("f-fecha").value, tipo, monto: valNum("f-monto"), quincena: $("f-q").value, notas: valTxt("f-notas") };
          row.comprobante = await guardarComprobante(est, "pagos", x ? x.comprobante : null);
          if (x) await db.update("pagos", x.id, row);
          else await db.insert("pagos", row);
          toast("Cobro guardado ✓");
          miliReact("pago", row);
          go(atras());
        });
      };
    },
  };
}

function viewArreglo(id) {
  const x = id && id !== "nuevo" ? db.data.auto.find((a) => a.id === id) : null;
  if (id && id !== "nuevo" && !x) return notFound();
  const reps = x && x.repuestos && x.repuestos.length ? x.repuestos : [{}];
  const filaRep = (r = {}) => `<div class="rep-fila"><input class="r-det" placeholder="Repuesto" value="${esc(r.detalle || "")}" />
    <input class="r-monto" type="number" inputmode="numeric" min="0" placeholder="$" value="${esc(r.monto ?? "")}" /><button type="button" class="icon-btn" data-quitar aria-label="Quitar repuesto">✕</button></div>`;
  return {
    html: `${volver(atras())}${encabezado(x ? "Editar arreglo" : "Arreglo del auto")}
      <form class="card" id="form">
        <div class="field"><label for="f-desc">¿Qué se arregló?</label><input id="f-desc" value="${esc(x ? x.descripcion || "" : "")}" placeholder="Ej.: cambio de embrague" required /></div>
        <div class="dos">
          <div class="field"><label for="f-mano">Mano de obra</label><input id="f-mano" type="number" inputmode="numeric" min="0" value="${esc(x ? x.mano_obra || "" : "")}" placeholder="$" /></div>
          <div class="field"><label for="f-taller">Taller</label><input id="f-taller" value="${esc(x ? x.taller || "" : "")}" placeholder="Opcional" /></div>
        </div>
        <div class="field"><span class="label-txt">Repuestos</span><div id="reps">${reps.map(filaRep).join("")}</div>
          <button type="button" class="btn ghost sm" id="f-addrep" style="justify-self:start">+ Otro repuesto</button></div>
        <div class="total-auto">Total: <span class="num" id="f-total">$ 0</span></div>
        ${fechaRapida("f-fecha", x ? x.fecha : today())}
        ${campoComprobante(x && x.comprobante, "Foto de la factura o del presupuesto")}
        <div class="field"><label for="f-notas">Notas</label><input id="f-notas" value="${esc(x ? x.notas || "" : "")}" placeholder="Opcional" /></div>
        ${accionesForm(!!x, atras())}
      </form>`,
    mount() {
      const $ = (i) => document.getElementById(i);
      const est = montarComprobante();
      montarFechas();
      const leerReps = () => [...document.querySelectorAll(".rep-fila")]
        .map((f) => ({ detalle: f.querySelector(".r-det").value.trim(), monto: Number(f.querySelector(".r-monto").value) || 0 }))
        .filter((r) => r.detalle || r.monto);
      const total = () => ($("f-total").textContent = money((valNum("f-mano") || 0) + sum(leerReps(), "monto")));
      $("form").addEventListener("input", total);
      total();
      $("f-addrep").onclick = () => {
        $("reps").insertAdjacentHTML("beforeend", filaRep());
        $("reps").lastElementChild.querySelector(".r-det").focus();
      };
      $("reps").addEventListener("click", (e) => {
        const b = e.target.closest("[data-quitar]");
        if (!b) return;
        if (document.querySelectorAll(".rep-fila").length > 1) b.parentElement.remove();
        else b.parentElement.querySelectorAll("input").forEach((i) => (i.value = ""));
        total();
      });
      if (x) $("f-borrar").onclick = () => actions.borrar({ t: "auto", id: x.id });
      $("form").onsubmit = (e) => {
        e.preventDefault();
        guard(async () => {
          const row = { fecha: $("f-fecha").value, descripcion: valTxt("f-desc"), taller: valTxt("f-taller"), mano_obra: valNum("f-mano") || 0, repuestos: leerReps(), notas: valTxt("f-notas") };
          row.comprobante = await guardarComprobante(est, "auto", x ? x.comprobante : null);
          if (x) await db.update("auto", x.id, row);
          else await db.insert("auto", row);
          toast("Arreglo guardado ✓");
          miliReact("auto", { ...row, total: totalAuto(row) });
          go(atras());
        });
      };
    },
  };
}

/* ───────────────────────── Comprobantes (foto o PDF) ───────────────────────── */

function campoComprobante(actual = "", ayuda = "") {
  return `<div class="field"><label for="f-comp">📎 Comprobante <span class="muted small">(opcional)</span></label>
      ${actual ? `<div class="row" id="f-comp-actual"><button type="button" class="btn ghost sm" data-act="verComp" data-ruta="${esc(actual)}">Ver el que está</button>
        <button type="button" class="btn ghost sm" id="f-comp-quitar">Quitar</button></div>` : ""}
      <input id="f-comp" type="file" accept="image/*,application/pdf" />
      <span class="hint" id="f-comp-hint">${actual ? "Elegí otro solo si querés reemplazarlo" : ayuda}</span></div>`;
}
function montarComprobante() {
  const est = {};
  const input = document.getElementById("f-comp");
  const hint = document.getElementById("f-comp-hint");
  input.onchange = () => {
    est.archivo = input.files[0] || null;
    if (est.archivo) hint.textContent = est.archivo.size > 5242880 && !est.archivo.type.startsWith("image/") ? "Ese archivo pesa más de 5 MB: elegí uno más liviano" : `📎 ${est.archivo.name}`;
  };
  const quitar = document.getElementById("f-comp-quitar");
  if (quitar)
    quitar.onclick = () => {
      est.quitar = true;
      document.getElementById("f-comp-actual").innerHTML = `<span class="small muted">Se va a quitar al guardar.</span>`;
    };
  return est;
}
async function guardarComprobante(est, carpeta, actual = null) {
  if (est.archivo) {
    const ruta = await db.subirComprobante(est.archivo, carpeta);
    if (actual) db.borrarComprobante(actual);
    return ruta;
  }
  if (est.quitar) {
    db.borrarComprobante(actual);
    return null;
  }
  return actual;
}
async function verComprobante(ruta) {
  const v = document.createElement("div");
  v.className = "visor";
  v.innerHTML = `<div class="visor-caja"><p class="muted small">Cargando…</p></div>`;
  v.onclick = (e) => (e.target === v || e.target.closest("[data-cerrar]")) && v.remove();
  document.body.appendChild(v);
  try {
    const url = await db.verComprobante(ruta);
    const pdf = /\.pdf($|\?)/i.test(ruta) || ruta.startsWith("data:application/pdf");
    v.querySelector(".visor-caja").innerHTML = `${pdf ? `<p>Es un PDF.</p>` : `<img src="${esc(url)}" alt="Comprobante" />`}
      <div class="row" style="justify-content:center;margin-top:12px"><a class="btn ghost sm" href="${esc(url)}" target="_blank" rel="noopener">Abrir aparte</a><button class="btn sm" data-cerrar>Cerrar</button></div>`;
  } catch (e) {
    v.querySelector(".visor-caja").innerHTML = `<p style="color:var(--critical-ink)">No se pudo abrir.</p><button class="btn sm" data-cerrar>Cerrar</button>`;
  }
}

/* ───────────────────────── Planilla ───────────────────────── */

function exportar() {
  const rows = movimientos(db.data).reverse().map((m) => ({
    fecha: m.x.fecha,
    que: { dia: "Día de reparto", nafta: "Nafta", pago: m.x.tipo === "sueldo" ? "Sueldo" : "Adelanto", auto: "Auto" }[m.t],
    entregas: m.t === "dia" ? m.x.entregas : "",
    colectas: m.t === "dia" ? m.x.colectas : "",
    horas: m.t === "dia" ? m.x.horas ?? "" : "",
    detalle: m.t === "auto" ? [m.x.descripcion, m.x.mano_obra ? `mano de obra ${m.x.mano_obra}` : "", ...(m.x.repuestos || []).map((r) => `${r.detalle} ${r.monto}`)].filter(Boolean).join(" · ") : m.t === "pago" ? m.sub : "",
    monto: m.monto ?? "",
    notas: m.x.notas || "",
  }));
  if (!rows.length) return toast("No hay datos para bajar");
  const cols = Object.keys(rows[0]);
  const cell = (v) => {
    const s = v == null ? "" : String(v);
    return /[";\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const csv = "﻿" + [cols.join(";"), ...rows.map((r) => cols.map((c) => cell(r[c])).join(";"))].join("\n");
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
  a.download = `reparto-${today()}.csv`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

/* ───────────────────────── Ingreso ───────────────────────── */

function authError(err) {
  const m = (err && err.message) || "";
  if (/Invalid login credentials/i.test(m)) return "El mail o la contraseña no son correctos.";
  if (/signups|not allowed|Database error/i.test(m)) return "Ese mail no tiene acceso.";
  return "No pudimos seguir: " + m;
}
async function enterApp() {
  if (!(await db.isMember())) return renderNoAccess();
  await db.load();
  state.lastPath = "";
  render();
}
// Pantalla del PIN: 6 números, con teclado grande. Entra sola al tocar el sexto.
function renderLogin(msg = "") {
  $tabbar.hidden = true;
  $side.hidden = true;
  if (typeof Mili !== "undefined") Mili.hide();
  let pin = "";
  $app.innerHTML = `<div class="login pin"><div class="pin-caja">
      <div class="marca"><span>📦</span><span>Reparto</span></div>
      <p class="muted" id="pin-msg">${msg ? `<span class="neg">${esc(msg)}</span>` : "Ingresá el PIN de 6 números"}</p>
      <div class="pin-puntos" id="pin-puntos">${"<i></i>".repeat(6)}</div>
      <div class="pin-teclado">${[1, 2, 3, 4, 5, 6, 7, 8, 9, "", 0, "⌫"].map((k) => k === "" ? "<span></span>" : `<button type="button" data-k="${k}" aria-label="${k === "⌫" ? "Borrar" : k}">${k}</button>`).join("")}</div>
    </div></div>`;
  const puntos = () => document.querySelectorAll("#pin-puntos i").forEach((p, i) => p.classList.toggle("on", i < pin.length));
  const probar = async () => {
    document.getElementById("pin-msg").textContent = "Entrando…";
    try {
      await db.entrarConPin(pin);
      await enterApp();
    } catch (err) {
      const caja = document.querySelector(".pin-caja");
      caja.classList.remove("mal"); void caja.offsetWidth; caja.classList.add("mal");
      pin = "";
      puntos();
      const m = (err && err.message) || "";
      document.getElementById("pin-msg").innerHTML = `<span class="neg">${/Invalid login/i.test(m) ? "PIN incorrecto, probá de nuevo" : /rate|too many/i.test(m) ? "Muchos intentos. Esperá unos minutos" : "No se pudo entrar: " + esc(m)}</span>`;
    }
  };
  const tecla = (k) => {
    if (k === "⌫") pin = pin.slice(0, -1);
    else if (/^\d$/.test(k) && pin.length < 6) pin += k;
    puntos();
    if (pin.length === 6) probar();
  };
  document.querySelector(".pin-teclado").onclick = (e) => {
    const b = e.target.closest("[data-k]");
    if (b) tecla(b.dataset.k);
  };
  // En la compu también se puede tipear
  document.onkeydown = (e) => {
    if (!document.querySelector(".pin")) return (document.onkeydown = null);
    if (/^\d$/.test(e.key)) tecla(e.key);
    else if (e.key === "Backspace") tecla("⌫");
  };
}
function viewClave() {
  return {
    html: `${volver("#/mas")}${encabezado("Mi contraseña")}
      <form class="card" id="form">
        <div class="field"><label for="f-p1">Nueva contraseña</label><input id="f-p1" type="password" minlength="6" autocomplete="new-password" required /><span class="hint">Mínimo 6 caracteres</span></div>
        <div class="field"><label for="f-p2">Repetila</label><input id="f-p2" type="password" minlength="6" autocomplete="new-password" required /></div>
        <button class="btn" type="submit">Guardar contraseña</button>
      </form>`,
    mount() {
      document.getElementById("form").onsubmit = (e) => {
        e.preventDefault();
        const p1 = document.getElementById("f-p1").value;
        if (p1 !== document.getElementById("f-p2").value) return toast("Las dos contraseñas no coinciden");
        guard(async () => {
          await db.setPassword(p1);
          toast("Contraseña guardada");
          go("#/");
        });
      };
    },
  };
}
function renderNoAccess() {
  $tabbar.hidden = true;
  $side.hidden = true;
  if (typeof Mili !== "undefined") Mili.hide();
  $app.innerHTML = `<div class="login"><div class="card"><h2>Sin acceso</h2><p class="small">${esc(db.user.email)} no está en la lista de la app.</p><button class="btn ghost" data-act="logout">Probar con otro mail</button></div></div>`;
}
const notFound = () => ({ html: cajaVacia("No encontramos lo que buscabas.", "#/", "Ir al inicio") });

/* ───────────────────────── Acciones ───────────────────────── */

const actions = {
  cargar: () => abrirCargar(),
  per: (dd) => {
    state.per = dd.p;
    state.ref = today();
    try { localStorage.setItem("reparto:per", dd.p); } catch (e) {}
    render();
  },
  mover: (dd) => {
    const p = moverPeriodo(periodoActual(), Number(dd.d));
    if (p.desde <= today()) state.ref = p.desde;
    render();
  },
  verQuincena: () => {
    state.per = "quincena";
    state.ref = today();
    go("#/numeros");
  },
  tipo: (dd) => {
    state.tipo = dd.t;
    render();
  },
  verComp: (dd) => verComprobante(dd.ruta),
  exportar: () => exportar(),
  borrar: async (dd) => {
    if (!confirm("¿Borrarlo? No se puede deshacer.")) return;
    try {
      await db.remove(dd.t, dd.id);
      toast("Borrado");
      go("#/movimientos");
    } catch (e) {
      toast("No se pudo borrar: " + (e.message || e));
    }
  },
  theme: () => {
    const root = document.documentElement;
    const dark = root.dataset.theme === "dark" || (!root.dataset.theme && matchMedia("(prefers-color-scheme: dark)").matches);
    root.dataset.theme = dark ? "light" : "dark";
    try { localStorage.setItem("reparto:theme", root.dataset.theme); } catch (e) {}
    render();
  },
  logout: async () => {
    await db.signOut();
    renderLogin();
  },
  sample: () => {
    db.loadSample();
    go("#/");
    if (typeof Mili !== "undefined") Mili.say("Estos son <b>datos de ejemplo</b> para que veas cómo queda. Se borran desde <b>Más</b> 😉", "risa", 7000);
  },
  vaciar: () => {
    if (!confirm("¿Borrar todo lo cargado en este navegador?")) return;
    db.clearDemo();
    toast("Listo, quedó vacío");
    go("#/");
  },
};

document.addEventListener("click", (e) => {
  const act = e.target.closest("[data-act]");
  if (act && actions[act.dataset.act]) {
    e.preventDefault();
    e.stopPropagation();
    return actions[act.dataset.act](act.dataset);
  }
});

/* ───────────────────────── Router ───────────────────────── */

function render() {
  if (REMOTE && !db.user) return renderLogin();
  const { path, parts } = parseHash();
  const [a, b] = parts;
  let view;
  if (!a) view = viewInicio();
  else if (a === "movimientos") view = viewMovimientos();
  else if (a === "numeros") view = viewNumeros();
  else if (a === "mas") view = viewMas();
  else if (a === "dia") view = viewDia(b);
  else if (a === "nafta") view = viewNafta(b || "nuevo");
  else if (a === "pago") view = viewPago(b || "nuevo");
  else if (a === "arreglo") view = viewArreglo(b || "nuevo");
  else if (a === "clave") view = viewClave();
  else view = notFound();
  const desde = state.lastPath;
  $app.innerHTML = view.html;
  if (view.mount) view.mount();
  // La barra de abajo se esconde en los formularios (así el teclado no la tapa)
  $tabbar.hidden = ["dia", "nafta", "pago", "arreglo", "clave"].includes(a);
  document.querySelectorAll("[data-tab]").forEach((t) => t.classList.toggle("on", t.dataset.tab === (a || "")));
  $side.hidden = false;
  $sideFoot.textContent = REMOTE ? "Conectado · se guarda en la nube" : "Modo demo · datos en este navegador";
  document.querySelector(".sheet-fondo")?.remove();
  if (desde !== path) {
    scrollTo(0, 0);
    if (typeof Mili !== "undefined") Mili.onRoute(parts);
  }
  // Recordamos de dónde vino para que "Volver" lleve ahí (salvo que venga de otro formulario)
  if (!/^\/(dia|nafta|pago|arreglo|clave)/.test(path)) state.volverA = path;
  state.lastPath = path;
}

addEventListener("hashchange", render);

(async () => {
  try {
    await db.session();
    if (db.user) await db.load();
  } catch (e) {
    console.error(e);
    toast("No se pudo conectar con la base de datos");
  }
  render();
})();

// Trae lo que cargó la otra persona: al volver a la app y cada 30 s mientras está a la vista.
let trayendo = false;
async function traerNovedades() {
  if (!REMOTE || !db.user || trayendo || document.hidden) return;
  trayendo = true;
  try {
    const antes = JSON.stringify([db.data, db.ajustes]);
    await db.load();
    if (JSON.stringify([db.data, db.ajustes]) === antes || document.getElementById("form")) return;
    render();
    toast("🔄 Llegaron datos nuevos");
  } catch (e) {
    console.error(e);
  } finally {
    trayendo = false;
  }
}
setInterval(traerNovedades, 30000);

document.addEventListener("visibilitychange", () => !document.hidden && traerNovedades());
