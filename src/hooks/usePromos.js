import { useEffect, useState } from "react";
import { pedirPromos } from "../services/web";
import { CON_PROMOS, localesCoope, promosDeClub, promosEn, promosPara, puedeUsarPromos } from "../utils/bancos";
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
  // ✅ las de MasOnline, siempre: ahí están las de MasClub, para decir cuánto se ahorraría
  const promos = usePromos(CON_PROMOS.filter(c => (activas || c === "masonline") && opciones && opciones.supermercados[c]?.uso !== "no").join());
  const propiasDe = cadena => (activas && Array.isArray(promos[cadena])
    ? promosPara(promos[cadena], { fecha, opciones, locales: localesCoope(opciones.ciudad) })
    : []);
  const deClub = opciones && Array.isArray(promos.masonline)
    ? promosDeClub(promos.masonline, { fecha, opciones, locales: [] }).filter(p => p.lugar !== "local")
    : [];
  return { activas, promos, dias, fecha, setFecha, propiasDe, deClub };
}

// Para Buscar y los carritos: `promosDe(cadena, dia, enElLocal)` da las que se pueden usar; `clubDe(dia, enElLocal)`, las de MasClub.
export function usePromosPorLugar(opciones) {
  const usaPromos = puedeUsarPromos(opciones);
  const conPromos = CON_PROMOS.filter(c => (usaPromos || c === "masonline") && opciones.supermercados[c]?.uso !== "no");
  const promos = usePromos(conPromos.join());
  const locales = localesCoope(opciones.ciudad);
  return {
    usaPromos,
    buscando: conPromos.some(c => !promos[c]),
    sinPromos: CON_PROMOS.filter(c => promos[c] === "fallo"),
    promosDe: (cadena, dia, enElLocal) => (
      usaPromos && Array.isArray(promos[cadena])
        ? promosEn(promosPara(promos[cadena], { fecha: dia, opciones, locales }), enElLocal)
        : []
    ),
    clubDe: (dia, enElLocal) => (
      Array.isArray(promos.masonline)
        ? promosEn(promosDeClub(promos.masonline, { fecha: dia, opciones, locales }), enElLocal)
        : []
    )
  };
}
