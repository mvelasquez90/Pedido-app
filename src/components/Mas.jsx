import { useState } from "react";
import { esAdministrador, esCreador, hogarActual } from "../services/rutas";
import ancho from "./Ancho.module.css";
import AcercaDe from "./AcercaDe";
import CodigoAdmin from "./CodigoAdmin";
import Fila from "./Fila";
import estilos from "./Pantalla.module.css";

const BOTON_CAFECITO = "https://cdn.cafecito.app/imgs/buttons/button_5";

export default function Mas({
  ir,
  facil,
  autoSeleccion,
  cambiarAutoSeleccion,
  darkMode,
  setDarkMode,
  devMode,
  setDevMode,
  correo,
  nombre,
  cerrarSesion
}) {
  const [acerca, setAcerca] = useState(false);
  const [pidiendo, setPidiendo] = useState(null); // "entrar" o "cambiar"

  return (
    <div>
      <h1 className={estilos.titulo}>Más</h1>

      <div className={ancho.mitades}>
      <div>
      <h2 className={estilos.subtitulo}>Compras</h2>
      {!facil && <Fila guia="ir-marcas" icono="marcas" texto="Marcas" detalle="Qué marcas y tamaños aceptás" alTocar={() => ir("marcas")} />}
      {!facil && <Fila icono="comparar" texto="Estadísticas" detalle="Lo que más y menos comprás" alTocar={() => ir("stats")} />}
      <Fila guia="ir-opciones" icono="opciones" texto="Opciones" detalle="Supermercados, bancos y tarjetas" alTocar={() => ir("opciones")} />
      {!facil && <Fila
        guia="siempre"
        icono="tilde"
        texto="Marcar lo que compro siempre"
        detalle={autoSeleccion ? "La lista empieza con lo que más se repite" : "La lista empieza vacía"}
        activo={autoSeleccion}
        alTocar={cambiarAutoSeleccion}
      />}

      </div>
      <div>
      <h2 className={estilos.subtitulo}>App</h2>
      {!facil && hogarActual() && <Fila icono="historial" texto="Quién hizo cambios" detalle="Productos y listas agregados, editados o borrados" alTocar={() => ir("cambios")} />}
      <Fila guia="ir-modo" icono="local" texto="Modo de uso" detalle={facil ? "Fácil: solo compra presencial" : "Completo: compra web y presencial"} alTocar={() => ir("modo")} />
      <Fila icono="luna" texto="Modo oscuro" activo={darkMode} alTocar={() => setDarkMode(!darkMode)} />
      {!facil && <Fila
        icono="llave"
        texto="Modo administrador"
        detalle={devMode ? "En la Lista podés editar y borrar productos" : null}
        activo={devMode}
        alTocar={() => (devMode ? setDevMode(false) : setPidiendo("entrar"))}
      />}
      {!facil && esCreador() && <Fila icono="llave" texto="Código de administrador" detalle="Elegí el que se pide en tu hogar para editar y borrar" alTocar={() => setPidiendo("cambiar")} />}
      {esCreador() && hogarActual() && <Fila icono="mas" texto="Mi hogar" detalle="Sumá a alguien con un código y poné los nombres" alTocar={() => ir("hogar")} />}
      {esAdministrador() && <Fila icono="enviar" texto="Invitar personas" detalle="Quién puede entrar a la app" alTocar={() => ir("personas")} />}
      <Fila guia="ir-guia" icono="info" texto="Cómo se usa la app" detalle="Un paseo por cada pantalla" alTocar={() => ir("guia")} />
      <Fila icono="info" texto="Acerca de" detalle="Versión BETA: dudas y sugerencias" alTocar={() => setAcerca(true)} />
      <Fila icono="salir" texto="Cerrar sesión" detalle={nombre ? `${nombre} · ${correo}` : correo} alTocar={cerrarSesion} />
      </div>
      </div>

      <div style={{ padding: "24px 0 12px", textAlign: "center" }}>
        <p className={estilos.nota} style={{ marginBottom: 12 }}>Si te gustó y te sirvió, podés regalarme un cafecito ☕</p>
        <a href="https://cafecito.app/tinchorp" rel="noopener" target="_blank">
          <img
            srcSet={`${BOTON_CAFECITO}.png 1x, ${BOTON_CAFECITO}_2x.png 2x, ${BOTON_CAFECITO}_3.75x.png 3.75x`}
            src={`${BOTON_CAFECITO}.png`}
            alt="Invitame un café en cafecito.app"
          />
        </a>
      </div>

      {acerca && <AcercaDe cerrar={() => setAcerca(false)} />}
      {pidiendo && (
        <CodigoAdmin
          cambiar={pidiendo === "cambiar"}
          entrar={() => {
            setDevMode(true);
            setPidiendo(null);
          }}
          cerrar={() => setPidiendo(null)}
        />
      )}
    </div>
  );
}
