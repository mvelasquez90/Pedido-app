// En un enlace de prueba, con `?nuevo` en la dirección: recorre la bienvenida como una cuenta nueva, sin guardar nada.
export const ENSAYO = import.meta.env.ENSAYO && new URLSearchParams(window.location.search).has("nuevo");

const TODOS = ["inicio", "hogar", "invitar", "bancos", "supermercados", "modo", "listo"];

// Qué pasos le faltan a esta cuenta. Quien se suma a un hogar ya armado no carga de nuevo sus opciones.
export function pasosDeBienvenida({ tipo, admin, creador, sinOpciones, sinModo }) {
  if (ENSAYO) return TODOS;
  if (tipo === "nuevo") return admin ? [] : TODOS;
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
