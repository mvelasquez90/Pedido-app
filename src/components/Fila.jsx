import Icono from "./Icono";
import estilos from "./Pantalla.module.css";

// Renglón de menú. Con `activo` es un interruptor. `guia`: con qué nombre lo busca el paseo.
export default function Fila({ icono, texto, detalle, activo, peligro, guia, alTocar }) {
  const interruptor = activo !== undefined;
  return (
    <button
      data-guia={guia}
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
