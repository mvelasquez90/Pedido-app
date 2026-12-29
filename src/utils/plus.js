import { precioPorMedida } from "./comparador";
import { medidaComparable } from "./medidas";

// La web se lee solo para esta sucursal: 13 de Diciembre 150. Su precio común vale solo ahí;
// PLUS y las ofertas 3x2 y 6x5 se aplican en todas (informado por el usuario el 28/12/2026).
export const SUCURSAL_PLUS = "anonima-1-021";
const DIAS_A_LA_VISTA = 3;

// `hogar/plus`: { fecha, capturado, conPlus, conCodigo, productos }, con `productos` en JSON:
// { [ean]: [precio PLUS, cantidad mínima, precio sin PLUS] }. `porCantidad`, igual, tiene las
// ofertas 3x2 y 6x5, que valen para todos y no figuran en los precios oficiales.
export function leerPlus(guardado) {
  if (!guardado) return null;
  const { fecha, capturado, conPlus, conCodigo, productos, porCantidad = "{}" } = guardado;
  return { fecha, capturado, faltanCodigos: conCodigo < conPlus, productos: new Map(Object.entries(JSON.parse(productos))), porCantidad: new Map(Object.entries(JSON.parse(porCantidad))) };
}

// Si se compra en la sucursal que se lee de la web.
function usaSucursalPlus({ supermercados: { anonima } }) {
  return anonima.uso !== "no" && (!anonima.sucursales.length || anonima.sucursales.includes(SUCURSAL_PLUS));
}

export function usaPlus({ supermercados: { anonima } }) {
  return anonima.uso !== "no" && Boolean(anonima.socio);
}

// Si hace falta traer lo que se lee de la web: las 3x2 valen también sin ser socio.
export function necesitaPlus({ supermercados: { anonima } }) {
  return anonima.uso !== "no";
}

// Pone el precio común leído hoy en la web de esa sucursal, que es el mismo que informa en los
// oficiales (visto el 26/12/2026) pero sin atraso, y suma en todas las ofertas 3x2 y 6x5. Vale solo ese día.
export function catalogoConOfertas(catalogo, plus, hoy) {
  if (!catalogo || plus?.fecha !== hoy) return catalogo;
  return {
    ...catalogo,
    precioEn(producto, sucursal) {
      const oficial = catalogo.precioEn(producto, sucursal);
      if (!sucursal.startsWith("anonima-") || producto.porPeso) return oficial;
      const porCantidad = plus.porCantidad.get(producto.ean);
      const oferta = porCantidad && { precio: porCantidad[0], minimo: porCantidad[1], texto: "", diaria: true, desde: hoy, hasta: hoy };
      if (sucursal !== SUCURSAL_PLUS) return oficial && oferta ? { ...oficial, promos: [...(oficial.promos || []), oferta] } : oficial;

      const lista = (porCantidad || plus.productos.get(producto.ean))?.[2];
      if (!lista) return oficial;

      // ✅ el de hoy ya trae el descuento de llevar uno: del oficial quedan solo las ofertas por cantidad
      const promos = (oficial?.promos || []).filter(p => p.minimo > 1);
      if (oferta) promos.push(oferta);
      return { ...oficial, lista, promos, deHoy: true };
    }
  };
}

// Si puede tener un precio PLUS que todavía no conocemos, por no tener su código de barras.
export function faltaPlus({ ean, porPeso }, plus, hoy) {
  return Boolean(plus?.faltanCodigos) && plus.fecha === hoy && !porPeso
    && !plus.productos.has(ean) && !plus.porCantidad.has(ean);
}

// Lo que saldría esa cantidad con el precio PLUS capturado hoy; null si no se conoce o no alcanza la cantidad mínima.
export function totalConPlus(producto, plus, hoy, cantidad) {
  const dato = plus?.fecha === hoy && !producto.porPeso && plus.productos.get(producto.ean);
  if (!dato || dato[1] > cantidad) return null;
  const [precio, minimo, base] = dato;
  // ✅ con "llevando 2" y 3 unidades, la que no completa el par va sin PLUS
  const sinPar = cantidad % minimo;
  return (cantidad - sinPar) * precio + sinPar * base;
}

// Suma el precio PLUS al de La Anónima, por `cantidad` unidades. Solo cuenta para elegir el más
// barato si se capturó hoy y vale llevando esa cantidad; si no, queda como dato. El precio oficial se conserva en `sinPlus`.
export function sumarPlus(precios, producto, plus, hoy, opciones, cantidad = 1) {
  const dato = plus?.productos.get(producto.ean);
  const dias = plus ? Math.round((Date.parse(hoy) - Date.parse(plus.fecha)) / 86400000) : 0;
  // ✅ lo que se vende por peso tiene el precio de 1 kilo: no se puede comparar así
  if (!dato || producto.porPeso || dias > DIAS_A_LA_VISTA) return precios;

  const [precio, minimo, base] = dato;
  const verificado = dias === 0;
  const oficial = precios.find(p => p.cadena === "anonima");
  // ✅ la web lo tiene hoy, aunque el archivo oficial no lo informe. En otra sucursal no se sabe si está
  const actual = oficial || (verificado && usaSucursalPlus(opciones) && { cadena: "anonima", sucursal: SUCURSAL_PLUS, medida: medidaComparable(producto), total: base * cantidad });
  if (!actual) return precios;
  // ✅ una oferta para todos puede ser mejor que el PLUS
  if (precio * cantidad >= actual.total) return precios;

  const datosPlus = { precio, minimo, verificado, fecha: plus.fecha, descuento: Math.round((1 - precio / base) * 100) };
  const conPlus = totalConPlus(producto, plus, hoy, cantidad);
  const cuenta = conPlus !== null && conPlus < actual.total;
  const total = cuenta ? conPlus : actual.total;
  const nuevo = {
    ...actual,
    total,
    precioPorMedida: precioPorMedida({ ...actual, total }, cantidad),
    plus: datosPlus,
    ...(cuenta && { sinPlus: actual.total, promo: null, conMas: null, varia: false, soloAhi: false })
  };
  return [...precios.filter(p => p !== oficial), nuevo].sort((a, b) => a.total - b.total);
}

// Para el comparador: suma PLUS como una oferta más de La Anónima, que vence el mismo día.
export function catalogoConPlus(catalogo, plus) {
  if (!catalogo || !plus) return catalogo;
  return {
    ...catalogo,
    precioEn(producto, sucursal) {
      const oficial = catalogo.precioEn(producto, sucursal);
      const dato = sucursal.startsWith("anonima-") && !producto.porPeso && plus.productos.get(producto.ean);
      // ✅ si otra sucursal no lo informa, no se sabe si lo tiene
      if (!dato || (!oficial && sucursal !== SUCURSAL_PLUS)) return oficial;

      const [precio, minimo, base] = dato;
      const promo = { precio, minimo, texto: "PLUS", plus: true, desde: plus.fecha, hasta: plus.fecha };
      return { ...(oficial || { lista: base }), promos: [...(oficial?.promos || []), promo] };
    }
  };
}
