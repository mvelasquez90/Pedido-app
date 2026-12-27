import ciudades from "../data/ciudades.json";

export const POR_MEDIDA = { g: "kilo", ml: "litro", m: "metro", paños: "paño", u: "unidad" };

export const enKilos = kilos => `${kilos.toLocaleString("es-AR", { maximumFractionDigits: 2 })} kg`;
export const juntar = nombres => new Intl.ListFormat("es").format(nombres);
export const PARADAS = { 1: "un solo supermercado", 2: "2 supermercados", 3: "3 supermercados" };
export const cuantos = n => `${n} ${n === 1 ? "producto" : "productos"}`;

export function pesos(valor) {
  return `$${Math.round(valor).toLocaleString("es-AR")}`;
}

// "$1.500 de armado y $3.000 de envío", o nada si no cobra.
export function describirGastos({ armado, envio }) {
  return [armado > 0 && `${pesos(armado)} de armado`, envio > 0 && `${pesos(envio)} de envío`].filter(Boolean).join(" y ");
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
