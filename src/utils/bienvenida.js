// En un enlace de prueba, con `?nuevo` en la dirección: recorre la bienvenida como una cuenta nueva, sin guardar nada.
export const ENSAYO = import.meta.env.ENSAYO && new URLSearchParams(window.location.search).has("nuevo");

// Con `?nuevo=sumado`, como alguien que entra con un código a un hogar ya armado.
export const ENSAYO_SUMADO = ENSAYO && new URLSearchParams(window.location.search).get("nuevo") === "sumado";

const TODOS = ["inicio", "hogar", "invitar", "bancos", "supermercados", "modo", "listo"];

// Qué pasos ve esta cuenta. Lo del hogar (invitar, bancos y supermercados) es solo para quien lo está creando:
// a quien ya usaba la app o se suma a un hogar ya armado se le muestra, una vez, el mensaje, y se le pregunta qué tarjetas tiene.
export function pasosDeBienvenida({ tipo, admin, creador, sinOpciones, anotada, modo, bienvenida }) {
  if (ENSAYO) return ENSAYO_SUMADO ? ["inicio", "tarjetas", "modo", "listo"] : TODOS;
  if (tipo === "nuevo") return admin ? [] : TODOS;
  if (tipo !== "listo") return [];
  // ✅ si se cortó después de crear el hogar, sigue desde ahí
  if (!modo && creador && sinOpciones) return TODOS.slice(TODOS.indexOf("invitar"));
  if (modo && bienvenida) return [];
  return ["inicio", !anotada && "tarjetas", !modo && "modo", "listo"].filter(Boolean);
}
