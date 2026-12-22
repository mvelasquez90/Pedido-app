// Precios y disponibilidad en la web de los supermercados que usan VTEX, con las
// ofertas exclusivas de la web. Solo consulta datos públicos: no usa claves ni cuentas.
//
//   /api/precios-web?cadena=carrefour&cp=9000&items=7790272001029:2,7790387015317:1
// `vendedor`: en Jumbo la sucursal se elige así, y no por el código postal.
const TIENDAS = {
  carrefour: { url: "https://www.carrefour.com.ar", canal: 1 },
  masonline: { url: "https://www.masonline.com.ar", canal: 1 },
  jumbo: { url: "https://www.jumbo.com.ar", canal: 32, vendedor: "jumboargentinaj5277comodoro" }
};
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
      codigos.set(i.ean, { sku: i.itemId, vendedor: vendedor || i.sellers[0]?.sellerId || "1" });
    }
  });
  return codigos;
}

export async function consultar(cadena, cp, items) {
  const tienda = TIENDAS[cadena];
  const codigos = await buscarCodigos(tienda, items.map(i => i.ean));
  const precios = Object.fromEntries(items.map(i => [i.ean, { disponible: false }]));
  const hallados = items.filter(i => codigos.has(i.ean));
  if (!hallados.length) return precios;

  // Simula la compra: no crea ningún carrito.
  const simulacion = await pedir(`${tienda.url}/api/checkout/pub/orderForms/simulation?sc=${tienda.canal}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      items: hallados.map(i => ({
        id: codigos.get(i.ean).sku,
        quantity: i.cantidad,
        seller: codigos.get(i.ean).vendedor
      })),
      postalCode: cp,
      country: "ARG"
    })
  });

  (simulacion.items || []).forEach(s => {
    const pedido = hallados[s.requestIndex];
    if (!pedido || s.availability !== "available" || s.quantity !== pedido.cantidad) return;
    const total = (s.priceDefinition?.total ?? s.sellingPrice * s.quantity) / 100;
    if (total > 0) precios[pedido.ean] = { disponible: true, total, ...codigos.get(pedido.ean) };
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
