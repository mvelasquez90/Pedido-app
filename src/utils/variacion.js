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

const enMeses = mes => Number(mes.slice(0, 4)) * 12 + Number(mes.slice(5));
const MESES_POR_PUNTA = 3;

// Lo mismo con lo que se pagó en cada compra (`pagados`, services/registro.js). Casi nada se compra todos los
// meses: cada producto va de su primera a su última compra, siempre en el mismo supermercado. El total compara
// los primeros meses del período (`meses`, hasta 3) con los últimos.
export function variacionPagada(registros) {
  const compras = {};
  registros.forEach(({ mes, precios }) => Object.entries(precios).forEach(([ean, [nombre, cadenas]]) =>
    Object.entries(cadenas).forEach(([cadena, precio]) => {
      (compras[`${ean}|${cadena}`] ||= []).push({ ean, nombre, cadena, mes, precio });
    })
  ));
  const comparar = (primera, ultima) => {
    if (!primera || !ultima || primera.mes === ultima.mes) return [];
    const veces = ultima.precio / primera.precio;
    if (veces > CAMBIO_MAXIMO || veces < 1 / CAMBIO_MAXIMO) return [];
    return [{
      ean: ultima.ean, nombre: ultima.nombre, cadena: ultima.cadena, desde: primera.precio, hasta: ultima.precio,
      mesDesde: primera.mes, mesHasta: ultima.mes, porcentaje: (veces - 1) * 100
    }];
  };

  // ✅ de un producto que se compró en varios supermercados, el que cubre más tiempo
  const porEan = new Map();
  Object.values(compras).flatMap(c => comparar(c[0], c.at(-1))).forEach(p => {
    const otro = porEan.get(p.ean);
    const largo = x => enMeses(x.mesHasta) - enMeses(x.mesDesde);
    if (!otro || largo(p) > largo(otro)) porEan.set(p.ean, p);
  });

  const inicio = enMeses(registros[0].mes);
  const fin = enMeses(registros.at(-1).mes);
  const meses = Math.min(MESES_POR_PUNTA, Math.floor((fin - inicio + 1) / 2));
  const puntas = Object.values(compras).flatMap(c =>
    comparar(c.find(x => enMeses(x.mes) < inicio + meses), c.findLast(x => enMeses(x.mes) > fin - meses))
  );
  return {
    productos: [...porEan.values()].sort((a, b) => b.porcentaje - a.porcentaje),
    porcentaje: puntas.length ? (suma(puntas.map(p => p.hasta)) / suma(puntas.map(p => p.desde)) - 1) * 100 : null,
    comparados: puntas.length,
    meses
  };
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
