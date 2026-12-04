// País y moneda de mila·ops. Referencia: dólar (data-usd).
// Paraguay muestra los precios de lanzamiento aprobados en guaraníes (data-gs).
// Las otras monedas salen del dólar con la cotización del día (open.er-api.com, gratis y sin clave);
// si no carga, se muestra en dólares. Sin costo y sin datos personales: el país queda solo en este navegador.
(() => {
  const CLAVE = "milaops_pais";
  const PAISES = [
    { id: "PY", nombre: "Paraguay", bandera: "🇵🇾", moneda: "PYG", signo: "Gs" },
    { id: "AR", nombre: "Argentina", bandera: "🇦🇷", moneda: "ARS", signo: "$" },
    { id: "UY", nombre: "Uruguay", bandera: "🇺🇾", moneda: "UYU", signo: "$U" },
    { id: "BO", nombre: "Bolivia", bandera: "🇧🇴", moneda: "BOB", signo: "Bs" },
    { id: "CL", nombre: "Chile", bandera: "🇨🇱", moneda: "CLP", signo: "$" },
    { id: "PE", nombre: "Perú", bandera: "🇵🇪", moneda: "PEN", signo: "S/" },
    { id: "CO", nombre: "Colombia", bandera: "🇨🇴", moneda: "COP", signo: "$" },
    { id: "MX", nombre: "México", bandera: "🇲🇽", moneda: "MXN", signo: "$" },
    { id: "XX", nombre: "Otro país", bandera: "🌎", moneda: "USD", signo: "USD" }
  ];
  const miles = n => Math.round(n).toLocaleString("es-AR");
  // Redondeo lindo: dos cifras significativas (112.400 → 110.000)
  const lindo = n => { if (n < 100) return Math.round(n); const p = Math.pow(10, Math.floor(Math.log10(n)) - 1); return Math.round(n / p) * p; };

  let cotizaciones = null;
  const pedirCotizaciones = () => cotizaciones || (cotizaciones = fetch("https://open.er-api.com/v6/latest/USD")
    .then(r => r.json()).then(d => d && d.rates ? d.rates : null).catch(() => null));

  const pais = () => PAISES.find(p => p.id === localStorage.getItem(CLAVE)) || null;

  async function pintar() {
    const p = pais() || PAISES[0];
    document.querySelectorAll("[data-pais-boton]").forEach(b => { b.textContent = p.bandera; });
    const els = document.querySelectorAll("[data-usd]");
    let tasa = null;
    if (p.id !== "PY" && p.moneda !== "USD") { const r = await pedirCotizaciones(); tasa = r && r[p.moneda]; }
    els.forEach(el => {
      const usd = +el.dataset.usd, suf = el.dataset.suf || "";
      let txt;
      if (p.id === "PY" && el.dataset.gs) txt = `Gs ${miles(+el.dataset.gs)}`;
      else if (tasa) txt = `${p.signo} ${miles(lindo(usd * tasa))}`;
      else txt = `USD ${miles(usd)}`;
      el.textContent = (el.dataset.pre || "") + txt + suf;
    });
    document.querySelectorAll("[data-moneda-nota]").forEach(n => {
      n.textContent = p.id === "PY" ? "" : tasa ? `Aprox., según el dólar de hoy. La referencia es en dólares.` : p.moneda === "USD" ? "" : "Te muestro los precios en dólares.";
      n.hidden = !n.textContent;
    });
  }

  function elegir() {
    if (document.querySelector(".pais-velo")) return;
    const css = document.getElementById("pais-css") || Object.assign(document.createElement("style"), { id: "pais-css", textContent: `
      .pais-velo{position:fixed;inset:0;z-index:50;background:rgba(17,17,17,.45);display:grid;place-items:center;padding:20px}
      .pais-caja{background:#fff;color:#111;border-radius:24px;padding:24px 20px;width:min(100%,380px);font-family:Inter,system-ui,sans-serif}
      .pais-caja h3{font-family:"Bricolage Grotesque",Inter,sans-serif;font-weight:800;font-size:1.6rem;letter-spacing:-.03em;line-height:1.05;margin:0 0 6px;letter-spacing:-.01em}
      .pais-caja p{margin:0 0 16px;color:#5f5f5a;font-size:.95rem}
      .pais-lista{display:grid;grid-template-columns:1fr 1fr;gap:8px}
      .pais-lista button{display:flex;align-items:center;gap:8px;border:1.5px solid #e4e4df;background:#fff;border-radius:14px;padding:11px 12px;font:600 .95rem Inter,system-ui,sans-serif;color:#111;cursor:pointer;text-align:left}
      .pais-lista button:hover,.pais-lista button:focus-visible{border-color:#6b63d0;background:#ecebf8;outline:0}` });
    document.head.appendChild(css);
    const v = document.createElement("div");
    v.className = "pais-velo";
    v.innerHTML = `<div class="pais-caja" role="dialog" aria-modal="true" aria-labelledby="pais-t">
      <h3 id="pais-t">¿Desde dónde me visitás?</h3><p>Así te muestro los precios en tu moneda.</p>
      <div class="pais-lista">${PAISES.map(p => `<button type="button" data-id="${p.id}"><span>${p.bandera}</span>${p.nombre}</button>`).join("")}</div></div>`;
    v.addEventListener("click", e => {
      const b = e.target.closest("button[data-id]");
      if (b) { localStorage.setItem(CLAVE, b.dataset.id); v.remove(); pintar(); }
      else if (e.target === v && pais()) v.remove();
    });
    v.addEventListener("keydown", e => e.stopPropagation());
    document.body.appendChild(v);
    v.querySelector("button").focus();
  }

  window.Moneda = { elegir, pintar };
  document.addEventListener("click", e => { if (e.target.closest("[data-pais-boton]")) { e.stopPropagation(); elegir(); } }, true);
  pintar();
  if (!pais()) elegir();
})();
