import { useState } from "react";
import { CATEGORIAS } from "../utils/lista";
import Icono from "./Icono";
import estilos from "./Lista.module.css";

// En modo administrador: cambia el nombre o la categoría del producto, o lo borra.
function Edicion({ producto, guardar, borrar }) {
  const [nombre, setNombre] = useState(producto.nombre);
  const [categoria, setCategoria] = useState(producto.categoria || "otros");

  return (
    <>
      <div className={estilos.extra}>
        <input value={nombre} onChange={e => setNombre(e.target.value)} aria-label={`Nombre de ${producto.nombre}`} />
        <select value={categoria} onChange={e => setCategoria(e.target.value)} aria-label={`Categoría de ${producto.nombre}`}>
          {CATEGORIAS.map(c => <option key={c.id} value={c.id}>{c.nombre}</option>)}
        </select>
      </div>
      <div className={estilos.extra}>
        <button
          className={estilos.enlace}
          disabled={!nombre.trim()}
          onClick={() => guardar(producto, { nombre: nombre.trim(), categoria })}
        >
          Guardar cambios
        </button>
        <button className={`${estilos.enlace} ${estilos.peligro}`} onClick={() => borrar(producto)}>Borrar</button>
      </div>
    </>
  );
}

// `fila` sale de `armarGrupos()`; `cambiar` recibe solo lo que cambió. `autores`: quién lo agregó o editó.
export default function FilaProducto({ fila, autores, marcar, cambiar, guardarEnCatalogo, edicion }) {
  const [comentando, setComentando] = useState(false);
  const { nombre, elegido, cantidad, comentario, otro, producto } = fila;
  const numero = Number(cantidad) || 1;

  return (
    <div className={`${estilos.fila} ${elegido ? estilos.elegida : ""}`}>
      <div className={estilos.principal}>
        <button data-guia="marcar" className={estilos.marcar} onClick={marcar} aria-pressed={elegido}>
          <span className={estilos.tilde}><Icono nombre="tilde" medida={16} grosor={3.5} /></span>
          <span className={estilos.nombre}>{nombre}{autores && <small>{autores}</small>}</span>
        </button>

        {elegido && !comentario && !comentando && (
          <button data-guia="comentar" className={estilos.icono} onClick={() => setComentando(true)} aria-label={`Agregar comentario a ${nombre}`}>
            <Icono nombre="lapiz" medida={20} />
          </button>
        )}

        {elegido && (
          <div data-guia="cantidad" className={estilos.cantidad}>
            <button
              className={estilos.icono}
              onClick={() => (numero > 1 ? cambiar({ cantidad: numero - 1 }) : marcar())}
              aria-label={numero > 1 ? `Uno menos de ${nombre}` : `Sacar ${nombre}`}
            >
              <Icono nombre="menos" />
            </button>
            <input
              type="number"
              min="1"
              inputMode="numeric"
              value={cantidad}
              onFocus={e => e.target.select()}
              onChange={e => cambiar({ cantidad: e.target.value === "" ? "" : Number(e.target.value) })}
              onBlur={() => { if (!(cantidad > 0)) cambiar({ cantidad: 1 }); }}
              aria-label={`Cantidad de ${nombre}`}
            />
            <button className={estilos.icono} onClick={() => cambiar({ cantidad: numero + 1 })} aria-label={`Uno más de ${nombre}`}>
              <Icono nombre="mas" />
            </button>
          </div>
        )}
      </div>

      {elegido && (comentario || comentando) && (
        <div className={estilos.extra}>
          <input
            autoFocus={comentando}
            value={comentario}
            placeholder="Agregar comentario"
            // ✅ si se borra todo, el campo sigue abierto hasta salir
            onFocus={() => setComentando(true)}
            onBlur={() => setComentando(false)}
            onChange={e => cambiar({ comentario: e.target.value })}
            aria-label={`Comentario de ${nombre}`}
          />
        </div>
      )}

      {otro && (
        <div className={estilos.extra}>
          <small>Solo en esta lista</small>
          <button className={estilos.enlace} onClick={guardarEnCatalogo} aria-label={`Editar o guardar ${nombre}`}>
            Editar o guardar
          </button>
        </div>
      )}

      {edicion && producto && <Edicion producto={producto} {...edicion} />}
    </div>
  );
}
