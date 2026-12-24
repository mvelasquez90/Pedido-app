import { precioPorMedida } from "./comparador";
import { medidaComparable } from "./medidas";

// La web se lee solo para esta sucursal: 13 de Diciembre 150.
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
export function usaSucursalPlus({ supermercados: { anonima } }) {
  return anonima.uso !== "no" && (!anonima.sucursales.length || anonima.sucursales.includes(SUCURSAL_PLUS));
}

export function usaPlus(opciones) {
  return usaSucursalPlus(opciones) && opciones.supermercados.anonima.socio;
}

// Suma las ofertas 3x2 y 6x5 de esa sucursal. Se leen cada día y valen solo ese día.
export function catalogoConOfertas(catalogo, plus) {
  if (!catalogo || !plus?.porCantidad.size) return catalogo;
  return {
    ...catalogo,
    precioEn(producto, sucursal) {
      const oficial = catalogo.precioEn(producto, sucursal);
      const dato = oficial && sucursal === SUCURSAL_PLUS && !producto.porPeso && plus.porCantidad.get(producto.ean);
      if (!dato) return oficial;

      const [precio, minimo] = dato;
      const promo = { precio, minimo, texto: "", diaria: true, desde: plus.fecha, hasta: plus.fecha };
      return { ...oficial, promos: [...(oficial.promos || []), promo] };
    }
  };
}

// Suma el precio PLUS al de La Anónima. Solo cuenta para elegir el más barato si se capturó
// hoy y vale llevando uno; si no, queda como dato. El precio oficial se conserva en `sinPlus`.
export function sumarPlus(precios, producto, plus, hoy) {
  const dato = plus?.productos.get(producto.ean);
  const dias = plus ? Math.round((Date.parse(hoy) - Date.parse(plus.fecha)) / 86400000) : 0;
  // ✅ lo que se vende por peso tiene el precio de 1 kilo: no se puede comparar así
  if (!dato || producto.porPeso || dias > DIAS_A_LA_VISTA) return precios;

  const [precio, minimo, base] = dato;
  const verificado = dias === 0;
  const oficial = precios.find(p => p.cadena === "anonima");
  // ✅ la web lo tiene hoy, aunque el archivo oficial no lo informe
  const actual = oficial || (verificado && { cadena: "anonima", sucursal: SUCURSAL_PLUS, medida: medidaComparable(producto), total: base });
  if (!actual) return precios;
  // ✅ otra sucursal puede tener una oferta mejor que el PLUS de esta
  if (precio >= actual.total) return precios;

  const datosPlus = { precio, minimo, verificado, fecha: plus.fecha, descuento: Math.round((1 - precio / base) * 100) };
  const cuenta = verificado && minimo === 1;
  const total = cuenta ? precio : actual.total;
  const nuevo = {
    ...actual,
    total,
    precioPorMedida: precioPorMedida({ ...actual, total }, 1),
    plus: datosPlus,
    ...(cuenta && { sinPlus: actual.total, promo: null, conMas: null, varia: false, soloAhi: false, sucursal: SUCURSAL_PLUS })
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
      const dato = sucursal === SUCURSAL_PLUS && !producto.porPeso && plus.productos.get(producto.ean);
      if (!dato) return oficial;

      const [precio, minimo, base] = dato;
      const promo = { precio, minimo, texto: "PLUS", plus: true, desde: plus.fecha, hasta: plus.fecha };
      return { ...(oficial || { lista: base }), promos: [...(oficial?.promos || []), promo] };
    }
  };
}
