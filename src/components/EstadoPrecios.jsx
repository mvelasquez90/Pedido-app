import { useEffect, useState } from "react";
import { estadoPrecios } from "../utils/actualizacion";
import estilos from "./EstadoPrecios.module.css";

// Renglón con la última actualización de los precios oficiales.
export default function EstadoPrecios({ catalogo }) {
  const [ahora, setAhora] = useState(() => Date.now());

  useEffect(() => {
    const reloj = setInterval(() => setAhora(Date.now()), 60000);
    return () => clearInterval(reloj);
  }, []);

  const { nivel, texto } = estadoPrecios(catalogo, ahora);
  return <p data-guia="estado" className={`${estilos.estado} ${estilos[nivel]}`}>{texto}</p>;
}
