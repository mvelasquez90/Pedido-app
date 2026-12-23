import { normalizarNombre } from "./similares";

export const CATEGORIAS = [
  { id: "alimentos", nombre: "Alimentos" },
  { id: "limpieza", nombre: "Limpieza" },
  { id: "otros", nombre: "Otros" }
];

export function categoriaDe({ categoria } = {}) {
  return CATEGORIAS.some(c => c.id === categoria) ? categoria : "otros";
}

// Lo que se ve en la lista, por categoría y en orden alfabético: el catálogo y lo escrito
// a mano. `filtro`: "todos", "elegidos" o una categoría; al buscar, se mira en todas.
export function armarGrupos({ productos, datos, otros, texto, filtro }) {
  const palabras = normalizarNombre(texto).split(" ").filter(Boolean);
  const filas = [
    ...productos.map(producto => ({
      clave: producto.id,
      nombre: producto.nombre || "",
      categoria: categoriaDe(producto),
      elegido: Boolean(datos[producto.id]?.checked),
      cantidad: datos[producto.id]?.cantidad ?? 1,
      comentario: datos[producto.id]?.comentario || "",
      producto
    })),
    ...otros.map((otro, i) => ({
      clave: `otro-${i}`,
      nombre: otro.nombre || "",
      categoria: categoriaDe(otro),
      elegido: true,
      cantidad: otro.cantidad ?? 1,
      comentario: otro.comentario || "",
      otro
    }))
  ].filter(f => {
    if (palabras.length) {
      const nombre = normalizarNombre(f.nombre);
      return palabras.every(p => nombre.includes(p));
    }
    if (filtro === "elegidos") return f.elegido;
    return filtro === "todos" || f.categoria === filtro;
  });

  return CATEGORIAS
    .map(c => ({
      ...c,
      filas: filas
        .filter(f => f.categoria === c.id)
        .sort((a, b) => a.nombre.localeCompare(b.nombre, "es", { sensitivity: "base" }))
    }))
    .filter(c => c.filas.length);
}
