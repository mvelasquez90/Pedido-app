// Qué pasos le faltan a esta cuenta. Quien se suma a un hogar ya armado no carga de nuevo sus opciones.
export function pasosDeBienvenida({ tipo, admin, creador, sinOpciones, sinModo }) {
  if (tipo === "nuevo") return admin ? [] : ["inicio", "hogar", "invitar", "bancos", "supermercados", "modo", "listo"];
  if (!sinOpciones && !sinModo) return [];
  return [
    // ✅ si se cortó después de crear el hogar, sigue desde ahí
    sinModo && !(creador && sinOpciones) && "inicio",
    creador && sinOpciones && "invitar",
    ...(sinOpciones ? ["bancos", "supermercados"] : []),
    sinModo && "modo",
    "listo"
  ].filter(Boolean);
}
