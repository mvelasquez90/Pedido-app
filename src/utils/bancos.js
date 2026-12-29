import ciudades from "../data/ciudades.json";
import { pesos } from "./formato";
import { normalizarNombre } from "./similares";
import { deQuien, nombrarPersonas, personasDe } from "./tenencias";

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
      { id: "delsol", nombre: "Banco del Sol", patron: /banco (del )?sol\b/ }
    ]
  },
  tarjetas: {
    titulo: "Tarjetas",
    medios: [
      { id: "naranja", nombre: "Naranja X", patron: /naranja/ },
      // ✅ tienen promos distintas; si solo dice "Carrefour Banco", vale para las dos
      { id: "carrefourCredito", nombre: "Carrefour crédito", patron: /carrefour credito|^(?!.*cuenta digital).*carrefour banco/ },
      { id: "cuentaDigital", nombre: "Cuenta Digital Carrefour", patron: /cuenta digital|^(?!.*credito).*carrefour banco/ },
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

// Con qué cuenta de Banco Patagonia se compra: cambia el descuento. "": no lo sabe, y se muestran todos.
export const CUENTAS_PATAGONIA = {
  "": "No lo sé",
  "clasica-sueldo": "Clásica, cobro mi sueldo ahí",
  "clasica-general": "Clásica, sin cobrar el sueldo ahí",
  "plus-sueldo": "Plus, cobro mi sueldo ahí",
  "plus-general": "Plus, sin cobrar el sueldo ahí",
  "singular-sueldo": "Singular, cobro mi sueldo ahí",
  "singular-general": "Singular, sin cobrar el sueldo ahí"
};
const TIPOS_CUENTA = { clasica: "Clásica", plus: "Plus", singular: "Singular" };

// "Plus con plan sueldo".
export const describirCuenta = ({ tipo, sueldo }) => (
  `${TIPOS_CUENTA[tipo]}${sueldo === null ? "" : sueldo ? " con plan sueldo" : " sin plan sueldo"}`
);

function esDeSuCuenta({ cuenta }, elegida) {
  if (!cuenta || !elegida) return true;
  const [tipo, sueldo] = elegida.split("-");
  return cuenta.tipo === tipo && (cuenta.sueldo === null || cuenta.sueldo === (sueldo === "sueldo"));
}

const EMISORES = [...MEDIOS.bancos.medios, ...MEDIOS.tarjetas.medios];
const BILLETERAS = MEDIOS.billeteras.medios;

// Con cualquiera de los dos se accede a las ofertas de Carrefour Banco (api/precios-web.js).
export function tieneCarrefourBanco({ medios }) {
  return medios.includes("carrefourCredito") || medios.includes("cuentaDigital");
}

// Si un precio ya pide pagar con Carrefour Banco, no se puede usar la promo de otro.
const sirveConCarrefour = ({ con }) => /Carrefour|Cualquier medio de pago/.test(con);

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
// Lo mismo, en el título o el logo, que son cortos: "Jubilados con débito". "Si sos jubilado" es un extra.
const DE_JUBILADOS = /(?<!si sos )\b(jubilad|pensionad)/;
const SOLO_ALGUNOS = /emplead\w*( \w+)? publico/;
const OTRAS_SUCURSALES = /en las sucursales de (?!.*comodoro)/;
// ✅ con Carrefour crédito, el 20% del jueves no aparece al pagar en la web: lo devuelven después
const DEVUELVEN = /devolucion|reintegro/;
const EN_EL_ACTO = /en el acto/;
const REGIONAL = /valid[oa] (para|en) (las |los )?(tiendas|provincias|locales|sucursales)? ?(de )?(amba|caba|buenos aires|cordoba)/;
// "Válida en las provincias de Córdoba, Salta y Jujuy"
const OTRAS_PROVINCIAS = /valid[oa]s? (solo |unicamente |exclusivamente )?(en|para) (las? )?provincias? de (?!.*chubut)/;

// "Logo Banco Tal", pero no "tope por banco" ni "app de bancos adheridos".
const OTRO_BANCO = /(?<!\bpor )\bbanco (?!adherid)[a-z]/;

// Medios con los que se accede a una promoción; null si es para cualquiera.
// Con "Credicoop + MODO" hace falta el banco: la billetera sola no alcanza.
// `banco`: el que nombra la letra chica, si es de MODO. Si no está entre los de arriba, no la puede usar nadie.
export function mediosDe({ medio, banco }) {
  const texto = normalizarNombre(medio);
  if (/todos los medios de pago/.test(texto)) return null;

  const nombrados = donde => EMISORES.filter(m => m.patron.test(donde));
  const emisores = nombrados(texto);
  if (/billeteras virtuales/.test(texto)) return BILLETERAS;
  if (emisores.length) return emisores;
  if (banco) return nombrados(normalizarNombre(banco));
  if (OTRO_BANCO.test(texto)) return [];
  return BILLETERAS.filter(m => m.patron.test(texto));
}

// "MODO de Ana o Mercado Pago de Luis"; si todos tienen lo mismo, "MODO o Mercado Pago de Ana".
function nombrarMedios(medios, personas) {
  const duenios = medios.map(m => deQuien(personas.filter(p => p.medios.includes(m.id))));
  if (new Set(duenios).size === 1) return medios.map(m => m.nombre).join(" o ") + duenios[0];
  return medios.map((m, i) => m.nombre + duenios[i]).join(" o ");
}

// Con qué accede alguna de esas personas a la promoción, { con, despues }, o null.
// ✅ cada una con lo suyo: la jubilación de una no sirve con la tarjeta de otra.
function accesoDe(p, personas, completo) {
  const sirven = mediosDe(p);
  const conMedio = lista => lista.filter(x => sirven.some(m => x.medios.includes(m.id)));
  const propiosDe = lista => sirven.filter(m => lista.some(x => x.medios.includes(m.id)));

  if (JUBILADOS.test(completo) || DE_JUBILADOS.test(normalizarNombre(p.medio))) {
    if (OTRAS_SUCURSALES.test(completo)) return null;
    let pueden = personas.filter(x => x.jubilado && (!/mi carrefour/.test(completo) || x.socios.includes("carrefour")));
    // ✅ algunas piden además un banco
    if (sirven?.length) pueden = conMedio(pueden);
    if (!pueden.length) return null;
    const nombres = nombrarPersonas(pueden);
    return { con: sirven?.length ? `Jubilados con ${nombrarMedios(propiosDe(pueden), pueden)}` : `Jubilados${nombres && ` (${nombres})`}` };
  }

  // ✅ se accede por ser socio, con cualquier medio de pago
  if (p.programa) {
    const socias = personas.filter(x => x.socios.includes("masonline"));
    return socias.length ? { con: p.programa + deQuien(socias) } : null;
  }

  if (!sirven) return { con: "Cualquier medio de pago" };
  const propios = propiosDe(personas);
  if (!propios.length) return null;
  const despues = propios.every(m => m.id === "carrefourCredito") && DEVUELVEN.test(completo) && !EN_EL_ACTO.test(completo);
  return { con: nombrarMedios(propios, personas), ...(despues && { despues }) };
}

// Las que se pueden usar ese día con lo marcado en Opciones, de mayor a menor descuento.
// `con`: con qué se accede y, si comparten el hogar, de quién es.
// `despues`: no se descuenta al pagar, así que no cuenta para estimar el precio.
// `fecha`: "2026-12-23". `locales`: números de las sucursales de la Coope en la ciudad.
export function promosPara(promos, { fecha, opciones, locales }) {
  const personas = personasDe(opciones);
  const dia = new Date(`${fecha}T12:00:00`).getDay() || 7;

  return promos.flatMap(p => {
    if (!p.dias.includes(dia) || p.desde > fecha || p.hasta < fecha) return [];
    if (p.locales && !p.locales.some(l => locales.includes(l))) return [];
    const texto = normalizarNombre(p.medio);
    if (SOLO_ALGUNOS.test(texto) || REGIONAL.test(texto) || OTRAS_PROVINCIAS.test(texto)) return [];

    const completo = normalizarNombre(`${p.titulo} ${p.detalle} ${p.medio}`);
    // ✅ con otra cuenta de Banco Patagonia cambia el descuento: se separan, para saber con cuál conviene
    const cuentas = p.cuenta ? [...new Set(personas.map(x => x.cuentaPatagonia))] : [null];
    return cuentas.flatMap((cuenta, i) => {
      if (!esDeSuCuenta(p, cuenta)) return [];
      const acceso = accesoDe(p, cuenta === null ? personas : personas.filter(x => x.cuentaPatagonia === cuenta), completo);
      return acceso ? [{ ...p, ...acceso, ...(i > 0 && { id: `${p.id}|${i}` }) }] : [];
    });
  }).sort((a, b) => (b.porcentaje || 0) - (a.porcentaje || 0));
}

// Las de MasClub de ese día, aunque nadie del hogar sea socio: para decir cuánto se ahorraría.
export function promosDeClub(promos, datos) {
  const { opciones } = datos;
  const { masonline } = opciones.supermercados;
  return promosPara(promos.filter(p => p.programa), {
    ...datos,
    opciones: { ...opciones, tenencias: null, supermercados: { ...opciones.supermercados, masonline: { ...masonline, socio: true } } }
  }).filter(p => p.programa);
}

// De las que se pueden usar ese día, las que valen en la sucursal o en la web.
export function promosEn(propias, presencial) {
  return presencial
    ? propias.filter(p => p.presencial).map(p => ({ ...p, lugar: null }))
    : propias.filter(p => p.lugar !== "local");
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
  [/leche/, /^(leche|lech)\b/], [/leches? infantil/, /^(leche|lech|formula)\b.*(infantil|matern|etapa|bebe|nutrilon|vital)/], [/aceite/, /^(aceite|ac)\b/], [/harina/, /^harina/], [/azucar/, /^azucar/],
  [/queso/, /^(queso|qso|muzza|mozza|provolone|port salut)/], [/huevo/, /^huevo(?!.*(choc|kinder|sorpresa|pascua))/],
  [/fiambr/, /^(jamon|salam|mortadela|fiambre|longaniza|leberwurst|panceta|lomito|pastron)|^queso\b.*\b(fet|barra|fracc|troz|horma)/],
  // ✅ muchos vinos figuran solo con la cepa; las condiciones no nombran las sidras, pero la web las vende con los vinos y espumantes
  [/\bvino/, /^(vino|vinto|champan|champagne|frizz?ante)|\b(sidra|espumante|anana fizz|malbec|cabernet|syrah|chardonnay|pinot|sauvignon|torrontes|merlot|bonarda|brut)\b/],
  [/bebidas blancas/, /\b(vodka|gin|ron|whisk(y|ey)|tequila|licor|conac|cognac|brandy|pisco|grapa|cachaca|aperitivo|vermouth?|vermut|smirnoff)\b/],
  [/fernet/, /fernet/], [/cerveza/, /^cerveza/], [/\bpan(es)?\b|panader/, /^(pan|panes|tortilla|tortillas|figazza)\b(?! rallado)/],
  [/carne|carnicer|vacuna/, /^(carne|bife|asado|nalga|milanesa|vacio|matambr|peceto|cuadril|colita|entrana|osobuco|falda|roast beef|bola de lomo|tapa de (asado|nalga|cuadril|bife))/], [/pollo|granja/, /^pollo/], [/cerdo/, /^cerdo|bondiola/],
  [/pescad/, /^(pescado|merluza|filet)/], [/cajas? navide/, /navide/]
];

// Lo que se vende por peso es carnicería, verdulería o comida hecha, salvo fiambres y quesos.
const MOSTRADOR = /carne|carnicer|vacuna|verdura/;
const FIAMBRE = /jamon|salam|mortad|fiambr|queso|qso|muzz|mozz|salut|provol/;

// Si las condiciones nombran el tipo de producto o una marca que no participa. Ante la
// duda, queda afuera: es peor prometer un descuento que después no se hace.
export function quedaExcluido(promo, producto) {
  // ✅ a veces lo aclaran en el detalle: "No incluye carnicería, huevos..."
  const excluye = [promo.excluye, promo.detalle?.match(/no incluye.*/is)?.[0]].filter(Boolean).join("; ");
  if (!producto) return false;
  const nombres = [producto.nombre, producto.nombreWeb].filter(Boolean)
    .map(n => normalizarNombre(`${n} ${producto.marca || ""}`));
  const deMostrador = producto.porPeso && !nombres.some(n => FIAMBRE.test(n));
  // ✅ Carrefour Banco excluye la carnicería, aunque no todas sus promos lo aclaren ahí
  if (deMostrador && /Carrefour/.test(promo.con)) return true;
  if (!excluye) return false;
  const condiciones = normalizarNombre(excluye);
  // ✅ "leches infantiles" no es toda la leche, ni "conservadoras de cerveza", la cerveza
  const generales = condiciones.replace(/leches? infantil\w*( y maternizadas)?|conservadoras de cerveza/g, "");
  if (RUBROS.some(([nombrado, tipo]) => nombrado.test(/infantil/.test(nombrado.source) ? condiciones : generales) && nombres.some(n => tipo.test(n)))) return true;

  // ✅ hay cientos de cortes con nombres abreviados: ante la duda, sin descuento
  if (deMostrador && MOSTRADOR.test(condiciones)) return true;
  if (producto.porPeso && /fiambr/.test(condiciones)) return true;

  // ✅ las marcas que nombran son de bebidas: en otros productos, "light" no dice nada
  if (producto.medida?.[1] !== "ml") return false;
  const marcas = [...excluye.matchAll(/\(([^)]*)\)/g)].flatMap(([, lista]) => lista.split(/,| y /))
    .concat(excluye.match(/quilmes|coca-cola/gi) || [])
    // ✅ "bodegas Chandon, Rutini, San Felipe...; leches infantiles"
    .concat([...excluye.matchAll(/bodegas(?: y marcas)?:?([^;]*?)(?=leches|;|$)/gi)].flatMap(([, lista]) => lista.replace(/ wines\b/gi, "").split(/[,.:]| y /)))
    .map(m => normalizarNombre(m)).filter(m => m.length > 3 && m !== "light");
  return marcas.some(m => nombres.some(n => ` ${n} `.includes(` ${m} `)));
}

function leerTope(texto) {
  const sinTope = /sin tope/i.test(texto);
  const mensual = /tope[^$]{0,60}(por mes|mensual)|\$ ?\d[\d.]* (por mes|mensual)/i.test(texto);
  return { sinTope, mensual, tope: sinTope ? null : leerMonto(texto, /tope[^$\d]{0,60}\$? ?(\d[\d.]{3,})/i) };
}

function leerCompraMinima(texto) {
  return leerMonto(texto, /(?:m[ií]nimo de compra|iguales o superiores a)[^$\d]{0,10}\$ ?(\d[\d.]{3,})/i);
}

// "con Naranja X", "por ser jubilado"
export function describirCon(con) {
  if (con.startsWith("Jubilados")) return con.replace("Jubilados", "por ser jubilado");
  return `con ${con === "Cualquier medio de pago" ? "cualquier medio de pago" : con}`;
}

// "−$4.726: 15% con Banco Patagonia, tope $10.000 por mes". Recibe lo que devuelve `estimarCompra()`.
export function describirPromo({ con, porcentajes: [menor, mayor], ahorro, llegaAlTope, tope, sinTope, mensual, porCuenta }) {
  const porMes = mensual ? " por mes" : "";
  const limite = llegaAlTope ? `, llega al tope de ${pesos(tope)}${porMes}` : tope ? `, tope ${pesos(tope)}${porMes}` : sinTope ? ", sin tope" : "";
  return `−${pesos(ahorro)}: ${menor === mayor ? menor : `${menor} a ${mayor}`}% ${describirCon(con)}${limite}${porCuenta ? ". Depende de tu cuenta: confirmá cuál aplica" : ""}`;
}

// Si hay más de un porcentaje porque no se sabe qué cuenta de Banco Patagonia tiene.
const dependeDeLaCuenta = promos => promos.some(p => p.cuenta) && new Set(promos.map(p => p.porcentaje)).size > 1;

// Cuánto costaría un producto con una de esas promociones. Es una estimación: no se sabe
// qué productos excluyen, y el tope vale para toda la compra.
// Un mismo banco puede tener varios porcentajes, según la tarjeta o el plan: `total` usa
// el menor y `minimo`, el mayor. `propias`: lo que devuelve `promosPara`.
// `otras`: lo que saldría con los demás bancos o billeteras que también sirven.
export function estimarConPromo(propias, { total, enOferta, producto }) {
  const grupos = {};
  propias.forEach(p => {
    const texto = `${p.titulo} ${p.detalle}`;
    const limpio = normalizarNombre(texto);
    if (!p.porcentaje || p.despues || PARCIAL.test(limpio) || (enOferta && NO_SE_SUMA.test(limpio)) || quedaExcluido(p, producto)) return;

    const { sinTope, tope, mensual } = leerTope(texto);
    (grupos[p.con] ||= []).push({
      ...p,
      sinTope,
      tope,
      mensual,
      compraMinima: leerCompraMinima(texto),
      llegaAlTope: Boolean(tope) && total * p.porcentaje / 100 >= tope,
      total: total - Math.min(total * p.porcentaje / 100, tope || Infinity)
    });
  });

  const [mejor, ...otras] = Object.values(grupos).map(todas => {
    // ✅ los precios son los de la web: lo del local, solo si no hay otra
    const deWeb = todas.filter(p => p.lugar !== "local");
    const promos = (deWeb.length ? deWeb : todas).sort((a, b) => b.total - a.total);
    return { con: promos[0].con, total: promos[0].total, minimo: promos.at(-1).total, promos, porCuenta: dependeDeLaCuenta(promos) };
  // ✅ primero las que sirven aunque se lleve poco
  }).sort((a, b) =>
    Boolean(a.promos[0].compraMinima) - Boolean(b.promos[0].compraMinima) || a.total - b.total || a.minimo - b.minimo
  );
  return mejor ? { ...mejor, otras } : null;
}

// Con qué no hay descuento porque el producto ya está en oferta: ["MODO o Mercado Pago"].
export function sinSumarse(propias, { promo }, producto) {
  if (!promo) return [];
  const sirven = propias.filter(p => p.porcentaje && !p.despues && !PARCIAL.test(normalizarNombre(`${p.titulo} ${p.detalle}`)) && !quedaExcluido(p, producto));
  const seSuma = p => !NO_SE_SUMA.test(normalizarNombre(`${p.titulo} ${p.detalle}`));
  const igual = new Set(sirven.filter(seSuma).map(p => p.con));
  return [...new Set(sirven.map(p => p.con))].filter(con => !igual.has(con));
}

// Lo mismo, para un precio de `preciosPorSupermercado()`. Si es el de Carrefour Banco, solo se le
// suman sus promociones; con otro banco se parte del precio común, y se elige lo que salga menos.
export function estimarPrecio(propias, { total, promo, deBanco, sinBanco }, producto) {
  const datos = { enOferta: Boolean(promo), producto };
  if (!deBanco) return estimarConPromo(propias, { ...datos, total });
  const propia = estimarConPromo(propias.filter(sirveConCarrefour), { ...datos, total });
  const otra = estimarConPromo(propias.filter(p => !sirveConCarrefour(p)), { ...datos, total: sinBanco });
  return otra && otra.total < (propia?.total ?? total) ? { ...otra, sinBanco: true } : propia;
}

// Lo mismo, sobre una oferta por llevar varias: { con, cantidad, precio (de cada una), promos }.
export function estimarPorCantidad(propias, oferta, producto) {
  const sirven = oferta.banco ? propias.filter(sirveConCarrefour) : propias;
  const estimado = estimarConPromo(sirven, { total: oferta.precio * oferta.minimo, enOferta: true, producto });
  return estimado && {
    con: estimado.con,
    cantidad: oferta.minimo,
    precio: estimado.total / oferta.minimo,
    promos: estimado.promos
  };
}

// Cuánto se pagaría por toda la compra en un supermercado con la mejor promoción, con su tope.
// `compras`: [{ total, enOferta, deBanco, producto }]. Con varios porcentajes, se usa el menor.
export function estimarCompra(propias, compras) {
  const total = compras.reduce((t, c) => t + c.total, 0);
  const conBanco = compras.some(c => c.deBanco);
  const grupos = {};
  propias.forEach(p => {
    const texto = `${p.titulo} ${p.detalle}`;
    const limpio = normalizarNombre(texto);
    if (!p.porcentaje || p.lugar === "local" || PARCIAL.test(limpio)) return;
    if (conBanco && !sirveConCarrefour(p)) return;
    const compraMinima = leerCompraMinima(texto);
    if (compraMinima > total) return;

    const entran = compras.filter(c => !(c.enOferta && NO_SE_SUMA.test(limpio)) && !quedaExcluido(p, c.producto));
    const descuento = entran.reduce((t, c) => t + c.total, 0) * p.porcentaje / 100;
    const { tope, sinTope, mensual } = leerTope(texto);
    if (descuento > 0) {
      (grupos[p.con] ||= []).push({
        porcentaje: p.porcentaje, cuenta: p.cuenta, tope, sinTope, mensual, compraMinima, despues: p.despues,
        ahorro: Math.min(descuento, tope || Infinity),
        llegaAlTope: Boolean(tope) && descuento >= tope,
        afuera: compras.length - entran.length
      });
    }
  });

  const mejor = Object.entries(grupos)
    .map(([con, todas]) => {
      const orden = todas.sort((a, b) => a.ahorro - b.ahorro);
      const porcentajes = orden.map(p => p.porcentaje);
      return { ...orden[0], con, porCuenta: dependeDeLaCuenta(orden), porcentajes: [Math.min(...porcentajes), Math.max(...porcentajes)] };
    })
    .sort((a, b) => b.ahorro - a.ahorro)[0];
  return mejor ? { ...mejor, total: total - mejor.ahorro } : null;
}
