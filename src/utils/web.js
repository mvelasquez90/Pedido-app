import { normalizarNombre } from "./similares";

// Supermercados con precios web (api/precios-web.js).
export const CON_WEB = ["carrefour", "masonline", "jumbo"];

// Los que permiten cargar el carrito con un enlace.
export const CON_CARRITO = {
  carrefour: "https://www.carrefour.com.ar/checkout/cart/add?sc=1",
  masonline: "https://www.masonline.com.ar/checkout/cart/add?sc=1"
};

// Jumbo no lo permite: el enlace lleva el pedido y lo carga un favorito (utils/favorito.js).
export const CON_FAVORITO = { jumbo: "https://www.jumbo.com.ar/#pedido=32" };

const MAX_POR_PEDIDO = 50;
const MAX_FIAMBRES = 8;

export function claveWeb(cadena, ean, cantidad) {
  return `${cadena}|${ean}|${cantidad}`;
}

// Código de un producto en la web de una cadena; null si no se puede saber.
// Lo que se vende por peso se guarda como `cadena-código`: Carrefour usa el mismo en su web, y
// Jumbo informa uno interno que va adentro del código de barras: 0000000970129 -> 2597012000008.
export function codigoWeb(cadena, ean) {
  if (/^\d{8,14}$/.test(ean || "")) return ean;
  const [, propia, codigo] = ean?.match(/^(\w+)-(\d{8,14})$/) || [];
  if (propia !== cadena) return null;
  if (cadena === "carrefour") return codigo;
  const interno = Number(codigo);
  if (cadena !== "jumbo" || interno < 100000 || interno > 999999) return null;

  const base = `25${String(interno).slice(0, 5)}00000`;
  const suma = [...base].reduce((t, n, i) => t + n * (i % 2 ? 3 : 1), 0);
  return `${base}${(10 - suma % 10) % 10}`;
}

// Pedidos para una cadena: en cada uno va una sola opción de cada producto, como en un
// carrito real. Si fueran juntas, se activarían ofertas por llevar varias.
// `conPeso`, en un renglón: también lo que se vende por peso, si esa web usa el mismo código.
export function armarPedidos(cadena, renglones, catalogo) {
  const sucursales = catalogo.sucursales.filter(s => s.cadena === cadena).map(s => s.id);
  const buscar = (ean, conPeso) => {
    const producto = codigoWeb(cadena, ean) && catalogo.porEan.get(ean);
    // ✅ por peso, un código sin cadena es de MasOnline
    const propio = producto?.porPeso && (cadena === "masonline" || ean.startsWith(`${cadena}-`));
    return producto && (!producto.porPeso || (conPeso && propio)) ? producto : null;
  };
  const precioDe = (ean, conPeso) => {
    const producto = buscar(ean, conPeso);
    const precios = sucursales.map(id => catalogo.precioEn(producto, id)?.lista).filter(Boolean);
    return precios.length ? Math.min(...precios) / (producto.medida?.[0] || 1) : null;
  };

  const pedidos = [];
  renglones.filter(r => r.cantidad > 0).forEach(r => {
    const candidatas = [...r.opciones, r.fijada?.opcion]
      // ✅ también lo que ese supermercado no informa: su web puede tenerlo
      .filter(o => buscar(o?.ean, r.conPeso))
      .map(o => ({ ean: o.ean, precio: precioDe(o.ean, r.conPeso) }));
    // ✅ de los fiambres hay decenas: alcanza con los más baratos por kilo
    const elegidas = r.tipo
      ? candidatas.filter(o => o.precio !== null).sort((a, b) => a.precio - b.precio).slice(0, MAX_FIAMBRES)
      : candidatas;

    [...new Set(elegidas.map(o => o.ean))].forEach(ean => {
      if (pedidos.some(p => p.some(i => i.ean === ean && i.cantidad === r.cantidad))) return;
      let destino = pedidos.find(p =>
        p.length < MAX_POR_PEDIDO && !p.some(i => i.ean === ean || i.renglon === r.clave)
      );
      if (!destino) pedidos.push(destino = []);
      destino.push({ ean, cantidad: r.cantidad, renglon: r.clave });
    });
  });
  return pedidos;
}

// Productos de una compra que se pueden cargar en el carrito, con el enlace que los
// agrega, y los que hay que buscar a mano.
export function armarCarrito(cadena, compras, web) {
  const cantidades = new Map();
  const faltan = [];

  compras.forEach(c => {
    const dato = web[claveWeb(cadena, c.opcion.ean, c.cantidad)];
    if (!dato?.disponible) {
      faltan.push(c);
      return;
    }
    const previa = cantidades.get(dato.sku);
    cantidades.set(dato.sku, { vendedor: dato.vendedor, cantidad: (previa?.cantidad || 0) + c.cantidad });
  });

  const productos = [...cantidades];
  const armarEnlace = () => {
    if (CON_FAVORITO[cadena]) {
      const [, { vendedor }] = productos[0];
      return `${CON_FAVORITO[cadena]}/${vendedor}/${productos.map(([sku, p]) => `${sku}:${p.cantidad}`).join(",")}`;
    }
    return `${CON_CARRITO[cadena]}&${productos.map(([sku, { vendedor, cantidad }]) =>
      `sku=${encodeURIComponent(sku)}&qty=${cantidad}&seller=${encodeURIComponent(vendedor)}`
    ).join("&")}`;
  };
  return {
    enlace: productos.length ? armarEnlace() : null,
    listos: compras.length - faltan.length,
    faltan
  };
}

// Sin carrito automático: se abre la búsqueda de cada producto en el navegador.
export const CON_BUSCADOR = {
  anonima: texto => `https://www.laanonima.com.ar/buscar/${texto}`,
  jumbo: texto => `https://www.jumbo.com.ar/${texto}?_q=${texto}&map=ft`
};

// Lo mismo, para un producto suelto: también la Coope, donde se compra poco por la web.
const CON_BUSCADOR_SUELTO = {
  ...CON_BUSCADOR,
  cooperativa: texto => `https://www.lacoopeencasa.coop/listado/busqueda-avanzada/${texto}`
};

// Pocas palabras y la marca: "ACEITE DE GIRASOL, COCINERO, 1500 cm3" -> "aceite girasol cocinero".
// Los nombres oficiales tienen abreviaturas ("liq.", "c/palo") que un buscador no entiende.
export function textoBusqueda({ ean, nombre }, marca = "") {
  // ✅ el código de barras lleva al producto exacto; lo que se vende por peso no tiene
  if (/^\d{8,14}$/.test(ean || "")) return ean;

  const deMarca = normalizarNombre(marca).split(" ").filter(Boolean);
  const palabras = nombre
    .split(/[\s,]+/)
    .filter(p => !/[./\d]/.test(p))
    .map(normalizarNombre)
    .filter(p => p.length > 3 && !p.includes(" ") && !deMarca.includes(p));
  return [...new Set(palabras)].slice(0, deMarca.length ? 2 : 3).concat(deMarca).join(" ")
    || normalizarNombre(nombre);
}

export function enlaceBusqueda(cadena, opcion, marca) {
  return CON_BUSCADOR_SUELTO[cadena](encodeURIComponent(textoBusqueda(opcion, marca)));
}
