import { fechaCorta } from "../utils/formato";
import estilos from "./Detalle.module.css";

// Aclara de cuándo son los precios PLUS, y que pueden faltar.
export default function EstadoPlus({ plus, hoy }) {
  if (plus === undefined) return null;
  return (
    <p className={`${estilos.texto} ${estilos.separado}`}>
      {!plus ? "Todavía no hay precios PLUS cargados." : (
        <>
          {plus.fecha === hoy
            ? "Precios PLUS de hoy."
            : `Precios PLUS sin verificar: son del ${fechaCorta(plus.fecha)} y no se usan para elegir el más barato.`}
          {plus.faltanCodigos && " Faltan algunos productos: si uno no dice PLUS, revisalo en la web de La Anónima."}
        </>
      )}
    </p>
  );
}
