import { turnoActual } from "../utils/fecha";
import { claveWeb, codigoWeb } from "../utils/web";

const MINUTOS_VIGENTES = 30;
const guardados = new Map();

function vigente(entrada) {
  return entrada && Date.now() - entrada.hora < MINUTOS_VIGENTES * 60000;
}

const promos = new Map();

// Promociones bancarias de un supermercado, en el formato de api/promos-bancarias.js.
export function pedirPromos(cadena) {
  // ✅ el turno va en la dirección: al cambiar, tampoco sirve la copia de Vercel
  const turno = turnoActual();
  const clave = `${cadena}|${turno}`;
  if (!promos.has(clave)) {
    const pedido = fetch(`/api/promos-bancarias?cadena=${cadena}&turno=${turno}`, { signal: AbortSignal.timeout(20000) })
      .then(respuesta => {
        if (!respuesta.ok) throw new Error(`Sin promociones de ${cadena} (HTTP ${respuesta.status})`);
        return respuesta.json();
      })
      .catch(error => {
        promos.delete(clave);
        throw error;
      });
    promos.set(clave, pedido);
  }
  return promos.get(clave);
}

// Precios web ya consultados para ese código postal, por `claveWeb()`.
export function leerPreciosWeb(cp) {
  return Object.fromEntries([...guardados]
    .filter(([clave, entrada]) => clave.startsWith(`${cp}|`) && vigente(entrada))
    .map(([clave, entrada]) => [clave.slice(cp.length + 1), entrada.dato]));
}

// Consulta lo que falte y lo guarda. Da error si la web del supermercado no responde.
export async function pedirPreciosWeb(cadena, cp, items) {
  const claveDe = i => `${cp}|${claveWeb(cadena, i.ean, i.cantidad)}`;
  const faltan = items.filter(i => !vigente(guardados.get(claveDe(i))));
  if (!faltan.length) return;

  const parametros = new URLSearchParams({
    cadena,
    cp,
    items: faltan.map(i => `${codigoWeb(cadena, i.ean)}:${i.cantidad}`).join(",")
  });
  const respuesta = await fetch(`/api/precios-web?${parametros}`, { signal: AbortSignal.timeout(20000) });
  if (!respuesta.ok) throw new Error(`Sin precios web de ${cadena} (HTTP ${respuesta.status})`);
  const precios = await respuesta.json();
  faltan.forEach(i => guardados.set(claveDe(i), { hora: Date.now(), dato: precios[codigoWeb(cadena, i.ean)] || { disponible: false } }));
}
