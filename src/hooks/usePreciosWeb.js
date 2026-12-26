import { useEffect, useState } from "react";
import { leerPreciosWeb, pedirPreciosWeb } from "../services/web";
import { armarPedidos, CON_WEB } from "../utils/web";

const SIN_WEB = {};

// Precios web de esos productos: { web, listo, fallaron }. `pedido`: "código:cantidad,...", en texto
// para no volver a pedirlos en cada cambio de pantalla. `juntos`: todos en un pedido, como en un carrito.
export default function usePreciosWeb(pedido, opciones, catalogo, juntos = false) {
  const [consulta, setConsulta] = useState({ web: SIN_WEB, pedido: "", fallaron: [] });
  const cp = opciones.codigoPostal;
  const cadenasWeb = CON_WEB.filter(c => opciones.supermercados[c]?.uso !== "no").join();

  useEffect(() => {
    if (!pedido || !cadenasWeb) return;
    let vigente = true;

    // ✅ espera a que se termine de escribir
    const espera = setTimeout(async () => {
      const cadenas = cadenasWeb.split(",");
      // ✅ al buscar, cada uno en un pedido aparte: juntos, se podrían activar ofertas por llevar varios
      const renglones = pedido.split(",").map(p => {
        const [ean, cantidad] = p.split(":");
        return { clave: juntos ? ean : "busqueda", cantidad: Number(cantidad), conPeso: true, opciones: [{ ean }] };
      });
      const resultados = await Promise.allSettled(cadenas.map(c =>
        Promise.all(armarPedidos(c, renglones, catalogo).map(items => pedirPreciosWeb(c, cp, items)))
      ));
      resultados.filter(r => r.reason).forEach(r => console.error(r.reason));
      if (!vigente) return;
      setConsulta({
        web: leerPreciosWeb(cp),
        pedido,
        fallaron: cadenas.filter((_, i) => resultados[i].status === "rejected")
      });
    }, 700);

    return () => {
      vigente = false;
      clearTimeout(espera);
    };
  }, [pedido, catalogo, cp, cadenasWeb, juntos]);

  return { web: consulta.web, fallaron: consulta.fallaron, listo: !pedido || !cadenasWeb || consulta.pedido === pedido };
}
