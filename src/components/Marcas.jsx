import { useEffect, useState } from "react";
import toast from "react-hot-toast";
import estilos from "./Pantalla.module.css";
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

const ICONOS = { alimentos: "🍎", limpieza: "🧼" };

const ESTADOS = {
  cambios: { texto: "Sin guardar", color: "#FF9800" },
  guardadas: { texto: "Guardado", color: "var(--verde)" },
  propuesta: { texto: "Propuesta", color: "var(--gris)" },
  revisar: { texto: "Para revisar", color: "#FF9800" },
  vacio: { texto: "Sin marcas", color: "#888" },
  tipo: { texto: "Todas las marcas", color: "var(--verde)" }
};

const FILTROS = [
  ["todos", "Todos", () => true],
  ["revisar", "Para revisar", f => f.estado === "revisar"],
  ["guardar", "Sin guardar", f => f.estado === "propuesta" || f.estado === "cambios"],
  ["vacio", "Sin marcas", f => f.estado !== "tipo" && !f.marcas.length]
];

function boton(fondo, extra) {
  return {
    padding: "8px 12px",
    borderRadius: 8,
    border: "none",
    background: fondo,
    color: "var(--sobre-verde)",
    fontSize: 13,
    fontWeight: 600,
    cursor: "pointer",
    ...extra
  };
}

function botonSimple(theme, extra) {
  return {
    padding: "8px 12px",
    borderRadius: 8,
    border: `1px solid ${theme.subText}`,
    background: "transparent",
    color: theme.text,
    fontSize: 13,
    cursor: "pointer",
    ...extra
  };
}

function campo(theme) {
  return {
    width: "100%",
    minWidth: 0,
    padding: "8px 10px",
    borderRadius: 8,
    border: `1px solid ${theme.subText}`,
    background: theme.background,
    color: theme.text,
    fontSize: 14,
    boxSizing: "border-box"
  };
}

