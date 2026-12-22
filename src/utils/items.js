// Los productos cargados en "Otros" usan `nombre`; las listas usan `producto`.
// Hay listas viejas guardadas con `nombre`, por eso también se aplica al leer.
export function normalizarItem({ nombre, ...item }) {
  return {
    ...item,
    producto: item.producto || nombre || "",
    cantidad: item.cantidad || 1,
    comentario: item.comentario || ""
  };
}
