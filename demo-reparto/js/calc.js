// Cálculos de Reparto: fechas, plata y períodos (semana, quincena, mes).
// Las fechas se manejan como texto "AAAA-MM-DD" en horario local para no correrse por zona horaria.

const pad = (n) => String(n).padStart(2, "0");
const iso = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const parseDate = (s) => {
  const [y, m, d] = s.split("-").map(Number);
  return new Date(y, m - 1, d);
};
const today = () => iso(new Date());
const addDays = (s, n) => {
  const d = parseDate(s);
  d.setDate(d.getDate() + n);
  return iso(d);
};
const addMonths = (s, n) => {
  const d = parseDate(s);
  d.setDate(1);
  d.setMonth(d.getMonth() + n);
  return iso(d);
};
const monthOf = (s) => s.slice(0, 7);
const monthEnd = (key) => iso(new Date(+key.slice(0, 4), +key.slice(5, 7), 0));
const monthName = (key, opts = { month: "long", year: "numeric" }) => parseDate(key + "-01").toLocaleDateString("es-AR", opts);
const cap1 = (s) => s.charAt(0).toUpperCase() + s.slice(1);
const fmtCorta = (s) => parseDate(s).toLocaleDateString("es-AR", { day: "numeric", month: "short" }).replace(".", "");

const sum = (arr, f) => arr.reduce((t, x) => t + (Number(typeof f === "function" ? f(x) : x[f]) || 0), 0);
const money = (n) => "$ " + Math.round(n || 0).toLocaleString("es-AR");
const num = (n) => Number(n || 0).toLocaleString("es-AR");
const pct = (x) => (x == null || !isFinite(x) ? "—" : Math.round(x * 100) + " %");

// ── Quincenas: del 1 al 15 y del 16 a fin de mes (así le pagan al repartidor) ──
const quincenaDe = (s) => monthOf(s) + (+s.slice(8, 10) <= 15 ? "-1" : "-2");
const quincenaRango = (q) => {
  const key = q.slice(0, 7);
  return q.endsWith("-1") ? { desde: key + "-01", hasta: key + "-15" } : { desde: key + "-16", hasta: monthEnd(key) };
};
const quincenaLabel = (q) => `${q.endsWith("-1") ? "1ª" : "2ª"} quincena de ${monthName(q.slice(0, 7), { month: "long" })}`;
const quincenaMover = (q, n) => {
  let f = quincenaRango(q).desde;
  for (let i = 0; i < Math.abs(n); i++) f = n > 0 ? addDays(quincenaRango(quincenaDe(f)).hasta, 1) : quincenaRango(quincenaDe(addDays(f, -1))).desde;
  return quincenaDe(f);
};

// ── Períodos del tablero ──
const lunes = (s) => addDays(s, -((parseDate(s).getDay() + 6) % 7));
function periodo(tipo, fecha = today()) {
  if (tipo === "todo") return { tipo, desde: primeraFecha(db.data), hasta: today(), label: "Todo el historial", corto: "Todo" };
  if (tipo === "semana") {
    const desde = lunes(fecha);
    return { tipo, desde, hasta: addDays(desde, 6), label: `${fmtCorta(desde)} al ${fmtCorta(addDays(desde, 6))}`, corto: fmtCorta(desde) };
  }
  if (tipo === "quincena") {
    const q = quincenaDe(fecha);
    return { tipo, q, ...quincenaRango(q), label: cap1(quincenaLabel(q)), corto: `${q.endsWith("-1") ? "1ª" : "2ª"} ${monthName(q.slice(0, 7), { month: "short" })}` };
  }
  const m = monthOf(fecha);
  return { tipo: "mes", desde: m + "-01", hasta: monthEnd(m), label: cap1(monthName(m)), corto: cap1(monthName(m, { month: "short" })) };
}
function moverPeriodo(p, n) {
  if (p.tipo === "todo") return p;
  if (p.tipo === "semana") return periodo("semana", addDays(p.desde, 7 * n));
  if (p.tipo === "quincena") return periodo("quincena", quincenaRango(quincenaMover(p.q, n)).desde);
  return periodo("mes", addMonths(p.desde, n));
}

// ── Resumen de un período ──
const enRango = (arr, desde, hasta) => arr.filter((x) => x.fecha >= desde && x.fecha <= hasta);
const totalRepuestos = (x) => sum(Array.isArray(x.repuestos) ? x.repuestos : [], "monto");
const totalAuto = (x) => (Number(x.mano_obra) || 0) + totalRepuestos(x);

function resumen(data, desde, hasta) {
  const dias = enRango(data.actividad, desde, hasta);
  const conHoras = dias.filter((x) => Number(x.horas) > 0);
  const nafta = sum(enRango(data.nafta, desde, hasta), "monto");
  const auto = sum(enRango(data.auto, desde, hasta), totalAuto);
  return {
    dias: dias.length,
    entregas: sum(dias, "entregas"),
    colectas: sum(dias, "colectas"),
    paquetes: sum(dias, "entregas") + sum(dias, "colectas"),
    horas: sum(conHoras, "horas"),
    diasConHoras: conHoras.length,
    nafta,
    auto,
    gastos: nafta + auto,
    cobrado: sum(enRango(data.pagos, desde, hasta), "monto"),
  };
}

