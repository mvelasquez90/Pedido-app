import { pesos } from "../utils/formato";
import estilos from "./Detalle.module.css";

// "Si tuvieras PLUS, ahorrarías $ 1.200". `ahorro`: lo que da `ahorroConPrograma()`; `donde`, opcional.
export default function SiTuvieras({ ahorro }) {
  return ahorro && (
    <div className={`${estilos.texto} ${estilos.resaltado}`}>
      Si tuvieras <b>{ahorro.programa}</b>, ahorrarías {pesos(ahorro.ahorro)} más{ahorro.donde && `, ${ahorro.donde}`}.
    </div>
  );
}
