// Cuándo buscar los precios del día. Funciones puras, con la hora de Argentina (UTC-3 fijo).
const MINUTO = 60000;
const DESFASE = -180 * MINUTO;
// El archivo oficial sale después de las 12, a una hora que cambia cada día.
const PRIMERA_BUSQUEDA = 12 * 60 + 30;
export const REINTENTO = 30 * MINUTO;

export function fechaArgentina(ahora, dias = 0) {
  return new Date(ahora + DESFASE + dias * 86400000).toISOString().slice(0, 10);
}

// `publicada`: fecha de los precios que ya tiene la app, o null.
export function estaAlDia(publicada, ahora) {
  return Boolean(publicada) && publicada >= fechaArgentina(ahora);
}

// Antes de la hora solo hace falta buscar si tampoco están los de ayer.
export function tocaBuscar(publicada, ahora) {
  if (estaAlDia(publicada, ahora)) return false;
  return ahora >= primeraBusqueda(ahora) || !publicada || publicada < fechaArgentina(ahora, -1);
}

export function proximaBusqueda(ahora) {
  const primera = primeraBusqueda(ahora);
  return ahora < primera ? Math.min(primera, ahora + REINTENTO) : ahora + REINTENTO;
}

function primeraBusqueda(ahora) {
  return Date.parse(`${fechaArgentina(ahora)}T00:00:00Z`) - DESFASE + PRIMERA_BUSQUEDA * MINUTO;
}
