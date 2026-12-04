// Cartel DEMO y nada de pedidos reales: los WhatsApp se reemplazan por un aviso.
(() => {
  const css = document.createElement("style");
  css.textContent = `
  .demo-cinta{position:fixed;left:50%;bottom:calc(10px + env(safe-area-inset-bottom));transform:translateX(-50%);z-index:9999;background:#2b2470;color:#fff;font:700 12px/1 system-ui,sans-serif;letter-spacing:.04em;padding:8px 14px;border-radius:99px;white-space:nowrap;box-shadow:0 6px 18px rgba(0,0,0,.25);pointer-events:none}
  .barra-pedido:not([hidden])~.demo-cinta{bottom:calc(78px + env(safe-area-inset-bottom))}
  .demo-aviso{position:fixed;inset:0;z-index:10000;background:rgba(20,16,50,.55);display:grid;place-items:center;padding:24px}
  .demo-aviso div{background:#fff;color:#1d1a3a;border-radius:20px;padding:22px;max-width:320px;text-align:center;font:15px/1.45 system-ui,sans-serif}
  .demo-aviso b{display:block;font-size:17px;margin-bottom:6px}
  .demo-aviso button{margin-top:14px;border:0;border-radius:99px;background:#2b2470;color:#fff;font:700 14px system-ui;padding:10px 22px}`;
  document.head.appendChild(css);
  const cinta = document.createElement("div");
  cinta.className = "demo-cinta";
  cinta.textContent = "DEMO · datos de ejemplo";
  document.body.appendChild(cinta);
  function avisar() {
    const a = document.createElement("div");
    a.className = "demo-aviso";
    a.innerHTML = `<div><b>Es una demo 💜</b>En la tienda real, acá el pedido le llega al negocio por WhatsApp, con todo el detalle armado.<br><button type="button">Seguir mirando</button></div>`;
    a.onclick = e => { if (e.target === a || e.target.tagName === "BUTTON") a.remove(); };
    document.body.appendChild(a);
  }
  document.addEventListener("click", e => {
    const a = e.target.closest && e.target.closest('a[href*="wa.me"],a[href^="tel:"],a[href^="mailto:"]');
    if (!a) return;
    e.preventDefault(); e.stopPropagation(); avisar();
  }, true);
  const abrir = window.open;
  window.open = (u, ...r) => (String(u).includes("wa.me") ? (avisar(), null) : abrir.call(window, u, ...r));
})();
