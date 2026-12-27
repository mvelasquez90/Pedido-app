import { useEffect, useState } from "react";
import toast from "react-hot-toast";
import ancho from "./Ancho.module.css";
import estilos from "./Detalle.module.css";
import Icono from "./Icono";
import pantalla from "./Pantalla.module.css";
import SearchBar from "./SearchBar";
import { cargarCatalogo } from "../services/hogar";
import { guardarMarcas } from "../services/db";
import { searchProducts } from "../utils/search";
import { normalizarNombre } from "../utils/similares";
import { buscarTipo } from "../utils/tipos";
import {
  buscarOpciones,
  claveOpcion,
  describirOpcion,
  limpiarMarcas,
  proponerMarcas,
  sugerirValeIr
} from "../utils/marcas";

const ESTADOS = {
  cambios: { texto: "Sin guardar", color: "#e08a00" },
  guardadas: { texto: "Guardado", color: "var(--verde)" },
  propuesta: { texto: "Propuesta", color: "var(--gris)" },
  revisar: { texto: "Para revisar", color: "#e08a00" },
  vacio: { texto: "Sin marcas", color: "#888" },
  tipo: { texto: "Todas las marcas", color: "var(--verde)" }
};

const FILTROS = [
  ["todos", "Todos", () => true],
  ["revisar", "Para revisar", f => f.estado === "revisar"],
  ["guardar", "Sin guardar", f => f.estado === "propuesta" || f.estado === "cambios"],
  ["vacio", "Sin marcas", f => f.estado !== "tipo" && !f.marcas.length]
];

function BuscadorMarcas({ nombre, compras, elegidas, agregar, cerrar }) {
  const [texto, setTexto] = useState("");
  // ✅ undefined: cargando; null: no está disponible
  const [catalogo, setCatalogo] = useState();

  useEffect(() => {
    cargarCatalogo().then(setCatalogo).catch(error => {
      console.error(error);
      setCatalogo(null);
      toast.error("No se pudieron cargar los productos de los supermercados");
    });
  }, []);

  const escrito = texto.trim();
  const resultados = buscarOpciones(escrito, compras, catalogo?.productos);

  return (
    <div className={estilos.separado}>
      <div style={{ display: "flex", gap: 8 }}>
        <input
          autoFocus
          value={texto}
          onChange={e => setTexto(e.target.value)}
          placeholder="Marca, tipo o tamaño"
          aria-label={`Buscar marca para ${nombre}`}
          className={estilos.campo}
        />
        <button onClick={cerrar} className={estilos.boton}>Listo</button>
      </div>

      {escrito.length >= 3 && (
        <div className={estilos.resultados}>
          {resultados.map(({ opcion, detalle }) => {
            const elegida = elegidas.has(claveOpcion(opcion));
            return (
              <button
                key={claveOpcion(opcion)}
                disabled={elegida}
                onClick={() => agregar(opcion)}
                className={`${estilos.desplegar} ${estilos.linea}`}
              >
                {describirOpcion(opcion)}
                <div className={elegida ? estilos.oferta : estilos.texto}>{elegida ? "Ya está elegida" : detalle}</div>
              </button>
            );
          })}

          {!catalogo && (
            <div className={estilos.texto}>
              {catalogo === undefined
                ? "Buscando en los supermercados..."
                : "No se pudieron cargar los supermercados: solo busco en sus compras."}
            </div>
          )}

          <button
            onClick={() => {
              agregar({ nombre: escrito });
              setTexto("");
            }}
            className={`${estilos.boton} ${estilos.ancho}`}
          >
            Agregar "{escrito}" como está escrito
          </button>
        </div>
      )}
    </div>
  );
}

