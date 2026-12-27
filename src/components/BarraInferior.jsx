import { useState } from "react";
import Cafecito from "./Cafecito";
import Fila from "./Fila";
import Hoja from "./Hoja";
import Icono from "./Icono";
import estilos from "./Pantalla.module.css";

const SECCIONES = [
  { id: "lista", nombre: "Lista", icono: "lista" },
  { id: "buscar", nombre: "Buscar", icono: "buscar" },
  { id: "comparar", nombre: "Comparar", icono: "comparar" },
  { id: "listas", nombre: "Historial", icono: "historial" },
  { id: "mas", nombre: "Más", icono: "menu" }
];
const DENTRO_DE_MAS = ["stats", "marcas", "opciones", "personas", "hogar", "cambios", "modo", "guia"];
const EN_FACIL = ["buscar", "listas", "mas"];

// `facil`: solo Buscar, Historial y Más.
export default function BarraInferior({ seccion, facil, ir, cantidad, guardar, enviar, descargar, vaciar }) {
  const [menu, setMenu] = useState(false);
  const actual = DENTRO_DE_MAS.includes(seccion) ? "mas" : seccion === "precios" ? "listas" : seccion;
  const secciones = facil ? SECCIONES.filter(s => EN_FACIL.includes(s.id)) : SECCIONES;
  const elegir = accion => () => {
    setMenu(false);
    accion();
  };

  return (
    <div className={estilos.barra}>
      <div className={estilos.marca}><img src="/favicon.svg" alt="" width={36} height={36} /> Pedido App</div>
      {seccion === "lista" && (
        <div className={estilos.acciones}>
          <button data-guia="guardar-lista" className={estilos.lleno} disabled={!cantidad} onClick={guardar}>
            {cantidad ? `Guardar lista · ${cantidad} ${cantidad === 1 ? "producto" : "productos"}` : "Elegí productos"}
          </button>
          <button data-guia="acciones-lista" className={estilos.cuadrado} disabled={!cantidad} onClick={() => setMenu(true)} aria-label="Más acciones de la lista">
            <Icono nombre="puntos" />
          </button>
        </div>
      )}

      <nav className={estilos.nav} aria-label="Secciones">
        {secciones.map(s => (
          <button key={s.id} aria-current={actual === s.id ? "page" : undefined} onClick={() => ir(s.id)}>
            <Icono nombre={s.icono} />
            {s.nombre}
          </button>
        ))}
      </nav>
      <Cafecito className={estilos.cafecito}><span>Si te gustó y te sirvió, podés regalarme un cafecito ☕</span></Cafecito>
      <p className={estilos.creador}>Creado por Martin Velasquez</p>

      {menu && (
        <Hoja titulo="Tu lista" cerrar={() => setMenu(false)}>
          <Fila icono="enviar" texto="Enviar por WhatsApp" alTocar={elegir(enviar)} />
          <Fila icono="pdf" texto="Descargar PDF" alTocar={elegir(descargar)} />
          <Fila icono="borrar" texto="Vaciar la selección" peligro alTocar={elegir(vaciar)} />
        </Hoja>
      )}
    </div>
  );
}
