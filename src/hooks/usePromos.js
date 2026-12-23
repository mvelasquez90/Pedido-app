import { useEffect, useState } from "react";
import { pedirPromos } from "../services/web";

// Promociones de cada supermercado: { [cadena]: lista, o "fallo" }. Mientras se buscan, no está.
// `cadenas`: separadas por coma, para no volver a pedirlas en cada cambio de pantalla.
export default function usePromos(cadenas) {
  const [promos, setPromos] = useState({});

  useEffect(() => {
    let vigente = true;
    cadenas.split(",").filter(Boolean).forEach(cadena => {
      pedirPromos(cadena)
        .catch(error => {
          console.error(error);
          return "fallo";
        })
        .then(lista => vigente && setPromos(prev => ({ ...prev, [cadena]: lista })));
    });
    return () => { vigente = false; };
  }, [cadenas]);

  return promos;
}
