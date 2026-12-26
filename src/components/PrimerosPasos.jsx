import { useState } from "react";
import ciudades from "../data/ciudades.json";
import { guardarOpciones } from "../services/hogar";
import { completarOpciones, SUPERMERCADOS } from "../utils/opciones";
import { Medios, Programa, Seccion, Sucursales } from "./CamposOpciones";
import estilos from "./Detalle.module.css";
import pantalla from "./Pantalla.module.css";

// La primera vez que se abre un hogar: lo que hace falta para mostrar las ofertas de cada día.
// Se guarda aunque no se marque nada, para no volver a preguntar.
export default function PrimerosPasos({ terminar }) {
  const [opciones, setOpciones] = useState(() => completarOpciones());
  const [guardando, setGuardando] = useState(false);
  const [fallo, setFallo] = useState(false);
  const ciudad = ciudades.find(c => c.id === opciones.ciudad);

  function cambiar(cambios) {
    setOpciones(o => ({ ...o, ...cambios }));
  }

  function cambiarSupermercado(cadena, cambios) {
    setOpciones(o => ({
      ...o,
      supermercados: { ...o.supermercados, [cadena]: { ...o.supermercados[cadena], ...cambios } }
    }));
  }

  async function guardar(elegidas) {
    setGuardando(true);
    setFallo(false);
    try {
      await guardarOpciones(elegidas);
      terminar();
    } catch (error) {
      console.error(error);
      setFallo(true);
      setGuardando(false);
    }
  }

  return (
    <div className={estilos.pantalla}>
      <h1 className={pantalla.titulo}>¿Qué ofertas podés usar?</h1>
      <p className={estilos.texto}>
        Marcá lo que tenés y te mostramos las ofertas y promociones de cada día que te sirven. Es para todo el hogar
        y lo podés cambiar cuando quieras en Más &gt; Opciones. No te pedimos ningún número de tarjeta ni de socio.
      </p>

      <Seccion titulo="Programas y sucursales" ayuda={`Los supermercados de ${ciudad.nombre}. Marcá las sucursales donde comprás.`}>
        {Object.entries(SUPERMERCADOS).map(([cadena, nombre]) => {
          const { sucursales, socio } = opciones.supermercados[cadena];
          const disponibles = ciudad.sucursales.filter(s => s.cadena === cadena);
          return (
            <div key={cadena} className={`${estilos.linea} ${estilos.separado}`}>
              <h3>{nombre}</h3>
              <Programa cadena={cadena} socio={socio} cambiar={valor => cambiarSupermercado(cadena, { socio: valor })} />
              {disponibles.length > 1 ? (
                <details className={estilos.plegable}>
                  <summary>Sucursales{sucursales.length > 0 ? ` (${sucursales.length})` : ": todas"}</summary>
                  <Sucursales
                    sucursales={disponibles}
                    elegidas={sucursales}
                    cambiar={elegidas => cambiarSupermercado(cadena, { sucursales: elegidas })}
                  />
                </details>
              ) : (
                <div className={estilos.texto}>Única sucursal: {disponibles[0].direccion}</div>
              )}
            </div>
          );
        })}
      </Seccion>

      <Seccion titulo="Bancos, tarjetas y billeteras" ayuda="Muchas promociones cambian según el día y con qué pagás.">
        <Medios opciones={opciones} cambiar={cambiar} />
      </Seccion>

      {fallo && <p role="alert" className={estilos.error}>No se pudo guardar. Revisá la conexión y probá de nuevo.</p>}
      <div className={estilos.grupo}>
        <button className={estilos.principal} disabled={guardando} onClick={() => guardar(opciones)}>
          {guardando ? "Guardando..." : "Guardar y empezar"}
        </button>
        <button className={estilos.boton} disabled={guardando} onClick={() => guardar(completarOpciones())}>
          Ahora no
        </button>
      </div>
    </div>
  );
}
