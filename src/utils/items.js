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

export function compararPorProducto(a, b) {
  return a.producto.localeCompare(b.producto, "es", { sensitivity: "base" });
}

// `fecha` llega como Timestamp de Firestore; las listas sin fecha van al final.
function milisegundos(fecha) {
  if (!fecha) return 0;
  return fecha.toMillis ? fecha.toMillis() : new Date(fecha).getTime() || 0;
}

export function compararMasRecientes(a, b) {
  return milisegundos(b.fecha) - milisegundos(a.fecha);
}

export function formatearItem({ producto, cantidad, comentario }) {
  const linea = `- ${producto} x${cantidad}`;
  return comentario?.trim() ? `${linea} (${comentario})` : linea;
}
