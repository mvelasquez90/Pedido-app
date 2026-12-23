import { useState } from "react";
import { nombreMes } from "../utils/fecha";
import Fila from "./Fila";
import Hoja from "./Hoja";
import Icono from "./Icono";
import estilos from "./Pantalla.module.css";

function titulo({ mes, anio }) {
  const nombre = nombreMes(mes);
  return `${nombre[0].toUpperCase()}${nombre.slice(1)} ${anio}`;
}

// Listas guardadas, de la más nueva a la más vieja.
export default function Historial({ listas, reutilizar, enviar, descargar, borrar, formatearFecha }) {
  const [abierta, setAbierta] = useState(null);
  const elegir = accion => () => {
    setAbierta(null);
    accion(abierta);
  };

  return (
    <div>
      <h1 className={estilos.titulo}>Historial</h1>
      {!listas.length && <p className={estilos.nota}>Todavía no guardaste ninguna lista.</p>}

      {listas.map(l => {
        const items = l.items || [];
        return (
          <div key={l.id} className={estilos.tarjeta}>
            <div>
              <b>{titulo(l)}</b>
              <div className={estilos.nota}>
                {items.length} {items.length === 1 ? "producto" : "productos"} · {formatearFecha(l.fecha).split(" - ")[0]}
              </div>
            </div>
            <button className={estilos.contorno} onClick={() => reutilizar(l)}>Usar</button>
            <button className={estilos.cuadrado} onClick={() => setAbierta(l)} aria-label={`Más acciones de ${titulo(l)}`}>
              <Icono nombre="puntos" />
            </button>
          </div>
        );
      })}

      {abierta && (
        <Hoja titulo={titulo(abierta)} cerrar={() => setAbierta(null)}>
          <p className={estilos.nota}>{(abierta.items || []).map(i => i.producto).join(", ")}</p>
          <Fila icono="historial" texto="Usar de nuevo" detalle="Reemplaza lo que tengas elegido" alTocar={elegir(reutilizar)} />
          <Fila icono="enviar" texto="Enviar por WhatsApp" alTocar={elegir(enviar)} />
          <Fila icono="pdf" texto="Descargar PDF" alTocar={elegir(descargar)} />
          <Fila icono="borrar" texto="Borrar esta lista" peligro alTocar={elegir(l => borrar(l.id))} />
        </Hoja>
      )}
    </div>
  );
}
