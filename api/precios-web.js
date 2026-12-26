// Precios y disponibilidad en la web de los supermercados que usan VTEX, con las
// ofertas exclusivas de la web. Solo consulta datos públicos: no usa claves ni cuentas.
//
//   /api/precios-web?cadena=carrefour&cp=9000&items=7790272001029:2,7790387015317:1
import { CODIGOS_WEB } from "../src/data/codigos-web.js";

// `vendedor`: en Jumbo la sucursal se elige así, y no por el código postal.
// `banco`: medio de pago de la Tarjeta Carrefour, para ver sus ofertas propias.
// `promos`: Jumbo no descuenta sus ofertas en la simulación; las publica aparte.
// `probar`: MasOnline no avisa sus ofertas por cantidad, así que se prueba con esas cantidades.
const TIENDAS = {
  carrefour: { url: "https://www.carrefour.com.ar", canal: 1, banco: "502" },
  masonline: { url: "https://www.masonline.com.ar", canal: 1, probar: [2, 3, 4] },
  jumbo: { url: "https://www.jumbo.com.ar", canal: 32, vendedor: "jumboargentinaj5277comodoro", promos: true }
};
// Así nombra Carrefour las ofertas que exigen estar registrado en Mi Carrefour.
const DE_SOCIO = /\bmi c(rf|arrefour)\b/i;
// Y así, las que exigen pagar con Carrefour Banco.
const DE_BANCO = /tarjeta carrefour|cuenta digital/i;
const EN_UN_PAGO = /en 1 pago/i;
// Y así, Carrefour y Jumbo, las que no valen en sus sucursales. MasOnline no lo aclara.
const EXCLUSIVA = /exclusiv\w*\s+(on ?line|web)|\|\s*e-?commerce/i;
const MAXIMO = 50;
const CODIGOS_POR_PEDIDO = 25;

async function pedir(direccion, opciones) {
  const respuesta = await fetch(direccion, { ...opciones, signal: AbortSignal.timeout(8000) });
  if (!respuesta.ok) throw new Error(`HTTP ${respuesta.status}`);
  return respuesta.json();
}

function leerItems(texto) {
  if (!/^\d{8,14}:\d{1,3}(,\d{8,14}:\d{1,3})*$/.test(texto)) return null;
  const items = texto.split(",").map(i => {
    const [ean, cantidad] = i.split(":");
    return { ean, cantidad: Number(cantidad) };
  });
  const validos = items.every(i => i.cantidad > 0)
    && new Set(items.map(i => i.ean)).size === items.length;
  return validos && items.length <= MAXIMO ? items : null;
}

// Ofertas por llevar varias, leídas del nombre: "PROMO-2do al 70% Mi Crf Max 8 unidades" o "2da al 70%".
// `factor`: qué parte del precio se paga por cada una.
function leerOfertas(nombres) {
  return nombres.flatMap(nombre => {
    const segunda = nombre.match(/\b2d[oa] al (\d{1,2})%/i);
    const porCantidad = nombre.match(/\b(\d)x(\d)\b/i);
    const [minimo, factor] = segunda
      ? [2, 1 - segunda[1] / 200]
      : porCantidad ? [Number(porCantidad[1]), porCantidad[2] / porCantidad[1]] : [];
    return factor > 0 && factor < 1 ? [{ minimo, factor, socio: DE_SOCIO.test(nombre), exclusiva: EXCLUSIVA.test(nombre) }] : [];
  });
}

// Lo que se pesa en el supermercado tiene un código que empieza con 2. La web lo vende por
// pieza ("1,8 kg") y se informa el precio de un kilo.
const DE_BALANZA = /^2\d{12}$/;

function sePuedeComparar({ ean, unitMultiplier, measurementUnit }) {
  return unitMultiplier === 1 || (DE_BALANZA.test(ean) && measurementUnit === "kg" && unitMultiplier > 0);
}

