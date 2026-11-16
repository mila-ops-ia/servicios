// Mili, la guía de Reparto: explica cada pantalla, festeja lo que se carga, avisa lo que falta y propone el paso siguiente.
// Es el mismo avatar de Cartera y de "De Cero a Estratégico". Expresiones: feliz, risa, sorpresa, pensando (img/avatar/*.png).

const Mili = (() => {
  const MOODS = ["feliz", "risa", "sorpresa", "pensando"];
  const PREF_KEY = "reparto:mili"; // "on" | "quiet"
  const POS_KEY = "reparto:mili-pos2"; // { side, bottom }
  const SEEN_KEY = "reparto:mili-seen";
  const TOUR_KEY = "reparto:mili-tour";
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;

  const store = {
    get(k, fallback) { try { const v = localStorage.getItem(k); return v === null ? fallback : JSON.parse(v); } catch (e) { return fallback; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} },
  };
  let pref = store.get(PREF_KEY, "on");
  // En el celu arranca arriba de la barra de abajo; en la compu, abajo a la derecha
  let pos = store.get(POS_KEY, { side: "right", bottom: innerWidth >= 1024 ? 24 : 92 });
  let seen = {};
  try { seen = JSON.parse(sessionStorage.getItem(SEEN_KEY) || "{}"); } catch (e) {}

  const root = document.createElement("div");
  root.className = "mili-widget entering";
  root.innerHTML = `
    <div class="mili-bubble" role="status" aria-live="polite"><p></p><div class="mili-actions"></div><button class="mili-x" aria-label="Cerrar mensaje">×</button></div>
    <div class="mili-menu" hidden></div>
    <button class="mili-face" aria-label="Hablar con Mili" aria-expanded="false">
      <span class="mili-tilt">${MOODS.map((m) => `<img src="img/avatar/${m}.png" alt="" data-mood="${m}" draggable="false" />`).join("")}</span>
    </button>`;
  root.hidden = true; // aparece recién cuando hay una pantalla de la app (no en el ingreso)
  document.body.appendChild(root);

  const $bubble = root.querySelector(".mili-bubble");
  const $text = $bubble.querySelector("p");
  const $actions = $bubble.querySelector(".mili-actions");
  const $menu = root.querySelector(".mili-menu");
  const $face = root.querySelector(".mili-face");
  const $tilt = root.querySelector(".mili-tilt");
  let current = "feliz";
  let hideTimer, moodTimer, typeTimer, flapTimer, homeTimer;
  let away = false; // está "de viaje" sobre algún elemento
  let flewAt = 0;
  let tour = null;
  let busyUntil = 0; // después de festejar algo, no la pisamos con el consejo de la pantalla nueva

  // El nombre sale de la tabla miembros (en el modo demo, de Ajustes no: saluda sin nombre)
  const nombre = () => (db.user && db.miembros && db.miembros[(db.user.email || "").toLowerCase()]) || "";

  // ── Posición base (arrastrable) ──
  function applyPos() {
    root.style.bottom = pos.bottom + "px";
    root.style.left = pos.side === "left" ? "18px" : "auto";
    root.style.right = pos.side === "right" ? "18px" : "auto";
    root.classList.toggle("on-left", pos.side === "left");
  }
  applyPos();

  // ── Expresiones ──
  function mood(m) {
    current = m;
    root.querySelectorAll(".mili-face img").forEach((img) => img.classList.toggle("on", img.dataset.mood === m));
  }

  function anim(name) {
    if (reduced) return;
    $face.classList.remove("hop", "shake", "spin", "wave");
    void $face.offsetWidth; // reinicia la animación
    $face.classList.add(name);
  }

  // Mueve la "boca" mientras escribe: alterna la expresión con otra parecida
  function startTalking(m) {
    stopTalking();
    if (reduced) return;
    const alt = m === "risa" ? "feliz" : m === "sorpresa" ? "feliz" : "risa";
    let open = false;
    root.classList.add("talking");
    flapTimer = setInterval(() => {
      open = !open;
      root.querySelectorAll(".mili-face img").forEach((img) => img.classList.toggle("on", img.dataset.mood === (open ? alt : m)));
    }, 150);
  }

  function stopTalking() {
    clearInterval(flapTimer);
    root.classList.remove("talking");
    mood(current);
  }

  // ── Globo de diálogo ──
  function say(text, m = "feliz", ms = 5500, actions = []) {
    mood(m);
    anim(m === "sorpresa" ? "shake" : "hop");
    clearTimeout(moodTimer);
    moodTimer = setTimeout(() => !tour && mood("feliz"), ms + 600);
    if (pref === "quiet" && !actions.length) return;
    closeMenu();
    clearTimeout(hideTimer);
    clearTimeout(typeTimer);
    $actions.innerHTML = actions.map((a, i) => `<button data-act="${i}" class="${i ? "ghost" : ""}">${a.label}</button>`).join("");
    $actions.onclick = (e) => {
      const b = e.target.closest("[data-act]");
      if (b) actions[Number(b.dataset.act)].run();
    };
    $bubble.classList.add("show");
    placeBubble();

    // Escribe letra por letra
    const plain = text.replace(/<[^>]+>/g, "");
    const chars = Array.from(plain); // por letra real, así los emojis no se cortan a la mitad
    if (reduced) {
      $text.innerHTML = text;
    } else {
      let i = 0;
      startTalking(m);
      const step = () => {
        i += 2;
        $text.textContent = chars.slice(0, i).join("");
        if (i < chars.length) typeTimer = setTimeout(step, 22);
        else { $text.innerHTML = text; stopTalking(); }
      };
      step();
    }
    if (ms) hideTimer = setTimeout(hideBubble, ms + plain.length * 11);
  }

  function hideBubble() {
    $bubble.classList.remove("show");
    clearTimeout(typeTimer);
    stopTalking();
  }

  // Acomoda el globo según dónde esté la cara: abajo si está arriba, a la derecha si no entra a la izquierda
  function placeBubble() {
    const r = $face.getBoundingClientRect();
    const w = Math.min(310, innerWidth - 36);
    root.classList.toggle("bubble-below", r.top < 240);
    root.classList.toggle("bubble-start", pos.side === "left" || r.right - w < 8);
  }

  // Un consejo por pantalla y por sesión, para no repetir
  function once(key) {
    if (seen[key]) return false;
    seen[key] = 1;
    try { sessionStorage.setItem(SEEN_KEY, JSON.stringify(seen)); } catch (e) {}
    return true;
  }

  // ── Viajar hasta un elemento de la página ──
  function flyTo(el, { offsetY = 0 } = {}) {
    if (!el || reduced) return;
    const r = el.getBoundingClientRect();
    const f = $face.getBoundingClientRect();
    const baseX = f.left + f.width / 2 - currentShift.x;
    const baseY = f.top + f.height / 2 - currentShift.y;
    const x = Math.min(Math.max(r.right - 30, 60), innerWidth - 60);
    const y = Math.min(Math.max(r.top + 30 + offsetY, 110), innerHeight - 60);
    shift(x - baseX, y - baseY);
    away = true;
    flewAt = Date.now();
    setTimeout(placeBubble, 650);
  }

  const currentShift = { x: 0, y: 0 };
  function shift(x, y) {
    currentShift.x = x;
    currentShift.y = y;
    root.style.transform = x || y ? `translate(${x}px, ${y}px)` : "";
  }

  function goHome() {
    away = false;
    shift(0, 0);
    setTimeout(placeBubble, 650);
  }

  function homeLater(ms) {
    clearTimeout(homeTimer);
    homeTimer = setTimeout(() => !tour && goHome(), ms);
  }

  // Si la persona se desplaza, vuelve a su lugar (salvo cuando el desplazamiento lo hizo Mili)
  let autoScrolling = false;
  addEventListener("scroll", () => {
    if (away && !tour && !autoScrolling && Date.now() - flewAt > 800) { hideBubble(); goHome(); }
  }, { passive: true });

  // Lleva la página hasta un elemento (sin scroll suave: el movimiento lo pone el vuelo de Mili)
  function scrollToEl(el, done) {
    autoScrolling = true;
    el.scrollIntoView({ behavior: "instant", block: "center" });
    requestAnimationFrame(() => requestAnimationFrame(() => {
      setTimeout(() => (autoScrolling = false), 200);
      done();
    }));
  }

  // Viaja a un elemento, dice algo y vuelve sola
  function point(el, text, m = "feliz", ms = 6000, actions = []) {
    if (el) {
      flyTo(el);
      setTimeout(() => say(text, m, ms, actions), reduced ? 0 : 550);
      if (ms) homeLater(ms + 2500);
    } else {
      say(text, m, ms, actions);
    }
  }

  // ── Confeti ──
  function confetti() {
    if (reduced) return;
    const f = $face.getBoundingClientRect();
    const colors = ["#2a78d6", "#1baf7a", "#eda100", "#e87ba4", "#6250d6", "#eb6834"];
    for (let i = 0; i < 26; i++) {
      const p = document.createElement("i");
      p.className = "mili-confetti";
      const a = Math.random() * Math.PI * 2;
      const d = 60 + Math.random() * 90;
      p.style.cssText = `left:${f.left + f.width / 2}px;top:${f.top + f.height / 2}px;background:${colors[i % colors.length]};--dx:${Math.cos(a) * d}px;--dy:${Math.sin(a) * d - 60}px;--r:${Math.random() * 720 - 360}deg`;
      document.body.appendChild(p);
      setTimeout(() => p.remove(), 1100);
    }
  }

  // ── Mira hacia el puntero ──
  let tiltFrame = null;
  if (!reduced && matchMedia("(pointer: fine)").matches) {
    addEventListener("pointermove", (e) => {
      if (tiltFrame) return;
      tiltFrame = requestAnimationFrame(() => {
        tiltFrame = null;
        const f = $face.getBoundingClientRect();
        const dx = e.clientX - (f.left + f.width / 2);
        const dy = e.clientY - (f.top + f.height / 2);
        const ry = Math.max(-16, Math.min(16, dx / 30));
        const rx = Math.max(-12, Math.min(12, -dy / 30));
        $tilt.style.transform = `rotateY(${ry}deg) rotateX(${rx}deg)`;
      });
    });
  }

  // ── Arrastrar y cosquillas ──
  let drag = null;
  let pokes = [];
  $face.addEventListener("pointerdown", (e) => {
    drag = { x: e.clientX, y: e.clientY, moved: false };
    $face.setPointerCapture(e.pointerId);
  });
  $face.addEventListener("pointermove", (e) => {
    if (!drag) return;
    const dx = e.clientX - drag.x;
    const dy = e.clientY - drag.y;
    if (!drag.moved && Math.hypot(dx, dy) < 8) return;
    drag.moved = true;
    root.classList.add("dragging");
    hideBubble();
    closeMenu();
    shift(currentShift.x + dx, currentShift.y + dy);
    drag.x = e.clientX;
    drag.y = e.clientY;
  });
  $face.addEventListener("pointerup", () => {
    if (!drag) return;
    const wasDrag = drag.moved;
    drag = null;
    root.classList.remove("dragging");
    if (!wasDrag) return onFaceClick();
    // Se pega al costado más cercano
    const r = $face.getBoundingClientRect();
    pos = {
      side: r.left + r.width / 2 < innerWidth / 2 ? "left" : "right",
      bottom: Math.round(Math.min(Math.max(innerHeight - r.bottom, innerWidth >= 1024 ? 12 : 84), innerHeight - 200)),
    };
    store.set(POS_KEY, pos);
    root.classList.add("snapping");
    shift(0, 0);
    applyPos();
    away = false;
    setTimeout(() => root.classList.remove("snapping"), 400);
    say("¡Me quedo acá! 😄", "risa", 1800);
  });

  function onFaceClick() {
    const now = Date.now();
    pokes = pokes.filter((t) => now - t < 1200).concat(now);
    if (pokes.length >= 3) {
      pokes = [];
      anim("spin");
      confetti();
      return say(["¡Ey, me hacés cosquillas! 😂", "¡Jajaja, pará! 🙈", "¡Ok, ok, sigo contando paquetes! 📦😆"][Math.floor(Math.random() * 3)], "risa", 2500);
    }
    $menu.hidden ? openMenu() : (closeMenu(), mood("feliz"));
  }

  // ── Menú rápido ──
  function menuItems() {
    return [
      [`#/dia/${today()}`, "📦 Anotar el día"],
      ["#/nafta/nuevo", "⛽ Cargar nafta"],
      ["#/pago/nuevo", "💵 Cargar un cobro"],
      ["#/arreglo/nuevo", "🔧 Cargar un arreglo"],
      ["semana", "📈 ¿Cómo viene la semana?"],
      ["#/numeros", "📊 ¿Cómo nos va?"],
      ["help", "💡 Explicame esta pantalla"],
      ["quiet", pref === "quiet" ? "🔔 Volver a hablarme" : "🔕 Silenciar mensajes"],
    ];
  }

  function openMenu() {
    hideBubble();
    const n = nombre();
    $menu.innerHTML = `<b>${n ? `¿En qué te ayudo, ${esc(n)}?` : "¿En qué te ayudo?"}</b>` +
      menuItems().map(([href, label]) => `<button data-go="${href}">${label}</button>`).join("");
    $menu.hidden = false;
    $face.setAttribute("aria-expanded", "true");
    mood("pensando");
    anim("hop");
    placeBubble();
  }

  function closeMenu() {
    $menu.hidden = true;
    $face.setAttribute("aria-expanded", "false");
  }

  $face.addEventListener("keydown", (e) => {
    if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onFaceClick(); }
  });
  $bubble.querySelector(".mili-x").addEventListener("click", hideBubble);
  $menu.addEventListener("click", (e) => {
    const b = e.target.closest("[data-go]");
    if (!b) return;
    const go = b.dataset.go;
    closeMenu();
    if (go === "quiet") {
      pref = pref === "quiet" ? "on" : "quiet";
      store.set(PREF_KEY, pref);
      pref === "on" ? say("¡Acá estoy de nuevo! 🧡", "risa") : mood("feliz");
    } else if (go === "help") {
      tip(parseHash().parts, true);
    } else if (go === "semana") {
      if (location.hash && location.hash !== "#/") location.hash = "#/";
      setTimeout(contarSemana, 450);
    } else {
      location.hash = go;
    }
  });
  document.addEventListener("click", (e) => {
    if (!root.contains(e.target)) closeMenu();
  });

  // La semana comparada con la anterior hasta el mismo día
  function contarSemana() {
    const p = periodo("semana");
    const r = resumen(db.data, p.desde, today());
    const ra = resumen(db.data, addDays(p.desde, -7), addDays(today(), -7));
    const el = document.querySelector("#meta") || document.querySelector("#hero");
    if (!r.paquetes) return point(el, "Esta semana todavía no hay nada cargado. ¿Anotamos el día de hoy?", "pensando", 0, [
      { label: "Anotar el día", run: () => { hideBubble(); location.hash = "#/dia/" + today(); } },
      { label: "Después", run: hideBubble },
    ]);
    const mejor = ra.paquetes && r.paquetes > ra.paquetes * 1.05;
    const peor = ra.paquetes && r.paquetes < ra.paquetes * 0.95;
    const comp = !ra.paquetes ? "" : mejor ? ` ¡<b>${r.paquetes - ra.paquetes} más</b> que la semana pasada a esta altura! 🚀` : peor ? ` Son ${ra.paquetes - r.paquetes} menos que la semana pasada a esta altura.` : " Parejo con la semana pasada.";
    point(el, `Esta semana van <b>${num(r.paquetes)} paquetes</b>.${comp}`, mejor ? "risa" : peor ? "pensando" : "feliz", 8000);
    if (mejor) confetti();
  }

  // ¿Quedó algún día sin cargar? (de lunes a sábado, los últimos 3 días)
  function diaSinCargar() {
    if (!db.data.actividad.length) return null;
    const fechas = new Set(db.data.actividad.map((a) => a.fecha));
    for (let i = 1; i <= 3; i++) {
      const f = addDays(today(), -i);
      if (parseDate(f).getDay() !== 0 && !fechas.has(f)) return f;
    }
    return null;
  }

  // ── Consejos de cada pantalla (uno por pantalla y por sesión) ──
  function tip(parts, force = false) {
    const [p0] = parts;
    const show = (key, fn) => (force || once(key)) && setTimeout(fn, force ? 0 : 700);
    const $ = (s) => document.querySelector(s);
    const hola = `¡Hola${nombre() ? ", " + esc(nombre()) : ""}!`;

    if (!p0) {
      const d = db.data;
      if (!d.actividad.length && !d.nafta.length && !d.pagos.length && !d.auto.length)
        return show("vacio", () => say(`${hola} 👋 Soy Mili. Te ayudo a llevar el reparto: cuánto ganás, cuánto gastás y cuánto te queda. Empecemos por hoy.`, "risa", 0, [
          { label: "Anotar el día", run: () => (location.hash = "#/dia/" + today()) },
          { label: "Después", run: hideBubble },
        ]));
      return show("home", () => {
        const falta = diaSinCargar();
        if (falta)
          return say(`${hola} No veo cargado el <b>${fmtDate(falta)}</b>. ¿Lo anotamos?`, "pensando", 0, [
            { label: "Anotarlo", run: () => { hideBubble(); location.hash = "#/dia/" + falta; } },
            { label: "No trabajó", run: () => say("¡Perfecto! Descanso merecido 😌", "risa", 2500) },
          ]);
        if (force) return point($("#hero"), "Arriba ves lo que llevás ganado en la quincena (estimado) y cuánto faltaría cobrar. Con el <b>+</b> de abajo cargás cualquier cosa en dos toques 😉", "feliz", 9000);
        const s = calcularSalud(periodo("quincena"));
        say(`${hola} <b>${s.frase}.</b> ¿Te cuento cómo viene la semana?`, MOOD_NIVEL[s.general], 0, [
          { label: "Contame", run: () => { hideBubble(); contarSemana(); } },
          { label: "Ahora no", run: hideBubble },
        ]);
      });
    }
    if (p0 === "movimientos")
      return show("movs", () => point($("#filtro"), "Acá está todo lo que se cargó. Arriba elegís el tiempo (vale para toda la app) y con los botoncitos filtrás por tipo. Tocá cualquiera para corregirlo ✏️", "feliz", 8000));
    if (p0 === "numeros")
      return show("numeros", () => point($("#limpio"), "Lo más importante: cuánto te <b>queda limpio</b> después de nafta y auto, y cuánto es <b>por hora</b>. Abajo te cuento si viene bien o hay algo para mirar 📊", "feliz", 9000));
    if (p0 === "dia")
      return show("dia", () => point($("#f-ent"), "Con el <b>−</b> y el <b>+</b> sumás de a uno, o escribí el número. Las <b>horas</b> sirven para saber cuánto ganás por hora ⏱️", "pensando", 8000));
    if (p0 === "nafta")
      return show("nafta", () => point($("#f-monto"), "Poné el monto y, si querés, sacale foto al ticket 📸", "feliz", 6000));
    if (p0 === "pago")
      return show("pago", () => point($("#f-q"), "Fijate a qué <b>quincena</b> corresponde: el sueldo que llega a principio de mes suele ser de la anterior.", "pensando", 7000));
    if (p0 === "arreglo")
      return show("arreglo", () => point($("#reps"), "Poné la <b>mano de obra</b> y cada <b>repuesto</b> con su precio. El total lo sumo yo 🧮", "pensando", 7000));
  }

  // ── Reacciones a la navegación ──
  function onRoute(parts) {
    if (root.hidden) {
      root.hidden = false;
      requestAnimationFrame(() => setTimeout(() => root.classList.remove("entering"), 50));
    }
    if (away) goHome();
    // En los formularios Mili se corre para no tapar los botones (la ayuda ya está en cada campo)
    const enForm = ["dia", "nafta", "pago", "arreglo", "clave"].includes(parts[0]);
    root.classList.toggle("fuera", enForm);
    if (enForm) return hideBubble(), closeMenu();
    if (Date.now() < busyUntil) return;
    tip(parts);
  }

  // ── Reacciones a lo que se carga ──
  function react(kind, d = {}) {
    busyUntil = Date.now() + 7000;
    const later = (fn) => setTimeout(fn, 500);
    if (kind === "dia")
      later(() => {
        const t = (d.entregas || 0) + (d.colectas || 0);
        const meta = Number(db.ajustes.meta_semanal) || 0;
        const sem = periodo("semana");
        const paqSem = paqDe(db.data, sem.desde, sem.hasta);
        if (meta && paqSem >= meta && paqSem - t < meta) { confetti(); anim("spin"); return say(`¡<b>Meta de la semana cumplida!</b> ${num(paqSem)} paquetes 🎉`, "risa", 5000); }
        if (t >= 60) confetti();
        say(t ? `¡Día anotado! <b>${num(t)} paquetes</b> 📦${t >= 60 ? " ¡Qué día!" : ""}` : "Día anotado ✓", "risa", 4000);
      });
    else if (kind === "nafta") later(() => say(`Nafta de ${money(d.monto)} anotada ⛽`, "feliz", 3500));
    else if (kind === "pago")
      later(() => {
        if (d.tipo === "adelanto") return say(`Adelanto de ${money(d.monto)} anotado 🗓️`, "pensando", 4000);
        confetti();
        say(`¡Entraron ${money(d.monto)}! 💸 Ahora calculo mejor lo que vas ganando.`, "risa", 4500);
      });
    else if (kind === "auto") later(() => say(`Arreglo de ${money(d.total)} anotado 🔧`, d.total > 100000 ? "sorpresa" : "feliz", 4000));
  }

  function hide() {
    root.hidden = true;
    hideBubble();
  }

  mood("feliz");
  return { say, react, onRoute, hide };
})();
