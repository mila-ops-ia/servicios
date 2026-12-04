// Ingreso de administradora: un botón manda el código al mail registrado (el mail está solo en el servidor).
// Es el mismo archivo en BnzStore, milastorepy, Reparto y Casa (original: tienda/acceso/acceso.js).
window.Acceso = (() => {
  const CLAVE = "acceso_pedidos", MIN = 60000;

  // Los pedidos de los últimos 10 minutos quedan guardados, por si la página se recarga al ir a mirar el mail.
  // Sin el código no sirven para entrar.
  const pedidos = () => {
    try { return (JSON.parse(localStorage.getItem(CLAVE)) || []).filter(p => p.desde > Date.now() - 10 * MIN); }
    catch (e) { return []; }
  };
  const guardar = l => localStorage.setItem(CLAVE, JSON.stringify(l.slice(0, 3)));

  async function llamar(sb, body) {
    const { data, error } = await sb.functions.invoke("acceso", { body });
    if (!error) return data;
    const r = error.context, st = r && r.status;
    if (st === 401) return null; // código incorrecto o vencido
    if (st === 429) error.espera = ((await r.json().catch(() => ({}))).espera) || 60;
    throw error;
  }

  const CSS = `.acc{display:grid;gap:12px;text-align:left}.acc label{font-weight:700;font-size:15px}
    .acc input{display:block;box-sizing:border-box;width:100%;margin-top:6px;min-height:50px;padding:10px 14px;font:inherit;font-size:17px;border:1.5px solid #bbb;border-radius:12px;background:#fff;color:#111}
    .acc input.acc-cod{font-size:28px;font-weight:800;letter-spacing:5px;text-align:center}
    .acc p{margin:0;font-size:14px;line-height:1.45}.acc .acc-msg{min-height:20px;font-weight:700}
    .acc .acc-link{min-height:44px;border:0;background:none;color:inherit;font:inherit;font-size:14px;text-decoration:underline;cursor:pointer;width:auto;justify-self:center}
    .acc .acc-link:disabled{opacity:.6;text-decoration:none;cursor:default}`;

  function montar(el, { sb, alEntrar, boton = "btn", auto = false }) {
    if (!document.getElementById("acc-css")) {
      const s = document.createElement("style");
      s.id = "acc-css"; s.textContent = CSS;
      document.head.appendChild(s);
    }
    const q = x => el.querySelector(x);
    const decir = t => { const m = q(".acc-msg"); if (m) m.textContent = t; };

    const cuanto = s => s <= 90 ? `${s} segundos` : s <= 5400 ? `${Math.ceil(s / 60)} minutos` : `${Math.ceil(s / 3600)} horas`;

    // Pide el código con un toque. b es el botón que se tocó
    async function enviar(b) {
      const texto = b.textContent;
      b.disabled = true; b.textContent = "Enviando…"; decir("");
      try {
        const r = await llamar(sb, { accion: "pedir" });
        guardar([{ id: r.id, desde: Date.now() }, ...pedidos()]);
        pasoCodigo();
      } catch (err) {
        console.error(err);
        b.disabled = false; b.textContent = texto;
        decir(err.espera ? `Ya se pidieron varios códigos. Probá de nuevo en ${cuanto(err.espera)}.`
          : "No pudimos enviar el código. Revisá tu conexión y probá de nuevo.");
      }
    }

    function pasoInicio(aviso = "") {
      el.innerHTML = `<div class="acc">
        <button class="${boton}" type="button">Enviarme el código</button>
        <p class="acc-msg" role="status"></p></div>`;
      decir(aviso);
      const b = q("button");
      b.onclick = () => enviar(b);
      return b;
    }

    function pasoCodigo() {
      el.innerHTML = `<form class="acc">
        <p>Te mandamos un código de 8 números a tu mail registrado. Vence en 10 minutos. Revisá también Spam.</p>
        <label>Código<input class="acc-cod" type="text" inputmode="numeric" autocomplete="one-time-code" maxlength="8" pattern="[0-9]{8}" required></label>
        <button class="${boton}" type="submit">Entrar</button>
        <p class="acc-msg" role="status"></p>
        <button class="acc-link" type="button"></button></form>`;
      const inp = q("input"), b = q("button[type=submit]"), otro = q(".acc-link");
      inp.focus();
      const reloj = () => {
        if (!otro.isConnected) return;
        const u = pedidos()[0], falta = u ? Math.ceil((u.desde + 65000 - Date.now()) / 1000) : 0;
        otro.disabled = falta > 0;
        otro.textContent = falta > 0 ? `Pedir otro código en ${falta} s` : "Pedir otro código";
        if (falta > 0) setTimeout(reloj, 1000);
      };
      reloj();
      otro.onclick = () => enviar(otro);
      let ocupado = false;
      const entrar = async () => {
        const codigo = inp.value.replace(/\D/g, "");
        if (ocupado || codigo.length !== 8) return;
        ocupado = true; b.disabled = true; b.textContent = "Entrando…"; decir("");
        try {
          const l = pedidos();
          if (!l.length) return pasoInicio("El código venció. Pedí otro.");
          let r = null;
          for (const p of l) { r = await llamar(sb, { accion: "entrar", id: p.id, codigo }); if (r) break; }
          if (!r) {
            inp.value = ""; inp.focus();
            decir("Código incorrecto o vencido. Después de 5 errores, pedí otro.");
            return;
          }
          const { error } = await sb.auth.verifyOtp({ token_hash: r.token, type: "email" });
          if (error) throw error;
          localStorage.removeItem(CLAVE);
          await alEntrar();
        } catch (err) {
          console.error(err);
          decir("No pudimos entrar. Pedí otro código y probá de nuevo.");
        } finally {
          ocupado = false;
          if (b.isConnected) { b.disabled = false; b.textContent = "Entrar"; }
        }
      };
      inp.oninput = () => { inp.value = inp.value.replace(/\D/g, "").slice(0, 8); if (inp.value.length === 8) entrar(); };
      q("form").onsubmit = e => { e.preventDefault(); entrar(); };
    }

    if (pedidos().length) pasoCodigo();
    else { const b = pasoInicio(); if (auto) enviar(b); }
  }

  return { montar };
})();
