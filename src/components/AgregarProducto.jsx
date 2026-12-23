import { useEffect, useRef, useState } from "react";
import { categoriaDe, CATEGORIAS } from "../utils/lista";
import { describirOpcion, proponerMarcas } from "../utils/marcas";
import { buscarIgual, buscarSimilar } from "../utils/similares";
import { buscarTipo } from "../utils/tipos";
import estilos from "./Lista.module.css";

// Con qué compras anteriores se va a vincular un producto nuevo.
function Vinculo({ nombre, productos, hogar, sinVincular, cambiar }) {
  if (buscarTipo(nombre)) {
    return <div className={estilos.detalle}>Al comparar precios se buscan todas las marcas, por kilo.</div>;
  }
  const propuesta = proponerMarcas(nombre, hogar, productos);
  if (!propuesta) return null;

  return (
    <div className={estilos.detalle}>
      {sinVincular ? "No se va a vincular con:" : "Se va a vincular con lo que ya compraron:"}
      <ul>
        {propuesta.marcas.flatMap(m => m.opciones).map(o => <li key={o.ean || o.nombre}>{describirOpcion(o)}</li>)}
      </ul>
      <button className={estilos.enlace} onClick={cambiar}>{sinVincular ? "Vincular" : "No vincular"}</button>
    </div>
  );
}

// `previo`: algo ya escrito a mano que se quiere cambiar o guardar en el catálogo.
export default function AgregarProducto({ inicial, previo, productos, otros, hogar, agregar, usarExistente, cerrar }) {
  const [nombre, setNombre] = useState(previo?.nombre || inicial);
  const [categoria, setCategoria] = useState(categoriaDe(previo));
  const [guardar, setGuardar] = useState(true);
  const [sinVincular, setSinVincular] = useState(false);
  const [guardando, setGuardando] = useState(false);
  const [fallo, setFallo] = useState(false);
  const dialogo = useRef(null);

  useEffect(() => {
    if (!dialogo.current.open) dialogo.current.showModal();
    // ✅ el nombre ya está escrito: sin esto, el teclado del celular taparía los botones
    dialogo.current.focus();
  }, []);

  const limpio = nombre.trim();
  const igual = buscarIgual(limpio, productos);
  const parecido = igual || (limpio && buscarSimilar(limpio, productos));
  const escritos = otros.filter(o => o !== previo);
  const repetido = !parecido && limpio && buscarSimilar(limpio, escritos);
  const yaEscrito = Boolean(buscarIgual(limpio, escritos));

  async function confirmar(e) {
    e.preventDefault();
    if (!limpio || igual || yaEscrito || guardando) return;
    setGuardando(true);
    setFallo(false);
    try {
      await agregar({ nombre: limpio, categoria, guardar, sinVincular }, previo);
      cerrar(true);
    } catch (error) {
      console.error(error);
      setFallo(true);
      setGuardando(false);
    }
  }

  return (
    <dialog
      ref={dialogo}
      tabIndex={-1}
      className={estilos.hoja}
      aria-labelledby="titulo-agregar"
      onCancel={e => { if (guardando) e.preventDefault(); }}
      onClose={() => cerrar(false)}
      onClick={e => { if (e.target === dialogo.current && !guardando) cerrar(false); }}
    >
      <form onSubmit={confirmar}>
        <h2 id="titulo-agregar">{previo ? "Editar o guardar" : "Agregar un producto"}</h2>
        <input
          className={estilos.campo}
          value={nombre}
          onChange={e => setNombre(e.target.value)}
          placeholder="Producto"
          aria-label="Nombre del producto"
        />

        {parecido && (
          <div className={estilos.aviso}>
            <span>{igual ? "Ya existe" : "Se parece a"} <b>{parecido.nombre}</b></span>
            <button type="button" onClick={() => { usarExistente(parecido, previo); cerrar(true); }}>Usar ese</button>
          </div>
        )}
        {repetido && <div className={estilos.aviso}>Ya escribiste “{repetido.nombre}”</div>}

        <div className={estilos.categorias} role="group" aria-label="Categoría">
          {CATEGORIAS.map(c => (
            <button type="button" key={c.id} aria-pressed={categoria === c.id} onClick={() => setCategoria(c.id)}>
              {c.nombre}
            </button>
          ))}
        </div>

        <button
          type="button"
          className={estilos.interruptor}
          role="switch"
          aria-checked={guardar}
          onClick={() => setGuardar(!guardar)}
        >
          <span>
            Guardar para los próximos meses
            <small>{guardar ? "Queda en el catálogo de productos" : "Queda solo en esta lista"}</small>
          </span>
          <span className={estilos.llave} />
        </button>

        {guardar && limpio && !igual && (
          <Vinculo
            nombre={limpio}
            productos={productos}
            hogar={hogar}
            sinVincular={sinVincular}
            cambiar={e => { e.preventDefault(); setSinVincular(!sinVincular); }}
          />
        )}

        {fallo && <p className={estilos.error} role="alert">No se pudo guardar. Revisá la conexión y probá de nuevo.</p>}

        <div className={estilos.botones}>
          <button type="button" disabled={guardando} onClick={() => cerrar(false)}>Cancelar</button>
          <button className={estilos.confirmar} disabled={!limpio || Boolean(igual) || yaEscrito || guardando}>
            {guardando ? "Guardando..." : previo ? "Listo" : "Agregar"}
          </button>
        </div>
      </form>
    </dialog>
  );
}
