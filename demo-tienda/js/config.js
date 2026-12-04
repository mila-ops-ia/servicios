// DEMO para mila·ops: sin base de datos, sin pedidos reales.
// Configuración de milastorepy (Paraguay). No comparte nada con BnzStore Argentina.
// Usa tablas propias (bnzpy_). La clave publishable es pública por diseño: protegen las políticas de la base.
// Con SUPABASE_URL vacío funciona en modo prueba, solo en este navegador.
window.BNZ_CONFIG = {
  TIENDA: "milastorepy",
  MUESTRA: false,       // true = cartel «los precios y la entrega se confirman al coordinar»
  WHATSAPP: "000", // 595 + celular sin el 0
  TEMA: "negro",
  SENA: [],                       // seña APAGADA (29/11). Para volver a usarla: ["Fragancias Arbell"]
  SENA_DESDE: 75000,              // y solo los de mayor valor: desde Gs 75.000
  SIN_SENA: ["n7008", "n5105", "n1224"], // nunca llevan seña, aunque suba su precio: Spray Diva Deo, Body lotion Bodybell y Bruma Orígenes
  OFERTA_HASTA: "2027-01-04",     // último día de los precios especiales (catálogo Arbell Período 6). Después no se muestran
  NAVIDAD: true,
  CUPON: "",            // sin cupón por ahora
  // Sección «Estrellas»: recomendados, en este orden (no son «más vendidos»). Se saltea lo oculto o sin stock
  ESTRELLAS: ["n4002", "fF284", "fM245", "c0572", "n5105", "nElla", "nEl"],
  // Antes: { kicker: "Nuevo · URBA", titulo: "Candy Pop", productos: ["nC918", "bC920", "nAC1061", "nAC1060"] }
  // Promo de gorras: Gs 10.000 menos por cada 2 gorras marcadas (promo2 en la base; los australianos de adulto no entran).
  // El monto tiene que coincidir con bnzpy_cambio.promo2_monto, que es el que usa la base al guardar el pedido.
  PROMO2: { monto: 10000, nombre: "Promo 2 gorras" },
  // Perfumes «súper rebajados» (3/12): cartel −% en la tarjeta, ahorro en la ficha y fila en el inicio (primero estos, después los árabes)
  SUPER_REBAJA: { categorias: ["Perfumes mujer", "Perfumes hombre", "Perfumes árabes"], titulo: "Perfumes súper rebajados 🔥",
    primeros: ["fF284", "fM245", "fF200", "fM232", "fF315", "fM253", "fF278", "fM200"] },
  DESTACADO: { kicker: "Novedad · Llevando 2, Gs 5.000 menos cada una", titulo: "Gorras y bandoleras", productos: ["gv-margarita", "gjean-corazon", "gsombrero-australiano-vintage", "grinonera-circulo"], ver: "Gorras" },
  // Sin los 2 videos que muestran precios en pesos
  VIDEOS: [],
  SUPABASE_URL: "",
  SUPABASE_KEY: ""
};
