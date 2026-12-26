import { useState } from "react";
import { MODOS_COMPRA } from "../utils/carrito";
import { nombrePersona } from "../utils/cambios";
import { nombreMes } from "../utils/fecha";
import { pesos } from "../utils/formato";
import { SUPERMERCADOS } from "../utils/opciones";
import Fila from "./Fila";
import Hoja from "./Hoja";
import Icono from "./Icono";
import detalle from "./Detalle.module.css";
import estilos from "./Pantalla.module.css";

function titulo({ mes, anio }) {
  const nombre = nombreMes(mes);
  return `${nombre[0].toUpperCase()}${nombre.slice(1)} ${anio}`;
}

const FILTROS = { todas: "Todas", presencial: "Presencial", web: "Web", lista: "Listas del mes" };
const tipoDe = l => l.modo || "lista";

// Listas guardadas, de la más nueva a la más vieja. Las de un carrito dicen si fue compra web o presencial.
// `nombres`: los de las personas del hogar, por correo; las listas de antes no dicen quién las hizo.
// `facil`: solo los carritos presenciales.
export default function Historial({ listas: todas, nombres, facil, verPrecios, reutilizar, enviar, descargar, borrar, formatearFecha }) {
  const [abierta, setAbierta] = useState(null);
  const [filtro, setFiltro] = useState("todas");
  const visibles = facil ? todas.filter(l => l.modo === "presencial") : todas;
  const tipos = Object.keys(FILTROS).filter(f => f === "todas" || visibles.some(l => tipoDe(l) === f));
  const listas = visibles.filter(l => filtro === "todas" || tipoDe(l) === filtro);
  const elegir = accion => () => {
    setAbierta(null);
    accion(abierta);
  };

  return (
    <div>
      <h1 className={estilos.titulo}>Historial</h1>
      <Fila icono="precios" texto="Cómo cambiaron los precios" detalle="Mes a mes, de lo que comprás" alTocar={verPrecios} />
      {!listas.length && <p className={estilos.nota}>Todavía no guardaste {facil ? "ningún carrito" : "ninguna lista"}.</p>}
      {tipos.length > 2 && (
        <div className={detalle.filtros} role="group" aria-label="Qué mostrar">
          {tipos.map(f => (
            <button key={f} className={detalle.boton} aria-pressed={filtro === f} onClick={() => setFiltro(f)}>{FILTROS[f]}</button>
          ))}
        </div>
      )}

      {listas.map(l => {
        const items = l.items || [];
        return (
          <div key={l.id} className={estilos.tarjeta}>
            <div>
              <b>{titulo(l)}</b>
              {l.modo && (
                <div className={detalle.oferta}>
                  {MODOS_COMPRA[l.modo]} · {(l.supermercados || []).map(c => SUPERMERCADOS[c]).join(", ")} · {pesos(l.total)}
                </div>
              )}
              <div className={estilos.nota}>
                {items.length} {items.length === 1 ? "producto" : "productos"} · {formatearFecha(l.fecha).split(" - ")[0]}
              </div>
              {l.por && (
                <div className={estilos.nota}>
                  Hecha por {nombrePersona(nombres, l.por)}{l.editadaPor && ` · cantidades cambiadas por ${nombrePersona(nombres, l.editadaPor)}`}
                </div>
              )}
              {!l.por && l.editadaPor && <div className={estilos.nota}>Cantidades cambiadas por {nombrePersona(nombres, l.editadaPor)}</div>}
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
          <p className={estilos.nota}>{(abierta.items || []).map(i => (abierta.modo && i.comentario) || i.producto).join(", ")}</p>
          <Fila icono="historial" texto="Usar de nuevo" detalle={abierta.modo ? "Vuelve a armar ese carrito, con los precios de hoy" : "Reemplaza lo que tengas elegido"} alTocar={elegir(reutilizar)} />
          <Fila icono="enviar" texto="Enviar por WhatsApp" alTocar={elegir(enviar)} />
          <Fila icono="pdf" texto="Descargar PDF" alTocar={elegir(descargar)} />
          <Fila icono="borrar" texto="Borrar esta lista" peligro alTocar={elegir(l => borrar(l.id))} />
        </Hoja>
      )}
    </div>
  );
}