// Lo cobrado por una quincena (el sueldo llega días después, por eso cada pago dice a qué quincena corresponde)
function cuentaQuincena(data, q) {
  const ps = data.pagos.filter((x) => (x.quincena || quincenaDe(x.fecha)) === q);
  const adelantos = sum(ps.filter((x) => x.tipo === "adelanto"), "monto");
  const sueldo = sum(ps.filter((x) => x.tipo === "sueldo"), "monto");
  return { q, pagos: ps, adelantos, sueldo, total: adelantos + sueldo };
}

// ── "Todo": desde lo primero que se cargó hasta hoy ──
const primeraFecha = (data) =>
  [...data.actividad, ...data.nafta, ...data.pagos, ...data.auto].reduce((m, x) => (x.fecha < m ? x.fecha : m), today());

// Lo cobrado POR el trabajo de un período: cada pago cuenta en la quincena a la que corresponde
// (el sueldo de la 2ª de octubre llega en noviembre, pero es plata de octubre).
function cobradoPorTrabajo(data, desde, hasta) {
  const ps = data.pagos.filter((x) => {
    const q = quincenaRango(x.quincena || quincenaDe(x.fecha));
    return q.hasta >= desde && q.desde <= hasta;
  });
  // Quincenas del período ya terminadas que todavía no tienen sueldo (o la que está corriendo)
  const sinSueldo = [];
  for (let q = quincenaDe(desde); quincenaRango(q).desde <= hasta; q = quincenaMover(q, 1)) {
    if (!ps.some((x) => x.tipo === "sueldo" && x.quincena === q)) sinSueldo.push(q);
  }
  return { total: sum(ps, "monto"), sueldos: sum(ps.filter((x) => x.tipo === "sueldo"), "monto"), adelantos: sum(ps.filter((x) => x.tipo === "adelanto"), "monto"), sinSueldo };
}

// ── Ganancia (como en las apps de conductores: lo ganado, lo gastado y lo que queda por hora) ──
// Al repartidor le pagan por quincena. Para ver lo ganado en cualquier período, la plata de cada quincena
// se reparte por paquete. Si la quincena todavía no se cobró, se estima con lo que pagaron por paquete antes.

const paqDe = (data, desde, hasta) => sum(enRango(data.actividad, desde, hasta), (x) => (x.entregas || 0) + (x.colectas || 0));

// $ por paquete de las últimas quincenas ya cobradas (hasta 4)
function tarifaPorPaquete(data) {
  const qs = [...new Set(data.pagos.filter((x) => x.tipo === "sueldo").map((x) => x.quincena))].sort().slice(-4);
  let plata = 0, paq = 0;
  for (const q of qs) {
    const { desde, hasta } = quincenaRango(q);
    const n = paqDe(data, desde, hasta);
    if (!n) continue;
    plata += sum(data.pagos.filter((x) => x.quincena === q), "monto");
    paq += n;
  }
  return paq ? plata / paq : null;
}

function ganancia(data, desde, hasta, tarifa = tarifaPorPaquete(data)) {
  let real = 0, est = 0, sinTarifa = false;
  for (let q = quincenaDe(desde); quincenaRango(q).desde <= hasta; q = quincenaMover(q, 1)) {
    const R = quincenaRango(q);
    const d1 = R.desde > desde ? R.desde : desde, h1 = R.hasta < hasta ? R.hasta : hasta;
    const paqParte = paqDe(data, d1, h1);
    const pagosQ = data.pagos.filter((x) => (x.quincena || quincenaDe(x.fecha)) === q);
    const cobrada = pagosQ.some((x) => x.tipo === "sueldo");
    if (cobrada) {
      const paqQ = paqDe(data, R.desde, R.hasta);
      const total = sum(pagosQ, "monto");
      real += paqQ ? total * (paqParte / paqQ) : d1 === R.desde && h1 === R.hasta ? total : 0;
    } else if (paqParte) {
      if (tarifa) est += paqParte * tarifa;
      else sinTarifa = true;
    }
  }
  return { monto: real + est, real, est, estimado: est > 0, sinTarifa };
}

// Los números de un período, listos para mostrar
function numeros(data, desde, hasta) {
  const r = resumen(data, desde, hasta);
  const g = ganancia(data, desde, hasta);
  const neto = g.monto - r.gastos;
  // Por hora: solo con los días que tienen horas cargadas
  const rh = r.diasConHoras ? enRango(data.actividad, desde, hasta).filter((x) => Number(x.horas) > 0) : [];
  let porHora = null;
  if (rh.length) {
    const paqH = sum(rh, (x) => (x.entregas || 0) + (x.colectas || 0));
    const parte = r.paquetes ? paqH / r.paquetes : 0;
    porHora = (neto * parte) / r.horas;
  }
  return { ...r, g, ganado: g.monto, neto, porHora, porPaquete: r.paquetes ? neto / r.paquetes : null, pctGastos: g.monto ? r.gastos / g.monto : null };
}

// La quincena que está corriendo: lo que lleva ganado (estimado), los adelantos y lo que faltaría cobrar
function quincenaEnCurso(data) {
  const q = quincenaDe(today());
  const R = quincenaRango(q);
  const c = cuentaQuincena(data, q);
  const paq = paqDe(data, R.desde, R.hasta);
  const tarifa = tarifaPorPaquete(data);
  const est = tarifa ? paq * tarifa : null;
  const diasTot = +R.hasta.slice(8) - +R.desde.slice(8) + 1;
  const diasPas = +today().slice(8) - +R.desde.slice(8) + 1;
  return { q, R, paq, tarifa, est, adelantos: c.adelantos, sueldo: c.sueldo, falta: est != null ? est - c.total : null, avance: diasPas / diasTot, quedan: diasTot - diasPas };
}
