// Precios de los productos que compra el hogar, mes a mes, y cuánto cambiaron.
// Cada registro: { mes: "2026-12", fecha, precios: { [ean]: [nombre, { [cadena]: precio de lista }] } }.

// Un cambio más grande suele ser otro producto con el mismo código, o un error de carga.
const CAMBIO_MAXIMO = 3;

// Los que se siguen: comprados antes, con marca guardada o de un carrito. Siempre por código de barras:
// así coinciden la marca y el tamaño.
export function codigosDelHogar(hogar, productos, listas) {
  return [...new Set([
    ...(hogar?.compras || []).map(c => c.ean),
    ...productos.flatMap(p => (p.marcas || []).flatMap(m => (m.opciones || []).map(o => o.ean))),
    ...listas.flatMap(l => (l.items || []).map(i => i.ean))
  ].filter(Boolean))];
}

// El precio de lista de hoy, sin ofertas, en las sucursales que se usan.
export function tomarPrecios(codigos, catalogo, opciones, nombrar) {
  const sucursales = Object.entries(opciones.supermercados).filter(([, s]) => s.uso !== "no").map(([cadena, s]) => {
    const propias = catalogo.sucursales.filter(x => x.cadena === cadena).map(x => x.id);
    const elegidas = propias.filter(id => s.sucursales.includes(id));
    return [cadena, elegidas.length ? elegidas : propias];
  });
  return Object.fromEntries(codigos.flatMap(ean => {
    const producto = catalogo.porEan.get(ean);
    if (!producto || producto.precioDudoso) return [];
    const precios = Object.fromEntries(sucursales.flatMap(([cadena, ids]) => {
      const listas = ids.map(id => catalogo.precioEn(producto, id)?.lista).filter(Boolean);
      return listas.length ? [[cadena, Math.round(Math.min(...listas))]] : [];
    }));
    return Object.keys(precios).length ? [[ean, [nombrar(producto), precios]]] : [];
  }));
}

const suma = lista => lista.reduce((t, n) => t + n, 0);

// Cuánto cambió cada producto entre dos registros. Se comparan solo los supermercados que
// están en los dos: si no, cambiaría por dónde se vende y no por el precio.
function compararProductos(antes, despues) {
  return Object.entries(despues.precios).flatMap(([ean, [nombre, nuevos]]) => {
    const viejos = antes.precios[ean]?.[1];
    const cadenas = viejos ? Object.keys(nuevos).filter(c => viejos[c]) : [];
    if (!cadenas.length) return [];
    const desde = suma(cadenas.map(c => viejos[c])) / cadenas.length;
    const hasta = suma(cadenas.map(c => nuevos[c])) / cadenas.length;
    if (hasta / desde > CAMBIO_MAXIMO || desde / hasta > CAMBIO_MAXIMO) return [];
    return [{ ean, nombre, desde, hasta, porcentaje: (hasta / desde - 1) * 100 }];
  });
}

// Lo que cambió llevar uno de cada producto que está en los dos meses.
export function variacionEntre(antes, despues) {
  const productos = compararProductos(antes, despues).sort((a, b) => b.porcentaje - a.porcentaje);
  if (!productos.length) return { productos, porcentaje: null };
  return { productos, porcentaje: (suma(productos.map(p => p.hasta)) / suma(productos.map(p => p.desde)) - 1) * 100 };
}

// Mes a mes, dentro del período: [{ mes, porcentaje, cantidad }].
export function variacionMensual(registros) {
  return registros.slice(1).map((r, i) => {
    const { productos, porcentaje } = variacionEntre(registros[i], r);
    return { mes: r.mes, desde: registros[i].mes, porcentaje, cantidad: productos.length };
  });
}
