import { pantallasConGuia, pasosDe } from "../data/guia";
import { esCreador, hogarActual } from "../services/rutas";
import ancho from "./Ancho.module.css";
import detalle from "./Detalle.module.css";
import Fila from "./Fila";
import Icono from "./Icono";
import estilos from "./Pantalla.module.css";

// "Cómo se usa la app", desde Más: el paseo de cada pantalla, para verlo de nuevo o leerlo.
export default function Guia({ facil, apagada, apagar, verPaseo }) {
  return (
    <div className={detalle.pantalla}>
      <h1 className={estilos.titulo}>Cómo se usa la app</h1>
      <p className={detalle.texto}>Tocá "Ver" para recorrer una pantalla paso a paso, o leé acá qué hace cada parte.</p>

      <div className={ancho.grilla}>
      {pantallasConGuia({ facil, creador: esCreador() && hogarActual() }).map(([id, { nombre, icono, detalle: resumen, etapas }]) => (
        <section key={id} className={detalle.tarjeta}>
          <div className={detalle.renglon} style={{ padding: 0 }}>
            <Icono nombre={icono} />
            <div className={detalle.crece}><h2>{nombre}</h2><div className={detalle.texto}>{resumen}</div></div>
            <button className={detalle.boton} onClick={() => verPaseo(id)} aria-label={`Ver el paseo de ${nombre}`}>Ver</button>
          </div>
          <details className={detalle.plegable}>
            <summary>Leer qué hace cada parte</summary>
            {etapas.flatMap(e => pasosDe(e, facil).map(p => (
              <div key={p.ancla + e.id} className={detalle.linea}>
                <b>{p.titulo}</b>
                <div className={detalle.texto}>{p.texto}{(p.cuando || e.cuando) && ` ${p.cuando || e.cuando}`}</div>
              </div>
            )))}
          </details>
        </section>
      ))}
      </div>

      <Fila
        icono="info"
        texto="Mostrar el paseo la primera vez"
        detalle={apagada ? "No se abre solo en ninguna pantalla" : "Se abre solo al entrar a una pantalla nueva"}
        activo={!apagada}
        alTocar={() => apagar(!apagada)}
      />
    </div>
  );
}
