import { useEffect, useRef, useState } from "react";
import { signOut } from "firebase/auth";
import { Toaster } from "react-hot-toast";
import ciudades from "../data/ciudades.json";
import useGuia from "../hooks/useGuia";
import { auth } from "../services/firebase";
import { guardarOpciones } from "../services/hogar";
import { guardarModo } from "../services/usuario";
import { ENSAYO } from "../utils/bienvenida";
import { completarOpciones, LOCAL_Y_WEB } from "../utils/opciones";
import estilos from "./Bienvenida.module.css";
import { Medios, Programa, Seccion, Sucursales } from "./CamposOpciones";
import detalle from "./Detalle.module.css";
import ElegirModo from "./ElegirModo";
import Icono from "./Icono";
import pantalla from "./Pantalla.module.css";
import SumarPersona from "./SumarPersona";

const FUNCIONES = [
  ["lista", "Lista del mes", "Armá el listado de las compras de tu hogar y compartilo."],
  ["comparar", "Comparador de precios", "Mirá en qué supermercado conviene comprar cada cosa."],
  ["carrito", "Carrito automático", "En Carrefour y MasOnline se carga solo en su web. En los demás te guiamos producto por producto."],
  ["precios", "Promociones actualizadas", "Descuentos de cada día según tus bancos, billeteras y programas."],
  ["buscar", "Buscador de precios", "Precios actualizados de los supermercados de Comodoro Rivadavia."]
];

