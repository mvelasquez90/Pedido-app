import { useEffect, useState } from "react";
import { escucharPlus } from "../services/hogar";
import { leerPlus } from "../utils/plus";

// Precios PLUS de La Anónima: undefined mientras carga, null si no hay.
export default function usePlus(activo) {
  const [plus, setPlus] = useState(undefined);

  useEffect(() => {
    if (!activo) return;
    return escucharPlus(guardado => setPlus(leerPlus(guardado)));
  }, [activo]);

  return activo ? plus : null;
}
