// Desde esta hora se buscan los precios del día (scripts/precios/horario.js), en Argentina.
const HORA_PREVISTA = "12:30";
const HORAS_DE_ESPERA = 3;
// A quiénes afecta el atraso: los demás traen el precio de su web, y La Anónima, el de la captura diaria en lo que ya tiene código de barras.
const AFECTADOS = "(solo en Cooperativa Obrera y parte de La Anónima)";
const CADENAS_AFECTADAS = ["cooperativa", "anonima"];
const ZONA = "America/Argentina/Buenos_Aires";

const dia = momento => new Date(momento).toLocaleDateString("sv", { timeZone: ZONA });

function cuando(generado, ahora) {
  const fecha = dia(generado);
  const hora = new Date(generado).toLocaleTimeString("es-AR", { timeZone: ZONA, hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
  if (fecha === dia(ahora)) return `hoy ${hora}`;
  if (fecha === dia(ahora - 86400000)) return `ayer ${hora}`;
  return `el ${diaYMes(fecha)} ${hora}`;
}

function diaYMes(fecha) {
  const [, mes, numero] = fecha.split("-");
  return `${numero}/${mes}`;
}

// `fecha`: de qué día son los precios. `generado`: cuándo se bajaron, si se sabe.
// Hasta la hora prevista, los de ayer son los últimos que existen. El atraso se cuenta
// desde el primer día que falta: si no, cada mediodía volvería a decir "pendiente".
export function estadoPrecios({ fecha, generado }, ahora = Date.now()) {
  const siguiente = Date.parse(`${fecha}T${HORA_PREVISTA}:00-03:00`) + 86400000;

  if (ahora < siguiente) {
    return { nivel: "verde", texto: `Precios actualizados ${generado ? cuando(generado, ahora) : `el ${diaYMes(fecha)}`}` };
  }
  if (ahora - siguiente <= HORAS_DE_ESPERA * 3600000) {
    return { nivel: "amarillo", texto: `Actualización pendiente: precios del ${diaYMes(fecha)} ${AFECTADOS}` };
  }
  return { nivel: "rojo", texto: `Sin actualizar: precios del ${diaYMes(fecha)} ${AFECTADOS}` };
}

// Los supermercados en uso que pueden tener precios de otro día. Vacío si los oficiales están al día.
export function atrasados(catalogo, opciones) {
  if (estadoPrecios(catalogo).nivel === "verde") return [];
  return CADENAS_AFECTADAS.filter(c => opciones.supermercados[c].uso !== "no");
}
