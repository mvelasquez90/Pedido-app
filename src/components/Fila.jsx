import Icono from "./Icono";
import estilos from "./Pantalla.module.css";

// Renglón de menú. Con `activo` es un interruptor.
export default function Fila({ icono, texto, detalle, activo, peligro, alTocar }) {
  const interruptor = activo !== undefined;
  return (
    <button
      className={`${estilos.fila} ${peligro ? estilos.peligro : ""}`}
      onClick={alTocar}
      {...(interruptor && { role: "switch", "aria-checked": activo })}
    >
      <Icono nombre={icono} />
      <span>{texto}{detalle && <small>{detalle}</small>}</span>
      {interruptor && <span className={estilos.llave} />}
    </button>
  );
}
