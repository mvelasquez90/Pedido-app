import { useEffect, useState } from "react";

const VACIOS = { presencial: {}, web: {} };

function leer(clave) {
  try {
    return { ...VACIOS, ...JSON.parse(localStorage.getItem(clave)) };
  } catch {
    return VACIOS;
  }
}

const sinUno = (carrito, ean) => Object.fromEntries(Object.entries(carrito).filter(([e]) => e !== ean));

// Los dos carritos de esta persona, en este celular, hasta que los guarda en el historial.
// `presencial`: { [ean]: { cantidad, solo } }, con `solo` si vale la pena ir por ese producto.
// `web`: { [ean]: { cantidad, cadena } }: en la web se elige dónde al agregarlo.
export default function useCarritos(clave) {
  const [carritos, setCarritos] = useState(() => leer(clave));

  useEffect(() => {
    localStorage.setItem(clave, JSON.stringify(carritos));
  }, [clave, carritos]);

  return {
    ...carritos,
    // ✅ con cantidad 0 se saca
    poner(cual, ean, cambios) {
      setCarritos(c => ({
        ...c,
        [cual]: cambios.cantidad === 0 ? sinUno(c[cual], ean) : { ...c[cual], [ean]: { cantidad: 1, ...c[cual][ean], ...cambios } }
      }));
    },
    reemplazar(cual, carrito) {
      setCarritos(c => ({ ...c, [cual]: carrito }));
    }
  };
}
