import { useEffect, useState } from "react";

const VACIOS = { presencial: {}, web: {}, lugar: null, lista: null, sueltos: [] };

function leer(clave) {
  try {
    return { ...VACIOS, ...JSON.parse(localStorage.getItem(clave)) };
  } catch {
    return VACIOS;
  }
}

// ✅ con los dos vacíos, ya no viene de ninguna lista
const revisar = c => (Object.keys(c.presencial).length || Object.keys(c.web).length ? c : { ...c, lista: null, sueltos: [] });

const sinUno = (carrito, ean) => Object.fromEntries(Object.entries(carrito).filter(([e]) => e !== ean));

// Los dos carritos de esta persona, en este celular, hasta que los guarda en el historial.
// `presencial`: { [ean]: { cantidad, cadena, solo } }, con `solo` si vale la pena ir por ese producto.
// Si se armó desde una lista: también `nombre`, el del producto en la lista, y `kilos`, si va por peso.
// `lista`: la lista de la que salió, o "actual". `sueltos`: lo de esa lista que no tiene precio, [{ producto, cantidad, comentario }].
// `lugar`: en qué supermercado se está comprando; "" si se eligió ver todos, y null si no se eligió.
// `web`: { [ean]: { cantidad, cadena } }: en la web se elige dónde al agregarlo.
export default function useCarritos(clave) {
  const [carritos, setCarritos] = useState(() => leer(clave));

  useEffect(() => {
    localStorage.setItem(clave, JSON.stringify(carritos));
  }, [clave, carritos]);

  return {
    ...carritos,
    copia: carritos,
    // ✅ con cantidad 0 se saca
    poner(cual, ean, cambios) {
      setCarritos(c => revisar({
        ...c,
        [cual]: cambios.cantidad === 0 ? sinUno(c[cual], ean) : { ...c[cual], [ean]: { cantidad: 1, ...c[cual][ean], ...cambios } }
      }));
    },
    // ✅ el primero que se agrega dice dónde se está comprando
    agregarEn(cadena, ean, cantidad) {
      setCarritos(c => ({ ...c, lugar: c.lugar ?? cadena, presencial: { ...c.presencial, [ean]: { ...c.presencial[ean], cantidad, cadena } } }));
    },
    reemplazar(cual, carrito) {
      setCarritos(c => revisar({ ...c, [cual]: carrito }));
    },
    // ✅ todo junto: para cargar una lista o deshacer
    restaurar(copia) {
      setCarritos({ ...VACIOS, ...copia });
    }
  };
}
