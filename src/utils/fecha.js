// En los últimos días del mes ya se arma el pedido del mes siguiente.
const DIAS_MES_SIGUIENTE = 3;

export function obtenerPeriodoLista(fecha = new Date()) {
  const anio = fecha.getFullYear();
  const mes = fecha.getMonth();
  const ultimoDia = new Date(anio, mes + 1, 0).getDate();
  const esMesSiguiente = fecha.getDate() > ultimoDia - DIAS_MES_SIGUIENTE;

  const periodo = new Date(anio, mes + (esMesSiguiente ? 1 : 0), 1);
  return { mes: periodo.getMonth() + 1, anio: periodo.getFullYear() };
}
