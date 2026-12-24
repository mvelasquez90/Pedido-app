import { useEffect, useState } from "react";
import { pedirPromos } from "../services/web";
import { CON_PROMOS, localesCoope, promosPara, puedeUsarPromos } from "../utils/bancos";
import { proximosDias, turnoActual } from "../utils/fecha";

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

// Las que se pueden usar en los supermercados en uso, según el día elegido.
// `opciones` puede no estar mientras carga.
export function usePromosDelDia(opciones) {
  const [dias] = useState(proximosDias);
  const [fecha, setFecha] = useState(dias[0].fecha);
  const activas = Boolean(opciones) && puedeUsarPromos(opciones);
  const promos = usePromos(CON_PROMOS.filter(c => activas && opciones.supermercados[c]?.uso !== "no").join());
  const propiasDe = cadena => (activas && Array.isArray(promos[cadena])
    ? promosPara(promos[cadena], { fecha, opciones, locales: localesCoope(opciones.ciudad) })
    : []);
  return { activas, promos, dias, fecha, setFecha, propiasDe };
}
