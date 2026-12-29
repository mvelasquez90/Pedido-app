import { nombrePersona } from "./cambios";

// Qué tarjetas, billeteras y programas tiene cada persona del hogar: `tenencias` en `hogar/opciones`,
// { [correo]: { medios, cuentaPatagonia, jubilado, socios } }, con `socios`: supermercados de los que es socia.
// `medios`, `jubilado` y `socio`, en las opciones, son la suma de todos: con eso se calculan los precios.
// `supuesta: true`: lo que estaba marcado antes de anotar de quién era; se le atribuye a quien creó el hogar hasta que lo revise.

export const VACIA = { medios: [], cuentaPatagonia: "", jubilado: false, socios: [] };

export function tenenciaDe({ medios, cuentaPatagonia, jubilado, supermercados }) {
  return { medios, cuentaPatagonia, jubilado, socios: Object.keys(supermercados).filter(c => supermercados[c].socio) };
}

const hayTenencias = tenencias => Object.keys(tenencias || {}).length > 0;

// Las opciones del hogar, con la suma de lo que tiene cada uno.
export function sumarTenencias(opciones) {
  if (!hayTenencias(opciones.tenencias)) return opciones;
  const todas = Object.values(opciones.tenencias);
  return {
    ...opciones,
    medios: [...new Set(todas.flatMap(t => t.medios))],
    jubilado: todas.some(t => t.jubilado),
    supermercados: Object.fromEntries(Object.entries(opciones.supermercados).map(([cadena, s]) => [
      cadena, "socio" in s ? { ...s, socio: todas.some(t => t.socios.includes(cadena)) } : s
    ]))
  };
}

// Lo de cada uno, aunque todavía no se haya anotado de quién es.
export function tenenciasDe(opciones, creador) {
  if (hayTenencias(opciones.tenencias)) return opciones.tenencias;
  const { medios, jubilado, socios, cuentaPatagonia } = tenenciaDe(opciones);
  return medios.length || jubilado || socios.length ? { [creador]: { medios, jubilado, socios, cuentaPatagonia, supuesta: true } } : {};
}

// Las opciones con lo que tiene esa persona, sin tocar lo de los demás.
export function ponerTenencia(opciones, correo, propia, creador) {
  return sumarTenencias({ ...opciones, tenencias: { ...tenenciasDe(opciones, creador), [correo]: propia } });
}

// [{ nombre, medios, cuentaPatagonia, jubilado, socios }]. Sin `nombre` si vive una sola persona o no se sabe de quién es cada una.
// `opciones.nombres`: los del hogar, por correo; lo agrega App.
export function personasDe(opciones) {
  const { tenencias, nombres = {} } = opciones;
  if (!hayTenencias(tenencias)) return [tenenciaDe(opciones)];
  const varias = new Set([...Object.keys(tenencias), ...Object.keys(nombres)]).size > 1;
  return Object.entries(tenencias).map(([correo, t]) => ({ ...t, nombre: varias ? nombrePersona(nombres, correo) : "" }));
}

// "Ana o Luis"
export const nombrarPersonas = personas => new Intl.ListFormat("es", { type: "disjunction" }).format(personas.map(p => p.nombre).filter(Boolean));

// " de Ana o Luis", o nada.
export function deQuien(personas) {
  const nombres = nombrarPersonas(personas);
  return nombres && ` de ${nombres}`;
}

// Cómo se nombran los programas de socios y Carrefour Banco, con quién los tiene: "PLUS de Ana".
export function programasDe(opciones) {
  const personas = personasDe(opciones);
  const socias = cadena => deQuien(personas.filter(p => p.socios.includes(cadena)));
  return {
    plus: `PLUS${socias("anonima")}`,
    miCarrefour: `Mi Carrefour${socias("carrefour")}`,
    banco: `Carrefour Banco${deQuien(personas.filter(p => p.medios.some(m => m === "carrefourCredito" || m === "cuentaDigital")))}`
  };
}

// Qué programa de socios hay que mostrar en la caja para esos precios, o "".
export function programaUsado(compras, programas) {
  if (compras.some(c => c.sinPlus || c.promo?.plus)) return programas.plus;
  return compras.some(c => c.deSocio) ? programas.miCarrefour : "";
}
