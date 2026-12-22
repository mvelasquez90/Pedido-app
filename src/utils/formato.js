import ciudades from "../data/ciudades.json";

export const POR_MEDIDA = { g: "kilo", ml: "litro", m: "metro", paños: "paño", u: "unidad" };

export function pesos(valor) {
  return `$${Math.round(valor).toLocaleString("es-AR")}`;
}

export function fechaCorta(iso) {
  const [anio, mes, dia] = iso.split("-");
  return `${dia}/${mes}/${anio}`;
}

export function porMedida({ valor, unidad }) {
  return `${pesos(valor)} por ${POR_MEDIDA[unidad]}`;
}

export function describirSucursal(id) {
  const sucursal = ciudades.flatMap(c => c.sucursales).find(s => s.id === id);
  if (!sucursal) return "";
  return sucursal.nombre ? `${sucursal.direccion} (${sucursal.nombre})` : sucursal.direccion;
}
