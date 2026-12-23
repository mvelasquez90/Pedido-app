// En los últimos días del mes ya se arma el pedido del mes siguiente.
const DIAS_MES_SIGUIENTE = 3;

// Días completos desde una fecha "2026-12-21" hasta hoy.
export function diasDesde(fecha, hoy = new Date()) {
  const [anio, mes, dia] = fecha.split("-").map(Number);
  const inicio = new Date(anio, mes - 1, dia);
  const fin = new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate());
  return Math.round((fin - inicio) / 86400000);
}

export function nombreMes(mes) {
  return new Date(2000, mes - 1, 1).toLocaleDateString("es-AR", { month: "long" });
}

export function obtenerPeriodoLista(fecha = new Date()) {
  const anio = fecha.getFullYear();
  const mes = fecha.getMonth();
  const ultimoDia = new Date(anio, mes + 1, 0).getDate();
  const esMesSiguiente = fecha.getDate() > ultimoDia - DIAS_MES_SIGUIENTE;

  const periodo = new Date(anio, mes + (esMesSiguiente ? 1 : 0), 1);
  return { mes: periodo.getMonth() + 1, anio: periodo.getFullYear() };
}
