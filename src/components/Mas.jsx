import { useState } from "react";
import toast from "react-hot-toast";
import Fila from "./Fila";
import Hoja from "./Hoja";
import estilos from "./Pantalla.module.css";

const CODIGO = "4321"; // 🔑 cambiá tu código

function Ingreso({ entrar, cerrar }) {
  const [codigo, setCodigo] = useState("");

  function confirmar(e) {
    e.preventDefault();
    if (codigo !== CODIGO) {
      setCodigo("");
      toast.error("Código incorrecto");
      cerrar();
      return;
    }
    entrar();
  }

  return (
    <Hoja titulo="Modo administrador" cerrar={cerrar}>
      <form onSubmit={confirmar}>
        <input
          className={estilos.campo}
          type="password"
          inputMode="numeric"
          autoComplete="off"
          placeholder="Código"
          aria-label="Código"
          value={codigo}
          onChange={e => setCodigo(e.target.value)}
        />
        <div style={{ display: "flex" }}>
          <button className={estilos.lleno} disabled={!codigo}>Ingresar</button>
        </div>
      </form>
    </Hoja>
  );
}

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
  const [ingresando, setIngresando] = useState(false);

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
        alTocar={() => (devMode ? setDevMode(false) : setIngresando(true))}
      />
      <Fila icono="salir" texto="Cerrar sesión" detalle={correo} alTocar={cerrarSesion} />

      {ingresando && (
        <Ingreso
          entrar={() => {
            setDevMode(true);
            setIngresando(false);
          }}
          cerrar={() => setIngresando(false)}
        />
      )}
    </div>
  );
}