function Editor({ producto, marcas, estado, compras, cambiar, descartar, guardar, guardando }) {
  const [buscando, setBuscando] = useState(null);

  // ✅ siempre hay al menos un grupo donde agregar marcas
  const alDia = estado === "guardadas" || estado === "tipo";
  const grupos = marcas.length ? marcas : [{ variedad: "", soloOferta: false, opciones: [] }];

  function actualizar(indice, cambios) {
    cambiar(grupos.map((g, i) => (i === indice ? { ...g, ...cambios } : g)));
  }

  return (
    <div className={estilos.separado}>
      {estado === "revisar" && (
        <div className={estilos.texto}>
          Lo encontré por el nombre en sus compras. Sacá lo que no corresponda antes de guardar.
        </div>
      )}

      {grupos.map((g, i) => (
        <div
          key={i}
          className={estilos.editor}
        >
          {grupos.length > 1 && (
            <div style={{ display: "flex", gap: 4, marginBottom: 6 }}>
              <input
                value={g.variedad}
                onChange={e => actualizar(i, { variedad: e.target.value })}
                placeholder="Variedad (ej.: manzana)"
                aria-label="Nombre de la variedad"
                className={estilos.campo}
                style={{ fontWeight: 600 }}
              />
              <button
                onClick={() => {
                  setBuscando(null);
                  cambiar(grupos.filter((_, j) => j !== i));
                }}
                aria-label={`Quitar variedad ${g.variedad}`}
                className={estilos.quitar}
              >
                <Icono nombre="borrar" medida={20} />
              </button>
            </div>
          )}

          {!g.opciones.length && (
            <div className={estilos.texto}>
              {estado === "tipo"
                ? "Se comparan todas las marcas, por kilo. Si agregás alguna, se comparan solo esas."
                : "Sin marcas elegidas: sirve cualquiera."}
            </div>
          )}

          {g.opciones.map(o => (
            <div key={claveOpcion(o)} className={estilos.renglon} style={{ padding: 0 }}>
              <div className={estilos.crece}>
                {describirOpcion(o)}
                {!o.ean && (
                  <div className={estilos.texto}>
                    Sin código de barras: el precio se busca por nombre
                  </div>
                )}
              </div>
              <button
                onClick={() => actualizar(i, {
                  opciones: g.opciones.filter(x => claveOpcion(x) !== claveOpcion(o))
                })}
                aria-label={`Quitar ${describirOpcion(o)}`}
                className={estilos.quitar}
              >
                <Icono nombre="cruz" medida={20} />
              </button>
            </div>
          ))}

          {buscando === i ? (
            <BuscadorMarcas
              nombre={producto.nombre}
              compras={compras}
              elegidas={new Set(g.opciones.map(claveOpcion))}
              agregar={o => actualizar(i, { opciones: [...g.opciones, o] })}
              cerrar={() => setBuscando(null)}
            />
          ) : (
            <button
              data-guia="agregar-marca"
              onClick={() => setBuscando(i)}
              className={`${estilos.boton} ${estilos.separado}`}
            >
              Agregar marca o tamaño
            </button>
          )}

          <label data-guia="solo-oferta" className={estilos.casilla}>
            <input
              type="checkbox"
              checked={g.soloOferta}
              onChange={e => actualizar(i, { soloOferta: e.target.checked })}
            />
            Comprar solo si está en oferta
          </label>

          <label data-guia="vale-ir" className={estilos.casilla}>
            <input
              type="checkbox"
              checked={g.valeIr ?? sugerirValeIr(g.opciones)}
              onChange={e => actualizar(i, { valeIr: e.target.checked })}
            />
            Vale la pena ir a otro súper solo por esto
          </label>
        </div>
      ))}

      <button
        data-guia="variedad"
        onClick={() => {
          setBuscando(null);
          cambiar([...grupos, { variedad: "", soloOferta: false, opciones: [] }]);
        }}
        className={`${estilos.boton} ${estilos.ancho}`}
      >
        Agregar otra variedad
      </button>

      <div className={estilos.grupo}>
        <button
          data-guia="guardar-marcas"
          onClick={guardar}
          disabled={guardando || alDia}
          className={estilos.principal}
        >
          {guardando ? "Guardando..." : estado === "guardadas" ? "Guardado" : "Guardar"}
        </button>
        {estado === "cambios" && (
          <button onClick={descartar} className={estilos.boton}>Deshacer</button>
        )}
      </div>
    </div>
  );
}