// Código de barras -> código del producto en esa web.
async function buscarCodigos({ url, vendedor }, eans) {
  const pedidos = [];
  for (let i = 0; i < eans.length; i += CODIGOS_POR_PEDIDO) {
    const filtro = eans.slice(i, i + CODIGOS_POR_PEDIDO).map(e => `fq=alternateIds_Ean:${e}`).join("&");
    pedidos.push(pedir(`${url}/api/catalog_system/pub/products/search?${filtro}&_from=0&_to=49`));
  }

  const codigos = new Map();
  (await Promise.all(pedidos)).flat().flatMap(p => p.items).forEach(i => {
    // Lo que se vende por pack tiene otra unidad: no se puede comparar.
    if (eans.includes(i.ean) && sePuedeComparar(i) && !codigos.has(i.ean)) {
      codigos.set(i.ean, {
        sku: i.itemId,
        pieza: DE_BALANZA.test(i.ean) && i.measurementUnit === "kg" ? i.unitMultiplier : null,
        vendedor: vendedor || i.sellers[0]?.sellerId || "1",
        ofertas: leerOfertas((i.sellers[0]?.commertialOffer?.PromotionTeasers || []).map(t => t.Name || ""))
      });
    }
  });
  return codigos;
}

// Precio sin ofertas de una unidad. ✅ Jumbo lo informa sin impuestos y mal escrito: ahí vale el común.
function leerLista({ price, listPrice }) {
  return (listPrice >= price && listPrice < price * 5 ? listPrice : price) / 100;
}

