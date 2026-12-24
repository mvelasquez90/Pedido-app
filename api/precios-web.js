// Precios y disponibilidad en la web de los supermercados que usan VTEX, con las
// ofertas exclusivas de la web. Solo consulta datos públicos: no usa claves ni cuentas.
//
//   /api/precios-web?cadena=carrefour&cp=9000&items=7790272001029:2,7790387015317:1
import { CODIGOS_WEB } from "../src/data/codigos-web.js";

// `vendedor`: en Jumbo la sucursal se elige así, y no por el código postal.
// `probar`: MasOnline no avisa sus ofertas por cantidad, así que se prueba con esas cantidades.
const TIENDAS = {
  carrefour: { url: "https://www.carrefour.com.ar", canal: 1 },
  masonline: { url: "https://www.masonline.com.ar", canal: 1, probar: [2, 3, 4] },
  jumbo: { url: "https://www.jumbo.com.ar", canal: 32, vendedor: "jumboargentinaj5277comodoro" }
};
// Así nombra Carrefour las ofertas que exigen estar registrado en Mi Carrefour.
const DE_SOCIO = /\bmi c(rf|arrefour)\b/i;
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
    return factor > 0 && factor < 1 ? [{ minimo, factor, socio: DE_SOCIO.test(nombre) }] : [];
  });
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
    // Lo que se vende por peso o por pack tiene otra unidad: no se puede comparar.
    if (eans.includes(i.ean) && i.unitMultiplier === 1 && !codigos.has(i.ean)) {
      codigos.set(i.ean, {
        sku: i.itemId,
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

// Simula la compra: no crea ningún carrito.
function simular({ url, canal }, cp, codigos, items) {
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
      country: "ARG"
    })
  });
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
      const beneficios = simulacion.ratesAndBenefitsData?.rateAndBenefitsIdentifiers || [];
      menores.forEach(({ ean, cantidad: pedida }, n) => {
        const etiquetas = (simulacion.items || [])
          .filter(s => s.requestIndex === n && s.availability === "available")
          .flatMap(s => s.priceTags || []);
        const nombres = beneficios.filter(b => etiquetas.some(t => t.name.includes(b.id))).map(b => b.name);
        const nuevas = leerOfertas(nombres).filter(o => o.minimo === cantidad && o.minimo > pedida);
        if (nuevas.length) (halladas[ean] ||= []).push(...nuevas);
      });
    } catch (error) {
      // ✅ sin este dato, los precios siguen sirviendo
      console.error("ofertas por cantidad", error.message);
    }
  }));
  return halladas;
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

  const [simulacion, porCantidad] = await Promise.all([
    simular(tienda, cp, codigos, hallados),
    probarCantidades(tienda, cp, codigos, hallados)
  ]);

  const deSocio = (simulacion.ratesAndBenefitsData?.rateAndBenefitsIdentifiers || [])
    .filter(b => DE_SOCIO.test(b.name))
    .map(b => b.id);

  hallados.forEach((pedido, n) => {
    // ✅ con "2do al 70%" y 3 unidades, la web responde en dos partes: 2 con oferta y 1 sin
    const partes = (simulacion.items || []).filter(s => s.requestIndex === n);
    const cantidad = partes.reduce((t, s) => t + s.quantity, 0);
    if (cantidad !== pedido.cantidad || partes.some(s => s.availability !== "available")) return;

    const total = partes.reduce((t, s) => t + (s.priceDefinition?.total ?? s.sellingPrice * s.quantity), 0) / 100;
    if (!(total > 0)) return;

    // Lo que descuentan las ofertas para socios: sin el programa, se paga de más.
    const descuentoSocio = partes
      .flatMap(s => s.priceTags || [])
      .filter(t => deSocio.some(id => t.name.includes(id)))
      .reduce((t, { value }) => t - value, 0) / 100;
    const { sku, vendedor, ofertas: avisadas } = codigos.get(pedido.ean);
    const ofertas = [...avisadas, ...(porCantidad[pedido.ean] || [])];
    precios[pedido.ean] = {
      disponible: true,
      total,
      lista: leerLista(partes[0]),
      sku,
      vendedor,
      ...(descuentoSocio > 0 && { descuentoSocio }),
      ...(ofertas.length && {
        ofertas: ofertas.map(({ minimo, factor, socio }) => ({ minimo, precio: partes[0].price * factor / 100, socio }))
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