// La primera vez que alguien entra: para qué sirve la app, lo que hace falta para usarla y el paseo.
// Quien ya la usaba la ve una vez, solo con el inicio y el final.
// Cada paso se guarda al avanzar. `pasos`: utils/bienvenida.js. `crear`: arma el hogar; devuelve si se pudo.
export default function Bienvenida({ usuario, pasos, crear, terminar }) {
  const [indice, setIndice] = useState(0);
  const [persona, setPersona] = useState(() => (usuario.displayName || "").split(" ")[0]);
  const [nombre, setNombre] = useState("");
  const [opciones, setOpciones] = useState(() => completarOpciones());
  const [modo, setModo] = useState(null);
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState("");
  const guia = useGuia(usuario.email);
  const contenido = useRef(null);
  const paso = pasos[indice];
  const ciudad = ciudades.find(c => c.id === opciones.ciudad);
  // ✅ el hogar se crea una sola vez: no se vuelve a ese paso
  const puedeVolver = indice > 0 && pasos[indice - 1] !== "hogar";

  useEffect(() => {
    contenido.current.scrollTop = 0;
    contenido.current.querySelector("h1").focus({ preventScroll: true });
  }, [paso]);

  function mover(cuanto) {
    setError("");
    setIndice(i => i + cuanto);
  }

  async function avanzarCon(accion) {
    setOcupado(true);
    setError("");
    try {
      await accion();
      mover(1);
    } catch (e) {
      console.error(e);
      setError("No se pudo guardar. Revisá la conexión y probá de nuevo.");
    }
    setOcupado(false);
  }

  async function siguiente(e) {
    e.preventDefault();
    if (ocupado) return;
    if (paso === "listo") terminar();
    else if (paso === "supermercados") avanzarCon(() => ENSAYO || guardarOpciones(opciones));
    else if (paso === "hogar") {
      setOcupado(true);
      // ✅ si falla, la pantalla de error vuelve a preguntar todo: así no se crean dos
      if (await crear(nombre.trim(), persona.trim())) {
        mover(1);
        setOcupado(false);
      }
    } else {
      // ✅ en el ensayo, los mensajes de ayuda empiezan activados y sin ver, como en una cuenta nueva
      if (ENSAYO && paso === "inicio") guia.apagar(false);
      mover(1);
    }
  }

  function elegirModo(elegido) {
    if (ocupado) return;
    setModo(elegido);
    avanzarCon(() => ENSAYO || guardarModo(usuario.email, elegido));
  }

  function cambiarSupermercado(cadena, cambios) {
    setOpciones(o => ({
      ...o,
      supermercados: { ...o.supermercados, [cadena]: { ...o.supermercados[cadena], ...cambios } }
    }));
  }

  const titulo = texto => <h1 tabIndex={-1} className={pantalla.titulo}>{texto}</h1>;

  return (
    <div className={estilos.fondo}>
      <div role="dialog" aria-modal="true" aria-label="Bienvenida a Pedido App" className={estilos.ventana}>
        <div className={estilos.avance} role="progressbar" aria-label="Avance" aria-valuemin={1} aria-valuemax={pasos.length} aria-valuenow={indice + 1}>
          {pasos.map((p, i) => <i key={p} data-hecho={i <= indice} />)}
        </div>

        {ENSAYO && <p className={`${detalle.texto} ${estilos.ensayo}`}><b>Ensayo:</b> no se guarda nada.</p>}
        <div ref={contenido} className={`${estilos.contenido} ${detalle.pantalla}`}>
          {paso === "inicio" ? (
            <>
              <img src="/favicon.svg" alt="" width={64} height={64} className={estilos.logo} />
              {titulo("Te damos la bienvenida a Pedido App")}
              <p className={detalle.texto}>Te ayuda a organizar las compras del hogar y a gastar menos.</p>
              <ul className={estilos.funciones}>
                {FUNCIONES.map(([icono, que, texto]) => (
                  <li key={icono}>
                    <Icono nombre={icono} />
                    <div><b>{que}</b><p className={detalle.texto}>{texto}</p></div>
                  </li>
                ))}
              </ul>
              <p className={detalle.texto}>
                {pasos.length > 2 ? "Ahora te pedimos unos pocos datos para empezar." : "Tu hogar, tus listas y tus opciones siguen igual que antes."}
              </p>
              <button className={detalle.enlace} onClick={() => signOut(auth)}>Entrar con otra cuenta</button>
            </>
          ) : paso === "hogar" ? (
            <>
              {titulo("Creá tu hogar")}
              <p className={detalle.texto}>Tiene su propia lista, sus marcas y su historial. Empieza con productos comunes, que podés cambiar.</p>
              <form id="bienvenida-hogar" onSubmit={siguiente} className={estilos.campos}>
                <label>
                  Tu nombre
                  <input value={persona} onChange={e => setPersona(e.target.value)} maxLength={30} placeholder="Cómo te ven en tu hogar" className={detalle.campo} />
                </label>
                <label>
                  Nombre del hogar
                  <input value={nombre} onChange={e => setNombre(e.target.value)} maxLength={40} placeholder="Por ejemplo: Casa" className={detalle.campo} />
                </label>
              </form>
            </>
          ) : paso === "invitar" ? (
            <>
              {titulo("¿Quién más compra en tu casa?")}
              <p className={detalle.texto}>
                Podés sumar a alguien ahora o <b>hacerlo más adelante, en Más &gt; Mi hogar</b>. Si comprás por tu cuenta, tocá "Siguiente".
              </p>
              <SumarPersona correoPropio={usuario.email} breve />
            </>
          ) : paso === "bancos" ? (
            <>
              {titulo("¿Con qué pagás?")}
              <p className={detalle.texto}>
                Marcá tus bancos y billeteras para ver las promociones que te sirven. <b>No te pedimos ningún número de tarjeta.</b> Si
                preferís dejarlo para después, tocá "Siguiente": se completa en Más &gt; Opciones.
              </p>
              <Seccion titulo="Bancos, tarjetas y billeteras">
                <Medios opciones={opciones} cambiar={cambios => setOpciones(o => ({ ...o, ...cambios }))} />
              </Seccion>
            </>
          ) : paso === "supermercados" ? (
            <>
              {titulo("¿Dónde comprás?")}
              <p className={detalle.texto}>
                Marcá las sucursales de {ciudad.nombre} que preferís y los programas de socios que tengas. Si no marcás ninguna sucursal,
                se comparan todas. Vale para todo tu hogar y se cambia en Más &gt; Opciones.
              </p>
              <section className={detalle.tarjeta}>
                {Object.entries(LOCAL_Y_WEB).map(([cadena, supermercado]) => {
                  const { sucursales, socio } = opciones.supermercados[cadena];
                  const disponibles = ciudad.sucursales.filter(s => s.cadena === cadena);
                  return (
                    <div key={cadena} className={`${detalle.linea} ${estilos.supermercado}`}>
                      <h2>{supermercado}</h2>
                      <Programa cadena={cadena} socio={socio} cambiar={valor => cambiarSupermercado(cadena, { socio: valor })} />
                      {disponibles.length > 1 ? (
                        <details className={detalle.plegable}>
                          <summary>Sucursales{sucursales.length > 0 ? ` (${sucursales.length})` : ": todas"}</summary>
                          <Sucursales sucursales={disponibles} elegidas={sucursales} cambiar={elegidas => cambiarSupermercado(cadena, { sucursales: elegidas })} />
                        </details>
                      ) : (
                        <div className={detalle.texto}>Única sucursal: {disponibles[0].direccion}</div>
                      )}
                    </div>
                  );
                })}
              </section>
            </>
          ) : paso === "modo" ? (
            <>
              {titulo("¿Cómo querés usar la app?")}
              <ElegirModo elegir={elegirModo} />
            </>
          ) : (
            <>
              <img src="/favicon.svg" alt="" width={64} height={64} className={estilos.logo} />
              {titulo(persona.trim() ? `¡Listo, ${persona.trim()}!` : "¡Listo!")}
              <p className={detalle.texto}>
                Tu perfil ya está preparado para usar la app.
                {modo && <> Elegiste el <b>modo {modo === "facil" ? "fácil" : "completo"}</b>: lo podés cambiar cuando quieras en Más &gt; Opciones.</>}
              </p>
              <section className={detalle.tarjeta}>
                <label className={detalle.casilla}>
                  <input type="checkbox" checked={!guia.apagada} onChange={() => guia.apagar(!guia.apagada)} />
                  <span>
                    Mostrarme mensajes de ayuda
                    <small>La primera vez que entres a cada pantalla te contamos para qué sirve. Los podés apagar o volver a activar en Más &gt; Opciones.</small>
                  </span>
                </label>
              </section>
              <p className={estilos.saludo}>
                <b>¡Que disfrutes de Pedido App!</b>
                Ojalá te sirva y ahorres mucho.
              </p>
            </>
          )}
        </div>

        {error && <p role="alert" className={`${detalle.error} ${estilos.error}`}>{error}</p>}
        {(puedeVolver || paso !== "modo") && (
          <div className={estilos.botones}>
            {puedeVolver && <button className={detalle.boton} disabled={ocupado} onClick={() => mover(-1)}>Atrás</button>}
            {paso !== "modo" && (
              <button
                className={detalle.principal}
                form={paso === "hogar" ? "bienvenida-hogar" : undefined}
                type={paso === "hogar" ? "submit" : "button"}
                onClick={paso === "hogar" ? undefined : siguiente}
                disabled={ocupado || (paso === "hogar" && (!nombre.trim() || !persona.trim()))}
              >
                {paso === "listo" ? "Empezar" : paso === "hogar" ? (ocupado ? "Creando..." : "Crear hogar") : ocupado ? "Guardando..." : "Siguiente"}
              </button>
            )}
          </div>
        )}
      </div>
      <Toaster position="top-center" />
    </div>
  );
}
