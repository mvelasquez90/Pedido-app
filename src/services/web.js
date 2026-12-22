import { claveWeb } from "../utils/web";

const MINUTOS_VIGENTES = 30;
const guardados = new Map();

function vigente(entrada) {
  return entrada && Date.now() - entrada.hora < MINUTOS_VIGENTES * 60000;
}

const promos = new Map();

// Promociones bancarias de un supermercado, en el formato de api/promos-bancarias.js.
export function pedirPromos(cadena) {
  // ✅ hay promociones de un solo día: al cambiar la fecha se piden de nuevo
  const dia = new Date().toLocaleDateString("sv");
  const clave = `${cadena}|${dia}`;
  if (!vigente(promos.get(clave))) {
    const pedido = fetch(`/api/promos-bancarias?cadena=${cadena}&dia=${dia}`, { signal: AbortSignal.timeout(20000) })
      .then(respuesta => {
        if (!respuesta.ok) throw new Error(`Sin promociones de ${cadena} (HTTP ${respuesta.status})`);
        return respuesta.json();
      })
      .catch(error => {
        promos.delete(clave);
        throw error;
      });
    promos.set(clave, { hora: Date.now(), pedido });
  }
  return promos.get(clave).pedido;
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
    items: faltan.map(i => `${i.ean}:${i.cantidad}`).join(",")
  });
  const respuesta = await fetch(`/api/precios-web?${parametros}`, { signal: AbortSignal.timeout(20000) });
  if (!respuesta.ok) throw new Error(`Sin precios web de ${cadena} (HTTP ${respuesta.status})`);
  const precios = await respuesta.json();
  faltan.forEach(i => guardados.set(claveDe(i), { hora: Date.now(), dato: precios[i.ean] || { disponible: false } }));
}
