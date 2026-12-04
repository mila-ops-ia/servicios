// Decoración de Navidad de milastorepy (dibujos propios en SVG, sin imágenes de terceros).
// Se prende con NAVIDAD: true en config.js.
window.BnzNavidad = (function () {
  const reno = (clase = "") => `
    <svg class="reno ${clase}" viewBox="0 0 120 130" aria-hidden="true">
      <g stroke="#6B4A2B" stroke-width="5" stroke-linecap="round" fill="none">
        <path d="M38 40 C30 25 22 20 14 8 M26 24 L12 22 M30 31 L20 36"/>
        <path d="M82 40 C90 25 98 20 106 8 M94 24 L108 22 M90 31 L100 36"/>
      </g>
      <ellipse cx="30" cy="52" rx="11" ry="7" fill="#A0714A" transform="rotate(-25 30 52)"/>
      <ellipse cx="90" cy="52" rx="11" ry="7" fill="#A0714A" transform="rotate(25 90 52)"/>
      <ellipse cx="60" cy="72" rx="32" ry="36" fill="#A0714A"/>
      <ellipse cx="60" cy="92" rx="20" ry="16" fill="#E8C9A6"/>
      <circle cx="48" cy="66" r="5" fill="#141414"/><circle cx="72" cy="66" r="5" fill="#141414"/>
      <circle cx="50" cy="64" r="1.6" fill="#fff"/><circle cx="74" cy="64" r="1.6" fill="#fff"/>
      <ellipse cx="40" cy="80" rx="6" ry="3.5" fill="#F4A3B4" opacity=".8"/><ellipse cx="80" cy="80" rx="6" ry="3.5" fill="#F4A3B4" opacity=".8"/>
      <circle cx="60" cy="86" r="8" fill="#E2252B"/><circle cx="57" cy="83" r="2.4" fill="#fff" opacity=".7"/>
      <path d="M53 99 Q60 104 67 99" stroke="#6B4A2B" stroke-width="2.5" fill="none" stroke-linecap="round"/>
      <path d="M30 104 Q60 120 90 104 L88 114 Q60 128 32 114 Z" fill="#E2252B"/>
      <circle cx="60" cy="121" r="4" fill="#E7B53C"/>
    </svg>`;

  const arbolito = (alto = 48, color = "#1F7A4A") => `
    <svg class="arbolito" viewBox="0 0 40 52" style="height:${alto}px" aria-hidden="true">
      <polygon points="20,4 34,22 6,22" fill="${color}"/>
      <polygon points="20,12 37,34 3,34" fill="${color}"/>
      <polygon points="20,22 40,46 0,46" fill="${color}"/>
      <rect x="17" y="46" width="6" height="6" fill="#6B4A2B"/>
      <polygon points="20,0 22,5 27,5 23,8 25,13 20,10 15,13 17,8 13,5 18,5" fill="#E7B53C"/>
      <circle cx="14" cy="30" r="2" fill="#E2252B"/><circle cx="26" cy="38" r="2" fill="#E7B53C"/>
      <circle cx="22" cy="20" r="1.8" fill="#fff"/><circle cx="10" cy="42" r="2" fill="#fff"/><circle cx="30" cy="27" r="1.8" fill="#E2252B"/>
    </svg>`;

  const regalo = (c1 = "#E2252B", c2 = "#E7B53C") => `
    <svg class="regalo" viewBox="0 0 40 40" aria-hidden="true">
      <rect x="4" y="16" width="32" height="22" fill="${c1}"/><rect x="2" y="10" width="36" height="8" fill="${c1}"/>
      <rect x="17" y="10" width="6" height="28" fill="${c2}"/>
      <path d="M20 10 C12 0 4 6 12 10 M20 10 C28 0 36 6 28 10" stroke="${c2}" stroke-width="3" fill="none"/>
    </svg>`;

  // guirnalda: cable con lamparitas de colores que titilan
  function guirnalda(n = 18) {
    const colores = ["r", "v", "a", "b"];
    let focos = "";
    for (let i = 0; i < n; i++) focos += `<span class="foco ${colores[i % 4]}" style="--i:${i}"></span>`;
    return `<div class="guirnalda" aria-hidden="true">${focos}</div>`;
  }

  // nieve suave (no aparece si la persona pidió menos movimiento)
  function nieve() {
    if (document.querySelector(".nieve")) return;
    if (window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const cont = document.createElement("div");
    cont.className = "nieve";
    cont.setAttribute("aria-hidden", "true");
    let copos = "";
    for (let i = 0; i < 22; i++) {
      const x = Math.random() * 100, d = 9 + Math.random() * 10, del = -Math.random() * 18, s = 4 + Math.random() * 6;
      copos += `<i style="left:${x}%;width:${s}px;height:${s}px;animation-duration:${d}s;animation-delay:${del}s"></i>`;
    }
    cont.innerHTML = copos;
    document.body.appendChild(cont);
  }

  function diasParaNavidad() {
    const hoy = new Date();
    let nav = new Date(hoy.getFullYear(), 11, 25);
    if (hoy > new Date(hoy.getFullYear(), 11, 25, 23, 59)) nav = new Date(hoy.getFullYear() + 1, 11, 25);
    const h = new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate());
    return Math.round((nav - h) / 86400000);
  }

  // Mamá Noel: dibujo propio (cara, gorro rojo con pompón, pelo y mejillas)
  function mamaNoel(clase = "mama-noel") {
    return `<svg class="${clase}" viewBox="0 0 120 130" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      <path d="M22 70 C14 96 18 118 30 126 L44 104 Z" fill="#C8873F"/>
      <path d="M98 70 C106 96 102 118 90 126 L76 104 Z" fill="#C8873F"/>
      <ellipse cx="60" cy="78" rx="33" ry="36" fill="#F6CDB0"/>
      <path d="M27 72 C30 52 44 44 60 44 C76 44 90 52 93 72 C84 62 72 58 60 60 C48 58 36 62 27 72 Z" fill="#D9984F"/>
      <path d="M24 56 C30 20 66 4 96 26 C104 32 108 42 104 50 L24 56 Z" fill="#E2252B"/>
      <path d="M96 26 C104 32 110 34 112 44" stroke="#E2252B" stroke-width="10" stroke-linecap="round" fill="none"/>
      <circle cx="112" cy="48" r="9" fill="#fff" stroke="#E3D6D6" stroke-width="1.5"/>
      <rect x="18" y="50" width="88" height="14" rx="7" fill="#fff" stroke="#E3D6D6" stroke-width="1.5"/>
      <ellipse cx="47" cy="80" rx="3.6" ry="4.6" fill="#2B1B12"/>
      <ellipse cx="73" cy="80" rx="3.6" ry="4.6" fill="#2B1B12"/>
      <circle cx="48.4" cy="78.4" r="1.2" fill="#fff"/><circle cx="74.4" cy="78.4" r="1.2" fill="#fff"/>
      <path d="M41 72 Q47 69 52 72 M68 72 Q73 69 79 72" stroke="#8A5A2B" stroke-width="2" fill="none" stroke-linecap="round"/>
      <ellipse cx="38" cy="92" rx="7" ry="4.5" fill="#F59AA6" opacity=".75"/>
      <ellipse cx="82" cy="92" rx="7" ry="4.5" fill="#F59AA6" opacity=".75"/>
      <path d="M50 97 Q60 107 70 97" stroke="#C2185B" stroke-width="3.2" fill="#E94F75" stroke-linecap="round"/>
      <circle cx="60" cy="88" r="2.4" fill="#E8A98A"/>
      <path d="M40 112 C50 118 70 118 80 112 L84 124 C70 130 50 130 36 124 Z" fill="#E2252B"/>
      <path d="M40 112 C50 118 70 118 80 112" stroke="#fff" stroke-width="5" fill="none" stroke-linecap="round"/>
    </svg>`;
  }

  return { reno, mamaNoel, arbolito, regalo, guirnalda, nieve, diasParaNavidad };
})();