function BuscadorMarcas({ nombre, compras, elegidas, agregar, cerrar, theme }) {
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
    <div style={{ marginTop: 8 }}>
      <div style={{ display: "flex", gap: 6 }}>
        <input
          autoFocus
          value={texto}
          onChange={e => setTexto(e.target.value)}
          placeholder="Marca, tipo o tamaño"
          aria-label={`Buscar marca para ${nombre}`}
          style={campo(theme)}
        />
        <button onClick={cerrar} style={botonSimple(theme)}>Listo</button>
      </div>

      {escrito.length >= 3 && (
        <div style={{ maxHeight: 260, overflowY: "auto", marginTop: 6 }}>
          {resultados.map(({ opcion, detalle }) => {
            const elegida = elegidas.has(claveOpcion(opcion));
            return (
              <button
                key={claveOpcion(opcion)}
                disabled={elegida}
                onClick={() => agregar(opcion)}
                style={{
                  display: "block",
                  width: "100%",
                  padding: "8px 4px",
                  border: "none",
                  borderBottom: `1px solid ${theme.card}`,
                  background: "transparent",
                  color: theme.text,
                  textAlign: "left",
                  fontSize: 13,
                  opacity: elegida ? 0.6 : 1,
                  cursor: elegida ? "default" : "pointer"
                }}
              >
                {elegida ? "✅" : "➕"} {describirOpcion(opcion)}
                <div style={{ fontSize: 11, color: theme.subText }}>{detalle}</div>
              </button>
            );
          })}

          {!catalogo && (
            <div style={{ padding: 8, fontSize: 12, color: theme.subText }}>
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
            style={botonSimple(theme, { width: "100%", marginTop: 6 })}
          >
            Agregar "{escrito}" como está escrito
          </button>
        </div>
      )}
    </div>
  );
}

function Editor({ producto, marcas, estado, compras, cambiar, descartar, guardar, guardando, theme }) {
  const [buscando, setBuscando] = useState(null);

  // ✅ siempre hay al menos un grupo donde agregar marcas
  const alDia = estado === "guardadas" || estado === "tipo";
  const grupos = marcas.length ? marcas : [{ variedad: "", soloOferta: false, opciones: [] }];

  function actualizar(indice, cambios) {
    cambiar(grupos.map((g, i) => (i === indice ? { ...g, ...cambios } : g)));
  }

  return (
    <div style={{ padding: "0 12px 12px" }}>
      {estado === "revisar" && (
        <div style={{ fontSize: 12, lineHeight: 1.4, marginBottom: 8, color: theme.subText }}>
          Lo encontré por el nombre en sus compras. Sacá lo que no corresponda antes de guardar.
        </div>
      )}

      {grupos.map((g, i) => (
        <div
          key={i}
          style={{
            background: theme.background,
            borderRadius: 10,
            padding: 10,
            marginBottom: 8
          }}
        >
          {grupos.length > 1 && (
            <div style={{ display: "flex", gap: 6, marginBottom: 6 }}>
              <input
                value={g.variedad}
                onChange={e => actualizar(i, { variedad: e.target.value })}
                placeholder="Variedad (ej.: manzana)"
                aria-label="Nombre de la variedad"
                style={{ ...campo(theme), fontWeight: 600 }}
              />
              <button
                onClick={() => {
                  setBuscando(null);
                  cambiar(grupos.filter((_, j) => j !== i));
                }}
                aria-label={`Quitar variedad ${g.variedad}`}
                style={botonSimple(theme)}
              >
                🗑️
              </button>
            </div>
          )}

          {!g.opciones.length && (
            <div style={{ fontSize: 13, color: theme.subText }}>
              {estado === "tipo"
                ? "Se comparan todas las marcas, por kilo. Si agregás alguna, se comparan solo esas."
                : "Sin marcas elegidas: sirve cualquiera."}
            </div>
          )}

          {g.opciones.map(o => (
            <div
              key={claveOpcion(o)}
              style={{ display: "flex", alignItems: "center", gap: 8, padding: "4px 0" }}
            >
              <div style={{ flex: 1, minWidth: 0, fontSize: 14, lineHeight: 1.3, overflowWrap: "anywhere" }}>
                {describirOpcion(o)}
                {!o.ean && (
                  <div style={{ fontSize: 11, color: theme.subText }}>
                    Sin código de barras: el precio se busca por nombre
                  </div>
                )}
              </div>
              <button
                onClick={() => actualizar(i, {
                  opciones: g.opciones.filter(x => claveOpcion(x) !== claveOpcion(o))
                })}
                aria-label={`Quitar ${describirOpcion(o)}`}
                style={{
                  width: 32,
                  height: 32,
                  flexShrink: 0,
                  border: "none",
                  borderRadius: 8,
                  background: "transparent",
                  color: "var(--rojo)",
                  cursor: "pointer"
                }}
              >
                ✖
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
              theme={theme}
            />
          ) : (
            <button
              onClick={() => setBuscando(i)}
              style={botonSimple(theme, { marginTop: 6 })}
            >
              ➕ Agregar marca o tamaño
            </button>
          )}

          <label style={{ display: "flex", alignItems: "center", gap: 6, marginTop: 10, fontSize: 13 }}>
            <input
              type="checkbox"
              checked={g.soloOferta}
              onChange={e => actualizar(i, { soloOferta: e.target.checked })}
            />
            Comprar solo si está en oferta
          </label>

          <label style={{ display: "flex", alignItems: "center", gap: 6, marginTop: 8, fontSize: 13 }}>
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
        onClick={() => {
          setBuscando(null);
          cambiar([...grupos, { variedad: "", soloOferta: false, opciones: [] }]);
        }}
        style={botonSimple(theme, { width: "100%" })}
      >
        ➕ Agregar otra variedad
      </button>

      <div style={{ display: "flex", gap: 8, marginTop: 10 }}>
        <button
          onClick={guardar}
          disabled={guardando || alDia}
          style={boton("var(--verde)", { flex: 1, opacity: guardando || alDia ? 0.5 : 1 })}
        >
          {guardando ? "Guardando..." : estado === "guardadas" ? "Guardado" : "Guardar"}
        </button>
        {estado === "cambios" && (
          <button onClick={descartar} style={botonSimple(theme)}>Deshacer</button>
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
  setBorradores,
  theme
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
      await guardarMarcas(elegidas.map(f => ({ id: f.id, marcas: limpiarMarcas(f.marcas) })));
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
    <div>
      <h1 className={estilos.titulo}>Marcas</h1>
      <p style={{ margin: "0 0 10px", fontSize: 13, lineHeight: 1.4, color: theme.subText }}>
        Entre las marcas y tamaños que elijas, se va a buscar el más barato por kilo, litro o metro.
      </p>

      {pedidos ? (
        <div style={{ background: theme.card, borderRadius: 10, padding: 12, marginBottom: 10 }}>
          <div style={{ fontSize: 14, lineHeight: 1.4, marginBottom: 8 }}>
            <b>{filas.length === 1 ? "1 producto de tu compra" : `${filas.length} productos de tu compra`}</b>
            <br />
            Tocá cada uno para ver o cambiar sus marcas, y guardalo.
          </div>
          <div style={{ display: "flex", gap: 6 }}>
            <button onClick={volver} style={botonSimple(theme, { flex: 1 })}>Volver a comparar</button>
            <button onClick={verTodas} style={botonSimple(theme, { flex: 1 })}>Ver todos</button>
          </div>
        </div>
      ) : (
        <div style={{ background: theme.card, borderRadius: 12 }}>
          <SearchBar value={busqueda} onChange={setBusqueda} />
        </div>
      )}

      <div style={{ display: pedidos ? "none" : "grid", gridTemplateColumns: "1fr 1fr", gap: 6, margin: "10px 0" }}>
        {FILTROS.map(([clave, texto, cumple]) => (
          <button
            key={clave}
            onClick={() => {
              setAbierto(null);
              setFiltro(clave);
            }}
            aria-pressed={filtro === clave}
            style={botonSimple(theme, {
              padding: "8px 4px",
              ...(filtro === clave && { background: "var(--verde)", border: "1px solid var(--verde)", color: "var(--sobre-verde)" })
            })}
          >
            {texto} ({filas.filter(cumple).length})
          </button>
        ))}
      </div>

      {subirHogar && !pedidos && (
        <button onClick={subirHogar} style={botonSimple(theme, { width: "100%", marginBottom: 10 })}>
          ☁️ Subir propuesta e historial a Firebase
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
          style={boton("var(--verde)", { width: "100%", marginBottom: 10 })}
        >
          {propuestas.length === 1 ? "Guardar la propuesta" : `Guardar las ${propuestas.length} propuestas`}
        </button>
      )}

      {!visibles.length && (
        <div style={{ padding: 20, textAlign: "center", fontSize: 14, color: theme.subText }}>
          No hay productos para mostrar
        </div>
      )}

      {visibles.map(f => {
        const { texto, color } = ESTADOS[f.estado];
        const desplegado = abierto === f.id;
        const resumen = f.marcas
          .map(m => m.variedad || m.opciones.map(o => describirOpcion(o)).join(" · "))
          .join(" / ");

        return (
          <div key={f.id} style={{ background: theme.card, borderRadius: 10, marginBottom: 6 }}>
            <button
              onClick={() => setAbierto(desplegado ? null : f.id)}
              aria-expanded={desplegado}
              style={{
                display: "block",
                width: "100%",
                padding: 12,
                border: "none",
                background: "transparent",
                color: theme.text,
                textAlign: "left",
                cursor: "pointer"
              }}
            >
              <div style={{ display: "flex", justifyContent: "space-between", gap: 8, fontSize: 15 }}>
                <b>{ICONOS[f.categoria]} {f.nombre}</b>
                <span style={{ fontSize: 12, whiteSpace: "nowrap" }}>
                  <span style={{ color }}>●</span> {texto}
                </span>
              </div>
              {!desplegado && resumen && (
                <div style={{
                  marginTop: 2,
                  fontSize: 12,
                  color: theme.subText,
                  overflow: "hidden",
                  textOverflow: "ellipsis",
                  whiteSpace: "nowrap"
                }}>
                  {resumen}
                </div>
              )}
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
                theme={theme}
              />
            )}
          </div>
        );
      })}
    </div>
  );
}
