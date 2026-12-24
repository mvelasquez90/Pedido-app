import { useEffect, useState } from "react";
import { pedirPromos } from "../services/web";
import { turnoActual } from "../utils/fecha";

// Promociones de cada supermercado: { [cadena]: lista, o "fallo" }. Mientras se buscan, no está.
// `cadenas`: separadas por coma, para no volver a pedirlas en cada cambio de pantalla.
export default function usePromos(cadenas) {
  const [promos, setPromos] = useState({});
  const [turno, setTurno] = useState(turnoActual);

  // ✅ con la app abierta, se piden de nuevo cuando empieza otro turno
  useEffect(() => {
    const reloj = setInterval(() => setTurno(turnoActual()), 60000);
    return () => clearInterval(reloj);
  }, []);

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
  }, [cadenas, turno]);

  return promos;
}
