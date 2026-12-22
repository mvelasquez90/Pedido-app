import { normalizarNombre } from "./similares";

// Con qué se paga. `patron` se busca en el texto de cada promoción, sin tildes ni signos.
export const MEDIOS = {
  bancos: {
    titulo: "Bancos",
    medios: [
      { id: "nacion", nombre: "Banco Nación", patron: /(?<!club la )\bnacion\b|bna/ },
      { id: "chubut", nombre: "Banco del Chubut", patron: /\bchubut\b/ },
      { id: "patagonia", nombre: "Banco Patagonia", patron: /\bpatagonia\b/ },
      { id: "santander", nombre: "Santander", patron: /santander/ },
      { id: "galicia", nombre: "Galicia", patron: /galicia/ },
      { id: "bbva", nombre: "BBVA", patron: /bbva|frances/ },
      { id: "macro", nombre: "Macro", patron: /\bmacro\b/ },
      { id: "icbc", nombre: "ICBC", patron: /icbc|yoy/ },
      { id: "hipotecario", nombre: "Hipotecario", patron: /hipotecario/ },
      { id: "credicoop", nombre: "Credicoop", patron: /credicoop/ },
      { id: "comafi", nombre: "Comafi", patron: /comafi/ },
      { id: "supervielle", nombre: "Supervielle", patron: /superviell?e/ },
      { id: "provincia", nombre: "Banco Provincia", patron: /banco provincia|bcoprov/ },
      { id: "ciudad", nombre: "Banco Ciudad", patron: /banco ciudad|buepp/ },
      { id: "columbia", nombre: "Columbia", patron: /columbia/ },
      { id: "delsol", nombre: "Banco del Sol", patron: /banco del sol/ }
    ]
  },
  tarjetas: {
    titulo: "Tarjetas",
    medios: [
      { id: "naranja", nombre: "Naranja X", patron: /naranja/ },
      { id: "carrefour", nombre: "Carrefour Banco", patron: /carrefour banco|cuenta digital/ },
      { id: "cencopay", nombre: "Cencopay", patron: /cencopay|cencosud/ },
      { id: "coopeplus", nombre: "Coopeplus", patron: /coopeplus/ }
    ]
  },
  billeteras: {
    titulo: "Billeteras",
    medios: [
      { id: "modo", nombre: "MODO", patron: /\bmodo\b/ },
      { id: "mercadopago", nombre: "Mercado Pago", patron: /mercado ?pago/ },
      { id: "cuentadni", nombre: "Cuenta DNI", patron: /cuenta dni/ }
    ]
  }
};

const EMISORES = [...MEDIOS.bancos.medios, ...MEDIOS.tarjetas.medios];
const BILLETERAS = MEDIOS.billeteras.medios;

// Dónde ver las condiciones completas.
export const PAGINAS = {
  anonima: "https://www.laanonima.com.ar/",
  masonline: "https://www.masonline.com.ar/promociones-bancarias",
  carrefour: "https://www.carrefour.com.ar/descuentos-bancarios",
  cooperativa: "https://www.lacoopeencasa.coop/promociones-bancarias",
  jumbo: "https://www.jumbo.com.ar/descuentos-del-dia"
};

// Supermercados con promociones que se pueden consultar (api/promos-bancarias.js).
export const CON_PROMOS = ["carrefour", "masonline", "jumbo", "cooperativa"];

// Son para algunas personas, y no por cómo se paga.
const SOLO_ALGUNOS = /exclusivo jubilados|\banses\b|emplead\w*( \w+)? publico/;
const REGIONAL = /valid[oa] (para|en) (las |los )?(tiendas|provincias|locales|sucursales)? ?(de )?(amba|caba|buenos aires|cordoba)/;

// Medios con los que se accede a una promoción; null si es para cualquiera.
// Con "Credicoop + MODO" hace falta el banco: la billetera sola no alcanza.
export function mediosDe({ medio }) {
  const texto = normalizarNombre(medio);
  if (/todos los medios de pago/.test(texto)) return null;

  const emisores = EMISORES.filter(m => m.patron.test(texto));
  if (/billeteras virtuales/.test(texto)) return BILLETERAS;
  if (emisores.length && !/app modo o /.test(texto)) return emisores;
  return [...emisores, ...BILLETERAS.filter(m => m.patron.test(texto))];
}

// Las que se pueden usar ese día con los medios marcados, de mayor a menor descuento.
// `fecha`: "2026-12-23". `locales`: números de las sucursales de la Coope en la ciudad.
export function promosPara(promos, { fecha, medios, locales }) {
  const dia = new Date(`${fecha}T12:00:00`).getDay() || 7;

  return promos.flatMap(p => {
    if (!p.dias.includes(dia) || p.desde > fecha || p.hasta < fecha) return [];
    if (p.locales && !p.locales.some(l => locales.includes(l))) return [];
    const texto = normalizarNombre(p.medio);
    if (SOLO_ALGUNOS.test(texto) || REGIONAL.test(texto)) return [];

    const sirven = mediosDe(p);
    if (!sirven) return [{ ...p, con: "Cualquier medio de pago" }];
    const propios = sirven.filter(m => medios.includes(m.id));
    return propios.length ? [{ ...p, con: propios.map(m => m.nombre).join(" o ") }] : [];
  }).sort((a, b) => (b.porcentaje || 0) - (a.porcentaje || 0));
}
