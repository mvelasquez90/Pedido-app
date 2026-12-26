import { fechaCorta } from "../utils/formato";
import estilos from "./Detalle.module.css";

// Avisa si los precios PLUS no están o son de otro día. Los que faltan se aclaran en cada producto.
export default function EstadoPlus({ plus, hoy }) {
  if (plus === undefined || plus?.fecha === hoy) return null;
  return (
    <p className={`${estilos.texto} ${estilos.separado}`}>
      {plus
        ? `Precios PLUS sin verificar: son del ${fechaCorta(plus.fecha)} y no se usan para elegir el más barato.`
        : "Todavía no hay precios PLUS cargados."}
    </p>
  );
}
