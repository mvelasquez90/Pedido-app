import { useState } from "react";
import { esCreador } from "../services/rutas";
import CodigoAdmin from "./CodigoAdmin";
import Fila from "./Fila";
import estilos from "./Pantalla.module.css";

export default function Mas({
  ir,
  autoSeleccion,
  cambiarAutoSeleccion,
  darkMode,
  setDarkMode,
  devMode,
  setDevMode,
  correo,
  cerrarSesion
}) {
  const [pidiendo, setPidiendo] = useState(null); // "entrar" o "cambiar"

  return (
    <div>
      <h1 className={estilos.titulo}>Más</h1>

      <h2 className={estilos.subtitulo}>Compras</h2>
      <Fila icono="marcas" texto="Marcas" detalle="Qué marcas y tamaños aceptás" alTocar={() => ir("marcas")} />
      <Fila icono="comparar" texto="Estadísticas" detalle="Lo que más y menos comprás" alTocar={() => ir("stats")} />
      <Fila icono="opciones" texto="Opciones" detalle="Supermercados, bancos y tarjetas" alTocar={() => ir("opciones")} />
      <Fila
        icono="tilde"
        texto="Marcar lo que compro siempre"
        detalle={autoSeleccion ? "La lista empieza con lo que más se repite" : "La lista empieza vacía"}
        activo={autoSeleccion}
        alTocar={cambiarAutoSeleccion}
      />

      <h2 className={estilos.subtitulo}>App</h2>
      <Fila icono="luna" texto="Modo oscuro" activo={darkMode} alTocar={() => setDarkMode(!darkMode)} />
      <Fila
        icono="llave"
        texto="Modo administrador"
        detalle={devMode ? "En la Lista podés editar y borrar productos" : null}
        activo={devMode}
        alTocar={() => (devMode ? setDevMode(false) : setPidiendo("entrar"))}
      />
      {esCreador() && <Fila icono="llave" texto="Código de administrador" detalle="Elegí el que se pide en tu hogar para editar y borrar" alTocar={() => setPidiendo("cambiar")} />}
      <Fila icono="salir" texto="Cerrar sesión" detalle={correo} alTocar={cerrarSesion} />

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
