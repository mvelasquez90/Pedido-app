import { useEffect, useState } from "react";

const VACIA = { vistas: [], apagada: false };

function leer(clave) {
  try {
    return { ...VACIA, ...JSON.parse(localStorage.getItem(clave)) };
  } catch {
    return VACIA;
  }
}

// Qué etapas del paseo ya vio esta persona, en este celular. `apagada`: tocó "No mostrar más".
export default function useGuia(correo) {
  const clave = `guia|${correo}`;
  const [guia, setGuia] = useState(() => leer(clave));

  useEffect(() => {
    localStorage.setItem(clave, JSON.stringify(guia));
  }, [clave, guia]);

  return {
    ...guia,
    marcarVistas: ids => setGuia(g => ({ ...g, vistas: [...new Set([...g.vistas, ...ids])] })),
    // ✅ al volver a prenderla, empieza de nuevo: si no, lo ya visto no aparecería
    apagar: apagada => setGuia(g => ({ vistas: apagada ? g.vistas : [], apagada }))
  };
}