// `porRevisar`: nombres que manda el comparador, para mostrar solo esos.
export default function Marcas({
  productos,
  hogar,
  subirHogar,
  porRevisar,
  verTodas,
  volver,
  borradores,
  setBorradores
}) {
  const [busqueda, setBusqueda] = useState("");
  const [filtro, setFiltro] = useState("todos");
  const [abierto, setAbierto] = useState(null);
  const [guardando, setGuardando] = useState(false);

  const pedidos = porRevisar && new Set(porRevisar.map(normalizarNombre));

  const filas = productos
    .filter(p => !pedidos || pedidos.has(normalizarNombre(p.nombre)))
    .map(p => {
      const propuesta = p.marcas ? null : proponerMarcas(p.nombre, hogar, productos);
      const marcas = borradores[p.id] || p.marcas || propuesta?.marcas || [];
      const estado = borradores[p.id] ? "cambios"
        : !p.marcas?.length && buscarTipo(p.nombre) ? "tipo"
        : p.marcas ? "guardadas"
        : !propuesta ? "vacio"
        : propuesta.confirmada ? "propuesta" : "revisar";
      return { id: p.id, nombre: p.nombre, categoria: p.categoria, marcas, estado };
    })
    .sort((a, b) => a.nombre.localeCompare(b.nombre, "es"));

  const propuestas = filas.filter(f => f.estado === "propuesta");

  const visibles = searchProducts(filas, busqueda.trim()).filter(f =>
    // ✅ el abierto no desaparece al editarlo
    f.id === abierto || FILTROS.find(([clave]) => clave === filtro)[2](f)
  );

  function descartar(ids) {
    setBorradores(prev =>
      Object.fromEntries(Object.entries(prev).filter(([id]) => !ids.includes(id)))
    );
  }

  async function guardar(elegidas) {
    setGuardando(true);
    try {
      await guardarMarcas(elegidas.map(f => ({ id: f.id, nombre: f.nombre, marcas: limpiarMarcas(f.marcas) })));
      descartar(elegidas.map(f => f.id));
      toast.success(elegidas.length === 1
        ? `Marcas de ${elegidas[0].nombre} guardadas`
        : `Marcas de ${elegidas.length} productos guardadas`);
    } catch (error) {
      console.error(error);
      toast.error("No se pudieron guardar las marcas");
    } finally {
      setGuardando(false);
    }
  }

  return (
    <div className={estilos.pantalla}>
      <h1 className={pantalla.titulo}>Marcas</h1>
      <p className={estilos.texto} style={{ marginBottom: 12 }}>
        Entre las marcas y tamaños que elijas, se va a buscar el más barato por kilo, litro o metro.
      </p>

      {pedidos ? (
        <div className={estilos.tarjeta}>
          <div>
            <b>{filas.length === 1 ? "1 producto de tu compra" : `${filas.length} productos de tu compra`}</b>
            <br />
            Tocá cada uno para ver o cambiar sus marcas, y guardalo.
          </div>
          <div className={estilos.grupo}>
            <button onClick={volver} className={estilos.boton}>Volver a comparar</button>
            <button onClick={verTodas} className={estilos.boton}>Ver todos</button>
          </div>
        </div>
      ) : (
        <SearchBar value={busqueda} onChange={setBusqueda} />
      )}

      <div data-guia="filtros-marcas" className={estilos.filtros} hidden={Boolean(pedidos)}>
        {FILTROS.map(([clave, texto, cumple]) => (
          <button
            key={clave}
            onClick={() => {
              setAbierto(null);
              setFiltro(clave);
            }}
            aria-pressed={filtro === clave}
            className={estilos.boton}
          >
            {texto} ({filas.filter(cumple).length})
          </button>
        ))}
      </div>

      {subirHogar && !pedidos && (
        <button onClick={subirHogar} className={`${estilos.boton} ${estilos.ancho}`}>
          Subir propuesta e historial a Firebase
        </button>
      )}

      {propuestas.length > 0 && (
        <button
          disabled={guardando}
          onClick={() => {
            if (confirm(`¿Guardar las marcas propuestas de ${propuestas.length === 1 ? "1 producto" : `${propuestas.length} productos`}? Después podés cambiarlas.`)) {
              guardar(propuestas);
            }
          }}
          data-guia="propuestas"
          className={`${estilos.principal} ${estilos.separado}`}
        >
          {propuestas.length === 1 ? "Guardar la propuesta" : `Guardar las ${propuestas.length} propuestas`}
        </button>
      )}

      {!visibles.length && (
        <div className={`${estilos.texto} ${estilos.centrado}`}>
          No hay productos para mostrar
        </div>
      )}

      <div className={ancho.grilla}>
      {visibles.map(f => {
        const { texto, color } = ESTADOS[f.estado];
        const desplegado = abierto === f.id;
        const resumen = f.marcas
          .map(m => m.variedad || m.opciones.map(o => describirOpcion(o)).join(" · "))
          .join(" / ");

        return (
          <div key={f.id} className={estilos.tarjeta}>
            <button
              className={estilos.desplegar}
              onClick={() => setAbierto(desplegado ? null : f.id)}
              data-guia="marca-producto"
              aria-expanded={desplegado}
            >
              <span className={estilos.extremos}>
                <b className={estilos.crece}>{f.nombre}</b>
                <span className={estilos.estado} style={{ "--punto": color }}>{texto}</span>
              </span>
              {!desplegado && resumen && <div className={`${estilos.texto} ${estilos.recorte}`}>{resumen}</div>}
            </button>

            {desplegado && (
              <Editor
                producto={f}
                marcas={f.marcas}
                estado={f.estado}
                compras={hogar?.compras}
                cambiar={marcas => setBorradores(prev => ({ ...prev, [f.id]: marcas }))}
                descartar={() => descartar([f.id])}
                guardar={() => guardar([f])}
                guardando={guardando}
              />
            )}
          </div>
        );
      })}
      </div>
    </div>
  );
}
