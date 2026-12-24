import ciudades from "../data/ciudades.json";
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
const JUBILADOS = /(exclusivo|para) jubilados|\banses\b|mayor(es)? de 60/;
const SOLO_ALGUNOS = /emplead\w*( \w+)? publico/;
const OTRAS_SUCURSALES = /en las sucursales de (?!.*comodoro)/;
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

// Las que se pueden usar ese día con lo marcado en Opciones, de mayor a menor descuento.
// `fecha`: "2026-12-23". `locales`: números de las sucursales de la Coope en la ciudad.
export function promosPara(promos, { fecha, opciones, locales }) {
  const { medios, jubilado } = opciones;
  const dia = new Date(`${fecha}T12:00:00`).getDay() || 7;

  return promos.flatMap(p => {
    if (!p.dias.includes(dia) || p.desde > fecha || p.hasta < fecha) return [];
    if (p.locales && !p.locales.some(l => locales.includes(l))) return [];
    const texto = normalizarNombre(p.medio);
    if (SOLO_ALGUNOS.test(texto) || REGIONAL.test(texto)) return [];

    const completo = normalizarNombre(`${p.titulo} ${p.detalle} ${p.medio}`);
    if (JUBILADOS.test(completo)) {
      if (!jubilado || OTRAS_SUCURSALES.test(completo)) return [];
      if (/mi carrefour/.test(completo) && !opciones.supermercados.carrefour.socio) return [];
      // ✅ algunas piden además un banco
      const sirven = mediosDe(p) || [];
      const propios = sirven.filter(m => medios.includes(m.id));
      if (sirven.length && !propios.length) return [];
      return [{ ...p, con: ["Jubilados", ...propios.map(m => m.nombre)].join(" con ") }];
    }

    // ✅ se accede por ser socio, con cualquier medio de pago
    if (p.programa) return opciones.supermercados.masonline.socio ? [{ ...p, con: p.programa }] : [];

    const sirven = mediosDe(p);
    if (!sirven) return [{ ...p, con: "Cualquier medio de pago" }];
    const propios = sirven.filter(m => medios.includes(m.id));
    return propios.length ? [{ ...p, con: propios.map(m => m.nombre).join(" o ") }] : [];
  }).sort((a, b) => (b.porcentaje || 0) - (a.porcentaje || 0));
}

export const LUGARES = { web: "Vale en la web", local: "Solo en el local" };

// Si hay algo marcado con qué buscar promociones.
export function puedeUsarPromos({ medios, jubilado, supermercados }) {
  return medios.length > 0 || jubilado || Boolean(supermercados.masonline.socio);
}

// Números de las sucursales de la Coope en la ciudad, para `promosPara`.
export function localesCoope(ciudad) {
  return (ciudades.find(c => c.id === ciudad) || ciudades[0]).sucursales
    .filter(s => s.cadena === "cooperativa")
    .map(s => s.id.split("-").at(-1));
}

// No sirven para estimar el precio de un producto cualquiera.
const PARCIAL = /primera compra|productos seleccionados|\ben (galletitas|alimentos secos)/;
const NO_SE_SUMA = /no (es |son )?(acumulable|combinable)/;

const leerMonto = (texto, patron) => Number(texto.match(patron)?.[1].replaceAll(".", "")) || null;

