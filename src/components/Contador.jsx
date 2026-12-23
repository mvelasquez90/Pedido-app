import Icono from "./Icono";
import estilos from "./Detalle.module.css";

export default function Contador({ cantidad, minimo = 0, nombre, cambiar }) {
  return (
    <div className={estilos.contador}>
      <button disabled={cantidad <= minimo} onClick={() => cambiar(cantidad - 1)} aria-label={`Uno menos de ${nombre}`}>
        <Icono nombre="menos" />
      </button>
      <b>{cantidad}</b>
      <button onClick={() => cambiar(cantidad + 1)} aria-label={`Uno más de ${nombre}`}>
        <Icono nombre="mas" />
      </button>
    </div>
  );
}
