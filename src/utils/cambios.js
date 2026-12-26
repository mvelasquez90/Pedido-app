import { CATEGORIAS } from "./lista";

// Cómo se nombra a alguien del hogar. Sin nombre, el comienzo de su correo.
export const nombrePersona = (nombres, correo) => nombres[correo] || correo.split("@")[0];

// Las cantidades que cambiaron: ["Leche: de 6 a 4"].
export function describirCantidades(antes, despues) {
  return antes.flatMap((item, i) => (
    item.cantidad === despues[i].cantidad ? [] : [`${item.producto}: de ${item.cantidad} a ${despues[i].cantidad}`]
  ));
}

const nombreCategoria = id => CATEGORIAS.find(c => c.id === id)?.nombre || id;

// Qué se hizo, para leer después del nombre de la persona: "editó Leche".
const DESCRIPCIONES = {
  agregar: c => `agregó ${c.producto} al catálogo`,
  editar: c => `editó ${c.producto}: ${[
    c.nombre && `ahora se llama ${c.nombre}`,
    c.categoria && `pasó a ${nombreCategoria(c.categoria)}`
  ].filter(Boolean).join(" y ")}`,
  borrar: c => `borró ${c.producto} del catálogo`,
  marcas: c => `cambió las marcas de ${c.productos.join(", ")}`,
  cantidades: c => `cambió cantidades en la lista de ${c.lista}: ${c.productos.join(", ")}`,
  borrarLista: c => `borró la lista de ${c.lista}`,
  borrarListas: c => `borró todas las listas guardadas (${c.cuantas})`
};

export const describirCambio = cambio => DESCRIPCIONES[cambio.accion]?.(cambio) || "hizo un cambio";