// Simula la compra: no crea ningún carrito. `pago`: código del medio de pago, si importa.
function simular({ url, canal }, cp, codigos, items, pago) {
  return pedir(`${url}/api/checkout/pub/orderForms/simulation?sc=${canal}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      items: items.map(i => ({
        id: codigos.get(i.ean).sku,
        quantity: i.cantidad,
        seller: codigos.get(i.ean).vendedor
      })),
      postalCode: cp,
      country: "ARG",
      ...(pago && {
        paymentData: { payments: [{ paymentSystem: pago, installments: 1, referenceValue: 1000000, value: 1000000 }] }
      })
    })
  });
}

// Partes en que la web divide el producto `n` del pedido, con los descuentos de cada una:
// con "2do al 70%" y 3 unidades, responde 2 con oferta y 1 sin.
function leerPartes(simulacion, n) {
  const beneficios = simulacion.ratesAndBenefitsData?.rateAndBenefitsIdentifiers || [];
  const partes = (simulacion.items || []).filter(s => s.requestIndex === n && s.availability === "available");
  const descuentos = partes.flatMap(s => s.priceTags || []).map(({ name, value }) => ({
    nombre: beneficios.find(b => name.includes(b.id))?.name || "",
    monto: -value / 100
  }));
  return { partes, descuentos };
}

// Lo que cuesta pagando con Carrefour Banco, si tiene una oferta propia: { [ean]: { total, descuentoSocio, descuentoExclusivo } },
// y la que tendría llevando una más, si la cantidad es impar: { [ean]: oferta }.
async function probarBanco(tienda, cp, codigos, items) {
  if (!tienda.banco) return { precios: {}, ofertas: {} };
  const impares = items.filter(i => i.cantidad % 2);
  try {
    const [actual, conUnaMas] = await Promise.all([
      simular(tienda, cp, codigos, items, tienda.banco),
      impares.length
        ? simular(tienda, cp, codigos, impares.map(i => ({ ...i, cantidad: i.cantidad + 1 })), tienda.banco)
        : {}
    ]);

    const precios = Object.fromEntries(items.flatMap(({ ean, cantidad }, n) => {
      const { partes, descuentos } = leerPartes(actual, n);
      if (partes.reduce((t, s) => t + s.quantity, 0) !== cantidad) return [];
      if (!descuentos.some(d => DE_BANCO.test(d.nombre))) return [];
      // ✅ el 10 % por pagar en un pago vale para toda la compra y tiene tope: no se cuenta
      const sumar = lista => lista.reduce((t, d) => t + d.monto, 0);
      const total = partes.reduce((t, s) => t + s.price * s.quantity, 0) / 100
        - sumar(descuentos.filter(d => !EN_UN_PAGO.test(d.nombre)));
      return total > 0 ? [[ean, {
        total,
        descuentoSocio: sumar(descuentos.filter(d => DE_SOCIO.test(d.nombre))),
        descuentoExclusivo: sumar(descuentos.filter(d => EXCLUSIVA.test(d.nombre)))
      }]] : [];
    }));

    const ofertas = Object.fromEntries(impares.flatMap(({ ean, cantidad }, n) => {
      const nombres = leerPartes(conUnaMas, n).descuentos.map(d => d.nombre).filter(nombre => DE_BANCO.test(nombre));
      const [oferta] = leerOfertas(nombres);
      return oferta ? [[ean, { ...oferta, minimo: cantidad + 1, banco: true }]] : [];
    }));
    return { precios, ofertas };
  } catch (error) {
    // ✅ sin este dato, los precios siguen sirviendo
    console.error("ofertas de Carrefour Banco", error.message);
    return { precios: {}, ofertas: {} };
  }
}

// Ofertas por cantidad que se ven recién al llevar más: { [ean]: ofertas }. Se leen del
// nombre, porque en el total se pueden mezclar con las de otro producto del mismo pedido.
async function probarCantidades(tienda, cp, codigos, items) {
  const halladas = {};
  await Promise.all((tienda.probar || []).map(async cantidad => {
    const menores = items.filter(i => i.cantidad < cantidad);
    if (!menores.length) return;
    try {
      const simulacion = await simular(tienda, cp, codigos, menores.map(i => ({ ...i, cantidad })));
      menores.forEach(({ ean, cantidad: pedida }, n) => {
        const nuevas = leerOfertas(leerPartes(simulacion, n).descuentos.map(d => d.nombre))
          .filter(o => o.minimo === cantidad && o.minimo > pedida);
        if (nuevas.length) (halladas[ean] ||= []).push(...nuevas);
      });
    } catch (error) {
      // ✅ sin este dato, los precios siguen sirviendo
      console.error("ofertas por cantidad", error.message);
    }
  }));
  return halladas;
}

// Las de Jumbo Prime vienen en otro grupo, pero por las dudas se descartan también por nombre.
const DE_PRIME = /^PR\b|\bprime\b/i;

// Ofertas generales que Jumbo publica para esa sucursal: { [sku]: oferta }.
async function pedirPromociones({ url, vendedor, promos }, codigos) {
  if (!promos) return {};
  try {
    const { promotions } = await pedir(`${url}/_v/search-promotions`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ seller: vendedor, skus: [...new Set([...codigos.values()].map(c => c.sku))] })
    });
    return promotions?.generic?.promotions || {};
  } catch (error) {
    // ✅ sin este dato, los precios siguen sirviendo
    console.error("ofertas de Jumbo", error.message);
    return {};
  }
}

// Cada cuántas unidades vale una oferta de Jumbo y qué se paga por cada una. Lo que no se
// reconoce no se descuenta. `precio`: el de una unidad, sin ofertas.
export function leerPromocion(promo, precio, ahora = Date.now()) {
  if (!promo || DE_PRIME.test(promo.name) || Object.keys(promo.days || {}).length) return null;
  if (!(Date.parse(promo.start) <= ahora && ahora <= Date.parse(promo.end))) return null;

  const { categoryType: tipo, code = "", value } = promo;
  const [, a, b] = code.match(tipo === "nxm" ? /^(\d+)x(\d+)$/i : /(\d+)\s*%/) || [];
  const [minimo, cadaUna] = {
    percentual: [1, precio * (1 - a / 100)],
    segundo_al: [2, precio * (1 - a / 200)],
    nxm: [Number(a), precio * b / a],
    fixed_price: [1, value],
    llevando_2: [2, value]
  }[tipo] || [];
  return minimo > 0 && cadaUna > 0 && cadaUna < precio ? { minimo, precio: cadaUna } : null;
}

export async function consultar(cadena, cp, items) {
  const tienda = TIENDAS[cadena];
  const alternativos = CODIGOS_WEB[cadena] || {};
  const oficiales = items.map(i => i.ean);
  const codigos = await buscarCodigos(tienda, [...new Set(oficiales.flatMap(e => [e, alternativos[e]].filter(Boolean)))]);
  oficiales.forEach(e => {
    if (!codigos.has(e) && codigos.has(alternativos[e])) codigos.set(e, codigos.get(alternativos[e]));
  });
  const precios = Object.fromEntries(items.map(i => [i.ean, { disponible: false }]));
  const hallados = items.filter(i => codigos.has(i.ean));
  if (!hallados.length) return precios;

  const [simulacion, porCantidad, deBanco, promociones] = await Promise.all([
    simular(tienda, cp, codigos, hallados),
    probarCantidades(tienda, cp, codigos, hallados),
    probarBanco(tienda, cp, codigos, hallados),
    pedirPromociones(tienda, codigos)
  ]);

  const deSocio = (simulacion.ratesAndBenefitsData?.rateAndBenefitsIdentifiers || [])
    .filter(b => DE_SOCIO.test(b.name))
    .map(b => b.id);

  hallados.forEach((pedido, n) => {
    // ✅ con "2do al 70%" y 3 unidades, la web responde en dos partes: 2 con oferta y 1 sin
    const partes = (simulacion.items || []).filter(s => s.requestIndex === n);
    const cantidad = partes.reduce((t, s) => t + s.quantity, 0);
    if (cantidad !== pedido.cantidad || partes.some(s => s.availability !== "available")) return;

    const { pieza } = codigos.get(pedido.ean);
    let total = partes.reduce((t, s) => t + (s.priceDefinition?.total ?? s.sellingPrice * s.quantity), 0) / 100 / (pieza || 1);
    if (!(total > 0)) return;

    // Lo que descuentan las ofertas para socios: sin el programa, se paga de más.
    const descuentoSocio = partes
      .flatMap(s => s.priceTags || [])
      .filter(t => deSocio.some(id => t.name.includes(id)))
      .reduce((t, { value }) => t - value, 0) / 100;
    // Lo que descuentan las ofertas que son solo de la web: en la sucursal se paga de más.
    let descuentoExclusivo = leerPartes(simulacion, n).descuentos
      .filter(d => EXCLUSIVA.test(d.nombre))
      .reduce((t, d) => t + d.monto, 0) / (pieza || 1);
    const { sku, vendedor, ofertas: avisadas } = codigos.get(pedido.ean);
    const ofertas = [...avisadas, ...(porCantidad[pedido.ean] || []), deBanco.ofertas[pedido.ean]].filter(Boolean);
    const conBanco = deBanco.precios[pedido.ean];

    const unidad = partes[0].price / 100;
    const promo = leerPromocion(promociones[sku], unidad);
    // ✅ por peso, no se sabe si el precio fijo es por kilo o por pieza: ahí vale solo el porcentaje
    if (promo && (!pieza || promociones[sku].categoryType === "percentual")) {
      const sueltas = cantidad % promo.minimo;
      const conPromo = (cantidad - sueltas) * promo.precio + sueltas * unidad;
      const exclusiva = EXCLUSIVA.test(promociones[sku].name);
      const sinPromo = total;
      total = Math.min(total, pieza ? total * promo.precio / unidad : conPromo);
      if (exclusiva) descuentoExclusivo += sinPromo - total;
      if (sueltas) ofertas.push({ minimo: cantidad - sueltas + promo.minimo, factor: promo.precio / unidad, socio: false, exclusiva });
    }
    precios[pedido.ean] = {
      disponible: true,
      total,
      lista: leerLista(partes[0]),
      sku,
      vendedor,
      ...(pieza && { pieza }),
      ...(descuentoSocio > 0 && { descuentoSocio }),
      ...(descuentoExclusivo > 0 && { descuentoExclusivo }),
      ...(conBanco && { conBanco }),
      ...(ofertas.length && {
        ofertas: ofertas.map(({ minimo, factor, socio, banco, exclusiva }) => ({
          minimo, precio: partes[0].price * factor / 100, socio, ...(banco && { banco }), ...(exclusiva && { exclusiva })
        }))
      })
    };
  });
  return precios;
}

export default async function handler(req, res) {
  const { cadena, cp, items: texto } = req.query;
  const items = leerItems(String(texto || ""));
  if (!Object.hasOwn(TIENDAS, String(cadena)) || !/^\d{4}$/.test(String(cp)) || !items) {
    return res.status(400).json({ error: "Pedido inválido" });
  }

  try {
    const precios = await consultar(cadena, cp, items);
    // Vercel guarda la respuesta: varias consultas iguales no vuelven a la web del súper.
    res.setHeader("Cache-Control", "public, max-age=300, s-maxage=1800");
    res.status(200).json(precios);
  } catch (error) {
    console.error(cadena, error.message);
    res.status(502).json({ error: "No se pudieron consultar los precios" });
  }
}
