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

const HORAS_POR_TURNO = 3;

// Turno de actualización de las promociones: "2026-12-24T06", y cambia a las 6, 9, 12...
export function turnoActual(ahora = new Date()) {
  const hora = Math.floor(ahora.getHours() / HORAS_POR_TURNO) * HORAS_POR_TURNO;
  return `${ahora.toLocaleDateString("sv")}T${String(hora).padStart(2, "0")}`;
}

// Hoy y los seis días siguientes: { fecha: "2026-12-23", texto: "miércoles 23/12" }.
export function proximosDias() {
  return Array.from({ length: 7 }, (_, i) => {
    const dia = new Date();
    dia.setDate(dia.getDate() + i);
    const texto = `${dia.toLocaleDateString("es-AR", { weekday: "long" })} ${dia.getDate()}/${dia.getMonth() + 1}`;
    return { fecha: dia.toLocaleDateString("sv"), texto: i ? texto : `hoy, ${texto}` };
  });
}
