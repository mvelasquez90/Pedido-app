// Por ahora se ingresa solo con cuentas de Gmail. Devuelve { limpio } o { problema }.
export function revisarGmail(texto) {
  const limpio = texto.trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(limpio)) return { problema: "Revisá el correo: parece incompleto" };
  if (!/^[a-z0-9.]+@gmail\.com$/.test(limpio)) return { problema: "Por ahora solo se puede invitar cuentas de Gmail" };
  return { limpio };
}

// Código para sumarse a un hogar: 8 letras y números, sin I, O, 0 ni 1, que se confunden.
// Son 32 signos, así todos salen con la misma probabilidad.
const SIGNOS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

export function generarCodigo() {
  return [...crypto.getRandomValues(new Uint8Array(8))].map(n => SIGNOS[n % 32]).join("");
}

export const limpiarCodigo = texto => texto.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 8);
export const mostrarCodigo = codigo => `${codigo.slice(0, 4)}-${codigo.slice(4)}`;
