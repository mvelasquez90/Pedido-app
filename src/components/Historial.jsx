import { useState } from "react";
import { MODOS_COMPRA } from "../utils/carrito";
import { nombrePersona } from "../utils/cambios";
import { nombreMes } from "../utils/fecha";
import { pesos } from "../utils/formato";
import { EN_LOCAL, SUPERMERCADOS } from "../utils/opciones";
import { esCreador, hogarActual } from "../services/rutas";
import ancho from "./Ancho.module.css";
import DatosLista from "./DatosLista";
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
// ✅ una lista del mes también puede decir cómo se compró
const esDe = (l, filtro) => (filtro === "todas" || (filtro === "lista" ? !l.modo : (l.modo || l.compra) === filtro));

// Listas guardadas, de la más nueva a la más vieja. Las de un carrito dicen si fue compra web o presencial.
// `nombres`: los de las personas del hogar, por correo; las listas de antes no dicen quién las hizo.
// `facil`: solo los carritos presenciales.
export default function Historial({ listas: todas, nombres, facil, verPrecios, reutilizar, usarEnWeb, comprar, enviar, descargar, borrar, formatearFecha }) {
  const [abierta, setAbierta] = useState(null);
  const [filtro, setFiltro] = useState("todas");
  const [completando, setCompletando] = useState(null); // listas a las que se les elige quién las hizo y cómo
  const puedeElegir = esCreador() && hogarActual();
  // ✅ solo las del mes: un carrito pudo guardarlo cualquiera
  const anteriores = puedeElegir && !facil ? todas.filter(l => !l.modo && !l.por) : [];
  const visibles = facil ? todas.filter(l => l.modo === "presencial") : todas;
  const tipos = Object.keys(FILTROS).filter(f => visibles.some(l => esDe(l, f)));
  const listas = visibles.filter(l => esDe(l, filtro));
  const elegir = accion => () => {
    setAbierta(null);
    accion(abierta);
  };

  return (
    <div>
      <h1 className={estilos.titulo}>Historial</h1>
      <Fila guia="ver-precios" icono="precios" texto="Cómo cambiaron los precios" detalle="Mes a mes, de lo que comprás" alTocar={verPrecios} />
      {anteriores.length > 0 && (
        <Fila
          icono="lapiz"
          texto="Completar las listas anteriores"
          detalle={`Quién las hizo y si fueron compra web: ${anteriores.length === 1 ? "falta en 1" : `faltan ${anteriores.length}`}`}
          alTocar={() => setCompletando(anteriores)}
        />
      )}
      {!listas.length && <p className={estilos.nota}>Todavía no guardaste {facil ? "ningún carrito" : "ninguna lista"}.</p>}
      {tipos.length > 2 && (
        <div data-guia="filtros-historial" className={detalle.filtros} role="group" aria-label="Qué mostrar">
          {tipos.map(f => (
            <button key={f} className={detalle.boton} aria-pressed={filtro === f} onClick={() => setFiltro(f)}>{FILTROS[f]}</button>
          ))}
        </div>
      )}

      <div className={ancho.grilla}>
      {listas.map(l => {
        const items = l.items || [];
        return (
          <div key={l.id} className={estilos.tarjeta}>
            <div>
              <b>{titulo(l)}</b>
              {l.modo && (
                <div className={detalle.oferta}>
                  {MODOS_COMPRA[l.modo]} · {(l.supermercados || []).map(c => (l.modo === "presencial" ? EN_LOCAL : SUPERMERCADOS)[c]).join(", ")} · {pesos(l.total)}
                </div>
              )}
              {!l.modo && l.compra && <div className={detalle.oferta}>{MODOS_COMPRA[l.compra]}</div>}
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
            <button data-guia="usar-lista" className={estilos.contorno} onClick={() => reutilizar(l)}>Usar</button>
            <button data-guia="acciones-historial" className={estilos.cuadrado} onClick={() => setAbierta(l)} aria-label={`Más acciones de ${titulo(l)}`}>
              <Icono nombre="puntos" />
            </button>
          </div>
        );
      })}
      </div>

      {abierta && (
        <Hoja titulo={titulo(abierta)} cerrar={() => setAbierta(null)}>
          <p className={estilos.nota}>{(abierta.items || []).map(i => (abierta.modo && i.comentario) || i.producto).join(", ")}</p>
          <Fila icono="historial" texto="Usar de nuevo" detalle={abierta.modo ? "Vuelve a armar ese carrito, con los precios de hoy" : "Reemplaza lo que tengas elegido"} alTocar={elegir(reutilizar)} />
          {abierta.modo === "presencial" && !facil && <Fila icono="web" texto="Usar en compra web" detalle="Pasa estos productos al carrito web, con los precios de hoy" alTocar={elegir(usarEnWeb)} />}
          {!abierta.modo && !facil && <Fila icono="web" texto="Usar en compra web" detalle="Compara los precios por la web y arma los carritos" alTocar={elegir(l => comprar(l.id, "web"))} />}
          {!abierta.modo && !facil && <Fila icono="local" texto="Usar en compra presencial" detalle="Te dice a dónde conviene ir y arma el carrito" alTocar={elegir(l => comprar(l.id, "presencial"))} />}
          <Fila icono="enviar" texto="Enviar por WhatsApp" detalle={abierta.modo ? "Con el total a pagar y con qué conviene pagar" : undefined} alTocar={elegir(enviar)} />
          <Fila icono="pdf" texto="Descargar PDF" alTocar={elegir(descargar)} />
          {puedeElegir && <Fila icono="lapiz" texto={abierta.modo ? "Quién la hizo" : "Quién la hizo y cómo se compró"} detalle={abierta.por ? nombrePersona(nombres, abierta.por) : "No está anotado"} alTocar={elegir(l => setCompletando([l]))} />}
          <Fila icono="borrar" texto="Borrar esta lista" peligro alTocar={elegir(l => borrar(l.id))} />
        </Hoja>
      )}
      {completando && <DatosLista listas={completando} nombres={nombres} cerrar={() => setCompletando(null)} />}
    </div>
  );
}
