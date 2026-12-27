import { armarPlanes } from "./carrito";
import { ofertasPorSupermercado } from "./comparador";

const nombreDe = r => (r.variedad ? `${r.producto} ${r.variedad}` : r.producto);

// Lo que cuesta cada renglón de una lista en el local de cada supermercado, con la mejor opción de cada uno.
// `factor`: para comparar el mismo tamaño, si en uno conviene el paquete chico y en otro el grande.
export function cotizarLista(renglones, datos) {
  const ofrecer = ofertasPorSupermercado({ ...datos, local: true });
  return renglones.filter(r => r.cantidad > 0).map(r => {
    const ofertas = ofrecer({ ...r, fijada: null, conPeso: true });
    const unidad = ofertas[0]?.unidad;
    const comparables = Boolean(unidad) && ofertas.every(o => o.unidad === unidad);
    const referencia = comparables && ofertas.reduce((a, b) => (b.valor < a.valor ? b : a)).medida[0];
    return {
      // ✅ en cada supermercado puede ser otro producto: hasta elegir dónde ir, se lo identifica por el renglón
      producto: { ean: r.clave, nombre: nombreDe(r) },
      cantidad: r.cantidad,
      valeIr: r.valeIr,
      referencia: comparables ? { unidad, tamano: referencia } : null,
      renglon: r,
      precios: ofertas.map(o => ({
        ...o,
        propio: datos.catalogo.porEan.get(o.opcion.ean),
        factor: comparables ? referencia / o.medida[0] : 1
      }))
    };
  });
}

// Dónde comprar la lista: { uno, varios }, como `armarPlanes()`, con el producto que va en cada supermercado.
// `promosDe(cadena, compras)`: la promo de toda la compra. `unitario(cadena, precio, producto)`: la de uno.
export function planesDeLista(cotizados, { minimo, unitario, descontar }) {
  const conPrecio = cotizados.filter(r => r.precios.length);
  const alReal = plan => ({
    ...plan,
    lugares: plan.lugares.map(l => ({
      ...l,
      compras: l.compras.map(c => ({
        ...c,
        clave: c.ean,
        nombre: c.producto.nombre,
        ean: c.propio.ean,
        producto: c.propio,
        ...(c.propio.porPeso && { pieza: (c.porcion || 1000) / 1000 })
      }))
    }))
  });
  const { uno, varios } = armarPlanes(conPrecio, {
    minimo,
    unitario: (cadena, precio) => unitario(cadena, precio, precio.propio),
    descontar: (cadena, compras) => descontar(cadena, compras.map(c => ({ ...c, producto: c.propio })))
  });
  return { uno: uno.map(alReal), varios: varios.map(alReal) };
}

// Lo mismo comprado por la web, llevado a los mismos tamaños, para saber cuál sale menos.
export function comparableWeb(supermercados, total, cotizados) {
  const referencias = new Map(cotizados.map(r => [r.producto.ean, r.referencia]));
  return total + supermercados.flatMap(s => s.compras).reduce((t, c) => {
    const referencia = referencias.get(c.clave);
    return t + (referencia && c.medida?.[1] === referencia.unidad ? c.total * (referencia.tamano / c.medida[0] - 1) : 0);
  }, 0);
}

// El carrito presencial de un plan. Si dos renglones llevan lo mismo, se suma.
export function carritoDePlan({ lugares }) {
  const carrito = {};
  lugares.forEach(l => l.compras.forEach(c => {
    const previo = carrito[c.ean];
    carrito[c.ean] = previo
      ? { ...previo, cantidad: previo.cantidad + c.cantidad }
      : { cantidad: c.cantidad, cadena: l.cadena, nombre: c.renglon?.producto || c.nombre, ...(c.pieza && { kilos: c.pieza }) };
  }));
  return carrito;
}