// Rubros que suelen quedar afuera: cómo figuran en las condiciones y en el nombre del producto.
const RUBROS = [
  [/leche/, /^(leche|lech)\b/], [/aceite/, /^(aceite|ac)\b/], [/harina/, /^harina/], [/azucar/, /^azucar/],
  [/queso/, /^(queso|qso|muzza|mozza|provolone|port salut)/], [/huevo/, /^huevo/],
  // ✅ muchos vinos figuran solo con la cepa; las condiciones no nombran las sidras, pero la web las vende con los vinos y espumantes
  [/\bvino/, /^(vino|vinto|champan|champagne|frizz?ante)|\b(sidra|espumante|anana fizz|malbec|cabernet|syrah|chardonnay|pinot|sauvignon|torrontes|merlot|bonarda|brut)\b/],
  [/bebidas blancas/, /\b(vodka|gin|ron|whisk(y|ey)|tequila|licor|conac|cognac|brandy|pisco|grapa|cachaca|aperitivo|vermouth?|vermut|smirnoff)\b/],
  [/fernet/, /fernet/], [/cerveza/, /^cerveza/], [/\bpan(es)?\b|panader/, /^(pan|panes|tortilla|tortillas|figazza)\b(?! rallado)/],
  [/carne|vacuna/, /^(carne|bife|asado|nalga|milanesa)/], [/pollo|granja/, /^pollo/], [/cerdo/, /^cerdo|bondiola/],
  [/pescad/, /^(pescado|merluza|filet)/], [/cajas? navide/, /navide/]
];

// Si las condiciones nombran el tipo de producto o una marca que no participa. Ante la
// duda, queda afuera: es peor prometer un descuento que después no se hace.
export function quedaExcluido({ excluye }, producto) {
  if (!excluye || !producto) return false;
  const nombres = [producto.nombre, producto.nombreWeb].filter(Boolean)
    .map(n => normalizarNombre(`${n} ${producto.marca || ""}`));
  const condiciones = normalizarNombre(excluye);
  if (RUBROS.some(([nombrado, tipo]) => nombrado.test(condiciones) && nombres.some(n => tipo.test(n)))) return true;

  // ✅ las marcas que nombran son de bebidas: en otros productos, "light" no dice nada
  if (producto.medida?.[1] !== "ml") return false;
  const marcas = [...excluye.matchAll(/\(([^)]*)\)/g)].flatMap(([, lista]) => lista.split(/,| y /))
    .concat(excluye.match(/quilmes|coca-cola/gi) || [])
    .map(m => normalizarNombre(m)).filter(m => m.length > 3 && m !== "light");
  return marcas.some(m => nombres.some(n => ` ${n} `.includes(` ${m} `)));
}

// Cuánto costaría un producto con una de esas promociones. Es una estimación: no se sabe
// qué productos excluyen, y el tope vale para toda la compra.
// Un mismo banco puede tener varios porcentajes, según la tarjeta o el plan: `total` usa
// el menor y `minimo`, el mayor. `propias`: lo que devuelve `promosPara`.
export function estimarConPromo(propias, { total, enOferta, producto }) {
  const grupos = {};
  propias.forEach(p => {
    const texto = `${p.titulo} ${p.detalle}`;
    const limpio = normalizarNombre(texto);
    if (!p.porcentaje || PARCIAL.test(limpio) || (enOferta && NO_SE_SUMA.test(limpio)) || quedaExcluido(p, producto)) return;

    const sinTope = /sin tope/i.test(texto);
    const tope = sinTope ? null : leerMonto(texto, /tope[^$\d]{0,60}\$? ?(\d[\d.]{3,})/i);
    (grupos[p.con] ||= []).push({
      ...p,
      sinTope,
      tope,
      compraMinima: leerMonto(texto, /(?:m[ií]nimo de compra|iguales o superiores a)[^$\d]{0,10}\$ ?(\d[\d.]{3,})/i),
      total: total - Math.min(total * p.porcentaje / 100, tope || Infinity)
    });
  });

  return Object.values(grupos).map(todas => {
    // ✅ los precios son los de la web: lo del local, solo si no hay otra
    const deWeb = todas.filter(p => p.lugar !== "local");
    const promos = (deWeb.length ? deWeb : todas).sort((a, b) => b.total - a.total);
    return { con: promos[0].con, total: promos[0].total, minimo: promos.at(-1).total, promos };
  // ✅ primero las que sirven aunque se lleve poco
  }).sort((a, b) =>
    Boolean(a.promos[0].compraMinima) - Boolean(b.promos[0].compraMinima) || a.total - b.total || a.minimo - b.minimo
  )[0] || null;
}
