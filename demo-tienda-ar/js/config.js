// DEMO para mila·ops: sin base de datos, sin pedidos reales.
// Configuración de BnzStore.
// Base de datos: el mismo proyecto de Supabase que Reparto y Casa.
// La clave "publishable" es pública por diseño: la seguridad la dan las políticas de la base
// (cualquiera ve el catálogo; solo la cuenta administradora cambia productos, costos y ventas).
// Si SUPABASE_URL queda vacío, la app funciona en modo prueba en este navegador.
window.BNZ_CONFIG = {
  TIENDA: "BnzStore",
  WHATSAPP: "000",      // 54 9 + característica sin 0 + número sin 15
  ALIAS: "gorras2027",
  MEDIO_PAGO: "Mercado Pago",
  TEMA: "negro",
  ESTILO: "moderno",              // oscuro: fondo negro, títulos grandes, botones redondos, sin Reni. Mila lo eligió el 2/12 («volvamos al fondo oscurito»). "" = diseño anterior
  SENA: [],                       // seña APAGADA (29/11). Para volver a usarla: ["Fragancias Arbell"]
  SENA_DESDE: 18000,              // y solo los de mayor valor: desde $18.000
  SIN_SENA: ["n7008", "n5105", "n1224"], // nunca llevan seña, aunque suba su precio: Spray Diva Deo, Body lotion Bodybell y Bruma Orígenes
  OFERTA_HASTA: "2027-01-04",     // último día de los precios especiales (catálogo Arbell Período 6). Después no se muestran
  EN_CAMINO: [],                  // vacío desde el 2/12: ya están cargadas las gorras         // categorías que se muestran aunque no tengan productos, con el cartel «Vienen en camino». Sacar la categoría cuando lleguen
  NAVIDAD: true,                  // decoración y secciones de Navidad (poner false en enero)
  // Cupón de primera compra. Lo que vale de verdad está en la base (tabla bnz_cupones);
  // estos dos datos son solo para los textos del cartel y la cinta. Si cambiás uno, cambiá el otro.
  CUPON: "",                      // apagado el 2/12/2026 a pedido de Mila (antes MIPRIMERCOMPRA1, también desactivado en la base)
  CUPON_PCT: 10,
  CUPON_UNIDADES: 3,              // llevando 3 productos o más
  // Videos cortos de la sección "Miralos en acción" (verticales, se reproducen sin sonido)
  // Colección destacada arriba de todo (fotos grandes, 2x2)
  // Sección «Estrellas»: recomendados, en este orden (no son «más vendidos»). Se saltea lo oculto o sin stock
  ESTRELLAS: [],                  // sección sacada el 2/12 a pedido de Mila (antes: n4002, fF284, fM245, c0572, n6001, p4, p3)
  DESTACADO: { kicker: "Novedad · Gorras", titulo: "Llegaron las gorras 🧢", ver: "Gorras", productos: ["gv-corazon", "gjean-corazon", "gtrucker-pesca-argentina", "gpiluso-vintage-visera-corta-colores"] }, // antes: Candy Pop
  VIDEOS: [],
  CUPON_HASTA: "2026-12-10",      // último día del código (inclusive). Vacío = sin fecha límite
  SUPABASE_URL: "",
  SUPABASE_KEY: ""
};
