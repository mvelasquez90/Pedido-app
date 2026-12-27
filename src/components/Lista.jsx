import { useMemo, useState } from "react";
import toast from "react-hot-toast";
import * as db from "../services/db";
import { autoresDe } from "../utils/cambios";
import { armarGrupos, CATEGORIAS } from "../utils/lista";
import { buscarIgual } from "../utils/similares";
import AgregarProducto from "./AgregarProducto";
import FilaProducto from "./FilaProducto";
import Icono from "./Icono";
import estilos from "./Lista.module.css";
import pantalla from "./Pantalla.module.css";

async function guardarCambios(producto, cambios) {
  try {
    await db.editarProducto(producto, cambios);
    toast.success("Producto actualizado");
  } catch (error) {
    console.error(error);
    toast.error("No se pudo guardar el cambio");
  }
}

async function borrarProducto(producto) {
  if (!confirm(`¿Borrar "${producto.nombre}" del catálogo?`)) return;
  try {
    await db.borrarProducto(producto);
    toast.success("Producto borrado");
  } catch (error) {
    console.error(error);
    toast.error("No se pudo borrar el producto");
  }
}

const EDICION = { guardar: guardarCambios, borrar: borrarProducto };

// Productos del catálogo y escritos a mano, en una sola lista.
export default function Lista({ titulo, productos, datos, setDatos, otros, setOtros, agregarProducto, usarExistente, hogar, nombres, devMode }) {
  const [texto, setTexto] = useState("");
  const [filtro, setFiltro] = useState("todos");
  const [agregando, setAgregando] = useState(null);

  const grupos = useMemo(
    () => armarGrupos({ productos, datos, otros, texto, filtro }),
    [productos, datos, otros, texto, filtro]
  );
  const elegidos = productos.filter(p => datos[p.id]?.checked).length + otros.length;
  const escrito = texto.trim();
  const sePuedeAgregar = escrito && !buscarIgual(escrito, productos) && !buscarIgual(escrito, otros);

  function cambiar({ producto, otro }, cambios) {
    if (otro) {
      setOtros(prev => prev.map(o => (o === otro ? { ...o, ...cambios } : o)));
      return;
    }
    setDatos(prev => ({
      ...prev,
      [producto.id]: { ...prev[producto.id], producto: producto.nombre, ...cambios }
    }));
  }

  function marcar(fila) {
    if (!fila.otro) {
      cambiar(fila, { checked: !fila.elegido, cantidad: fila.elegido ? fila.cantidad : fila.cantidad || 1 });
      return;
    }
    // ✅ lo escrito a mano no está en el catálogo: al sacarlo, se puede recuperar
    setOtros(prev => prev.filter(o => o !== fila.otro));
    toast(t => (
      <span>
        {fila.nombre} se sacó de la lista{" "}
        <button
          onClick={() => {
            setOtros(prev => [...prev, fila.otro]);
            toast.dismiss(t.id);
          }}
          style={{ padding: 10, border: "none", background: "none", color: "#17693f", fontWeight: 700, cursor: "pointer" }}
        >
          Deshacer
        </button>
      </span>
    ));
  }

  return (
    <div className={estilos.lista}>
      <h1 className={pantalla.titulo}>{titulo}</h1>
      <div data-guia="buscar-lista" className={estilos.buscador}>
        <Icono nombre="buscar" />
        <input
          value={texto}
          onChange={e => setTexto(e.target.value)}
          placeholder="Buscar o agregar un producto"
          aria-label="Buscar o agregar un producto"
          enterKeyHint="search"
        />
        {texto && (
          <button className={estilos.icono} onClick={() => setTexto("")} aria-label="Borrar la búsqueda">
            <Icono nombre="cruz" />
          </button>
        )}
      </div>

      <div data-guia="filtros-lista" className={estilos.filtros} role="group" aria-label="Qué productos ver">
        {[{ id: "todos", nombre: "Todos" }, { id: "elegidos", nombre: `Elegidos (${elegidos})` }, ...CATEGORIAS].map(f => (
          <button
            key={f.id}
            className={estilos.filtro}
            aria-pressed={!escrito && filtro === f.id}
            onClick={() => { setFiltro(f.id); setTexto(""); }}
          >
            {f.nombre}
          </button>
        ))}
      </div>

      {grupos.map(g => (
        <section key={g.id}>
          <h2 className={estilos.titulo}>{g.nombre}</h2>
          <div className={estilos.productos}>
          {g.filas.map(f => (
            <FilaProducto
              key={f.clave}
              fila={f}
              autores={f.producto && autoresDe(f.producto, nombres)}
              marcar={() => marcar(f)}
              cambiar={cambios => cambiar(f, cambios)}
              guardarEnCatalogo={() => setAgregando({ previo: f.otro })}
              edicion={devMode ? EDICION : null}
            />
          ))}
          </div>
        </section>
      ))}

      {!grupos.length && !escrito && (
        <p className={estilos.vacio}>
          {filtro === "elegidos" ? "Todavía no elegiste productos." : "No hay productos para mostrar."}
        </p>
      )}

      {sePuedeAgregar && (
        <button className={estilos.agregar} onClick={() => setAgregando({ inicial: escrito })}>
          <Icono nombre="mas" />
          Agregar “{escrito}”
        </button>
      )}

      {agregando && (
        <AgregarProducto
          inicial={agregando.inicial || ""}
          previo={agregando.previo}
          productos={productos}
          otros={otros}
          hogar={hogar}
          agregar={agregarProducto}
          usarExistente={usarExistente}
          cerrar={listo => {
            setAgregando(null);
            if (listo) setTexto("");
          }}
        />
      )}
    </div>
  );
}
