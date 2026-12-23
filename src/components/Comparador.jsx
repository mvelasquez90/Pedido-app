import { useEffect, useMemo, useState } from "react";
import toast from "react-hot-toast";
import { cargarCatalogo } from "../services/hogar";
import { leerPreciosWeb, pedirPreciosWeb } from "../services/web";
import { armarRenglones, comparar, juntarCantidades } from "../utils/comparador";
import { FAVORITO_JUMBO } from "../utils/favorito";
import { describirSucursal, fechaCorta, pesos, POR_MEDIDA, porMedida } from "../utils/formato";
import { normalizarItem } from "../utils/items";
import { describirOpcion } from "../utils/marcas";
import { SUPERMERCADOS } from "../utils/opciones";
import BuscarPrecio from "./BuscarPrecio";
import estilos from "./Pantalla.module.css";
import PromosBancarias from "./PromosBancarias";
import { armarCarrito, armarPedidos, CON_BUSCADOR, CON_CARRITO, CON_FAVORITO, CON_WEB, enlaceBusqueda } from "../utils/web";

function nombreRenglon({ producto, variedad }) {
  return variedad ? `${producto} ${variedad}` : producto;
}

// "Café, Coca y 3 más"
function resumir(nombres) {
  const visibles = nombres.slice(0, 3).join(", ");
  return nombres.length > 3 ? `${visibles} y ${nombres.length - 3} más` : visibles;
}

// "Carrefour, MasOnline y Jumbo"
function enumerar(cadenas) {
  return new Intl.ListFormat("es").format(cadenas.map(c => SUPERMERCADOS[c]));
}

function armarTexto({ supermercados, soloAfuera, sinPrecio, agotados, total }, sinMarcas, fecha) {
  const partes = supermercados.map(s => [
    `*${SUPERMERCADOS[s.cadena]}* - ${describirSucursal(s.sucursal)}`,
    ...s.compras.map(c => {
      const comentario = c.comentario.trim() ? ` (${c.comentario.trim()})` : "";
      return `- ${c.cantidad} x ${describirOpcion(c.opcion)}${comentario}: ${pesos(c.total)}`;
    }),
    `Total: ${pesos(s.total)}`,
    ...(s.armado ? [`Más el armado del pedido: ${pesos(s.armado)}`] : [])
  ].join("\n"));

  const pendientes = [
    ...[...soloAfuera, ...agotados, ...sinPrecio].map(r => `- ${nombreRenglon(r)} x${r.cantidad}`),
    ...sinMarcas.map(i => `- ${i.producto} x${i.cantidad}`)
  ];
  if (pendientes.length) partes.push(["*Para resolver*", ...pendientes].join("\n"));

  partes.push(`Total estimado: ${pesos(total)}\nLos precios pueden cambiar. Oficiales del ${fechaCorta(fecha)}`);
  return partes.join("\n\n");
}

function Tarjeta({ titulo, theme, children }) {
  return (
    <section style={{ background: theme.card, borderRadius: 10, padding: 12, marginBottom: 10 }}>
      <h3 style={{ margin: "0 0 6px", fontSize: 15, color: "inherit" }}>{titulo}</h3>
      {children}
    </section>
  );
}

function Sugerida({ sugerida: s, cantidad, elegida, elegir, boton, theme }) {
  const medida = s.precioPorMedida && porMedida(s.precioPorMedida);
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 8, padding: "6px 0", borderTop: `1px solid ${theme.card}` }}>
      <div style={{ flex: 1, minWidth: 0, overflowWrap: "anywhere" }}>
        <b>{s.porcion ? medida : pesos(s.total / cantidad)}</b> · {SUPERMERCADOS[s.cadena]}
        <div style={{ fontSize: 12, color: theme.subText }}>
          {describirOpcion(s.opcion)}
          {!s.porcion && medida && ` · ${medida}`}
          {s.promo && " · 🏷️ en oferta"}
        </div>
        {s.ahorro > 0 && (
          <div style={{ fontSize: 12 }}>
            {s.ahorro}% menos por {POR_MEDIDA[s.precioPorMedida.unidad]}
            {!s.visitada && " · habría que ir a este supermercado"}
          </div>
        )}
      </div>
      {elegida ? <span aria-label="Elegida">✅</span> : (
        <button style={boton} onClick={elegir}>Elegir</button>
      )}
    </div>
  );
}

// Edición de un producto: vale solo para esta comparación.
function Editor({ compra, cadena, sugerencias, fijar, cambiar, elegirMarcas, cerrar, theme }) {
  const boton = {
    padding: "8px 10px",
    borderRadius: 8,
    border: `1px solid ${theme.subText}`,
    background: "transparent",
    color: theme.text,
    fontSize: 13,
    cursor: "pointer"
  };
  const [todas, setTodas] = useState(false);
  const { habituales: sugeridas, novedad } = sugerencias;
  const esElegida = s => s.cadena === cadena && s.opcion.ean === compra.opcion.ean;
  // ✅ al abrir, la mejor de cada supermercado y la elegida
  const principales = sugeridas.filter((s, i) =>
    esElegida(s) || sugeridas.findIndex(x => x.cadena === s.cadena) === i
  );
  const visibles = todas ? sugeridas : principales;

  const mostrar = s => (
    <Sugerida
      key={`${s.cadena}${s.opcion.ean}`}
      sugerida={s}
      cantidad={compra.cantidad}
      elegida={esElegida(s)}
      elegir={() => fijar(compra, { cadena: s.cadena, ean: s.opcion.ean, opcion: s.opcion })}
      boton={boton}
      theme={theme}
    />
  );

  return (
    <div style={{ marginTop: 8, padding: 10, borderRadius: 8, background: theme.background, fontSize: 13, lineHeight: 1.4 }}>
      <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
        <span style={{ flex: 1 }}>Cantidad</span>
        <button
          style={{ ...boton, width: 36 }}
          disabled={compra.cantidad <= 1}
          onClick={() => cambiar(compra.clave, compra.cantidad - 1)}
          aria-label="Uno menos"
        >
          −
        </button>
        <b style={{ minWidth: 20, textAlign: "center" }}>{compra.cantidad}</b>
        <button
          style={{ ...boton, width: 36 }}
          onClick={() => cambiar(compra.clave, compra.cantidad + 1)}
          aria-label="Uno más"
        >
          +
        </button>
      </div>

      <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginTop: 8 }}>
        {compra.fijada && (
          <button style={boton} onClick={() => fijar(compra, undefined)}>Volver a la recomendada</button>
        )}
        <button style={boton} onClick={() => cambiar(compra.clave, 0)}>Sacar de esta compra</button>
        {compra.enCatalogo && !compra.tipo && (
          <button style={boton} onClick={() => elegirMarcas([compra.producto])}>Cambiar marcas</button>
        )}
      </div>

      {novedad && (
        <>
          <div style={{ margin: "10px 0 4px", fontWeight: 600 }}>
            {novedad.promo ? "💡 Oferta de una opción que no compran siempre" : "Opción que no compran siempre"}
          </div>
          {mostrar(novedad)}
        </>
      )}

      <div style={{ margin: "10px 0 4px", color: theme.subText }}>Elegí cuál llevar y dónde:</div>
      {visibles.map(mostrar)}
      {sugeridas.length > principales.length && (
        <button style={{ ...boton, width: "100%", marginTop: 6 }} onClick={() => setTodas(!todas)}>
          {todas ? "Ver menos opciones" : `Ver las ${sugeridas.length} opciones`}
        </button>
      )}

      <button style={{ ...boton, width: "100%", marginTop: 10 }} onClick={cerrar}>▴ Cerrar</button>
    </div>
  );
}

function Compra({ compra, sugerida, abierta, abrir, theme, children }) {
  const { cantidad, opcion, total, promo, otros, otroTamano, conMas, sinComparar, unidad, precioPorMedida } = compra;
  const detalle = { fontSize: 12, lineHeight: 1.4, color: theme.subText };

  return (
    <div style={{
      padding: "8px 0",
      borderTop: `1px solid ${theme.background}`,
      ...(sugerida && {
        margin: "0 -8px",
        padding: 8,
        borderLeft: "4px solid #FFB300",
        background: "rgba(255, 179, 0, 0.18)"
      })
    }}>
      <button
        onClick={abrir}
        aria-expanded={abierta}
        style={{
          display: "flex",
          gap: 8,
          width: "100%",
          padding: 0,
          border: "none",
          background: "transparent",
          color: "inherit",
          font: "inherit",
          fontSize: 14,
          lineHeight: 1.3,
          textAlign: "left",
          cursor: "pointer"
        }}
      >
        <span style={{ flex: 1, minWidth: 0, overflowWrap: "anywhere" }}>
          <b>{cantidad} x</b> {describirOpcion(opcion)}
        </span>
        <b style={{ whiteSpace: "nowrap" }}>{pesos(total)} {abierta ? "▴" : "✏️"}</b>
      </button>

      <div style={detalle}>
        {nombreRenglon(compra)}
        {compra.comentario.trim() && ` · ${compra.comentario.trim()}`}
        {cantidad > 1 && ` · ${pesos(total / cantidad)} c/u`}
        {compra.fijada && " · elegido por vos"}
        {compra.porcion && ` · se vende por peso: calculado por ${compra.porcion} g`}
      </div>

      {sugerida && !abierta && (
        <div style={{ ...detalle, color: theme.text, fontWeight: 600 }}>
          💡 Hay otra opción en oferta: {sugerida.ahorro}% menos por {POR_MEDIDA[sugerida.precioPorMedida.unidad]}. Tocá para verla
        </div>
      )}

      {precioPorMedida && (
        <div style={{ ...detalle, color: theme.text, fontWeight: compra.tipo ? 600 : 400 }}>
          {porMedida(precioPorMedida)}
        </div>
      )}

      {promo && (
        <div style={{ ...detalle, color: theme.text }}>
          🏷️ En oferta{compra.web && " en la web"}
          {promo.minimo > 1 && ` llevando ${promo.minimo}: ${pesos(promo.precio)} cada uno`}
          {compra.deSocio && ` con Mi Carrefour`}
          {promo.hasta && ` hasta el ${fechaCorta(promo.hasta)}`}
        </div>
      )}
      {compra.totalSocio && (
        <div style={detalle}>💡 Con Mi Carrefour, {pesos(compra.totalSocio)}</div>
      )}
      {conMas && (
        <div style={detalle}>💡 Llevando {conMas.minimo}, {pesos(conMas.precio)} cada uno</div>
      )}
      {otroTamano && (
        <div style={detalle}>
          💡 {otroTamano.ahorro}% menos por {POR_MEDIDA[unidad]} que
          el de {otroTamano.medida[0].toLocaleString("es-AR")} {unidad}
        </div>
      )}
      {compra.dudoso && (
        <div style={detalle}>⚠️ Revisá el precio: es muy distinto entre supermercados</div>
      )}
      {!compra.tipo && otros.length > 0 && (
        <div style={detalle}>
          {otros.slice(0, 2).map(o =>
            `${SUPERMERCADOS[o.cadena]} ${pesos(o.total)}${o.mismo ? "" : " (otra opción)"}`
          ).join(" · ")}
        </div>
      )}
      {compra.fijadaSinStock && (
        <div style={{ ...detalle, color: theme.text }}>
          ⚠️ Lo que elegiste no está disponible en {SUPERMERCADOS[compra.fijadaSinStock.cadena]}: va lo recomendado
        </div>
      )}
      {compra.sinStock.length > 0 && (
        <div style={detalle}>No disponible en la web de {enumerar(compra.sinStock)}</div>
      )}
      {sinComparar.length > 0 && (
        <div style={detalle}>
          Sin precio oficial: {sinComparar.map(describirOpcion).join(", ")}
        </div>
      )}
      {children}
    </div>
  );
}

// Cómo crear el favorito que carga el carrito. Se hace una sola vez en cada dispositivo.
function AyudaFavorito({ cadena, theme }) {
  async function copiar() {
    try {
      await navigator.clipboard.writeText(FAVORITO_JUMBO);
      toast.success("Código copiado");
    } catch (error) {
      console.error(error);
      toast.error("No se pudo copiar el código");
    }
  }

  const boton = {
    display: "inline-block",
    padding: "8px 10px",
    borderRadius: 8,
    border: `1px solid ${theme.subText}`,
    background: "transparent",
    color: theme.text,
    fontSize: 13,
    textDecoration: "none",
    cursor: "pointer"
  };

  return (
    <details style={{ marginTop: 6, fontSize: 12, lineHeight: 1.4 }}>
      <summary style={{ cursor: "pointer" }}>Crear el favorito (una sola vez en cada dispositivo)</summary>
      <p style={{ margin: "6px 0", color: theme.subText }}>
        <b>En la PC:</b> mostrá la barra de favoritos (Ctrl + Shift + B) y arrastrá este botón hasta ahí:
      </p>
      {/* ✅ React no acepta enlaces "javascript:": se agrega a mano, solo para arrastrarlo */}
      <a
        ref={enlace => enlace?.setAttribute("href", FAVORITO_JUMBO)}
        onClick={e => {
          e.preventDefault();
          toast("Arrastralo a la barra de favoritos");
        }}
        style={{ ...boton, cursor: "grab" }}
      >
        Cargar {SUPERMERCADOS[cadena]}
      </a>
      <p style={{ margin: "10px 0 0", color: theme.subText }}><b>En el celular:</b></p>
      <ol style={{ margin: "6px 0", paddingLeft: 18, color: theme.subText }}>
        <li>Tocá "Copiar código".</li>
        <li>Guardá cualquier página en los favoritos del navegador.</li>
        <li>
          Editá ese favorito: de nombre poné <b>Cargar {SUPERMERCADOS[cadena]}</b> y, en la dirección,
          borrá todo y pegá el código.
        </li>
      </ol>
      <button onClick={copiar} style={boton}>Copiar código</button>
    </details>
  );
}

// Abre la web del supermercado con los productos cargados: ahí se elige el retiro y se paga.
// Con favorito es opcional y va plegado: lo principal es la lista de CompraGuiada.
function Carrito({ cadena, compras, web, theme }) {
  const { enlace, listos, faltan } = armarCarrito(cadena, compras, web);
  const detalle = { margin: "6px 0 0", fontSize: 12, lineHeight: 1.4, color: theme.subText };
  if (!enlace) return null;

  const conFavorito = Boolean(CON_FAVORITO[cadena]);
  const Marco = conFavorito ? "details" : "div";

  return (
    <Marco style={{ marginTop: 6, paddingTop: 10, borderTop: `1px solid ${theme.background}` }}>
      {conFavorito && (
        <summary style={{ fontSize: 13, color: theme.subText, cursor: "pointer" }}>
          Cargar todo junto (opcional, más cómodo en la PC)
        </summary>
      )}
      <a
        href={enlace}
        target="_blank"
        rel="noreferrer"
        style={{
          display: "block",
          marginTop: conFavorito ? 10 : 0,
          padding: 12,
          borderRadius: 8,
          background: "var(--verde)",
          color: "var(--sobre-verde)",
          fontSize: 14,
          fontWeight: 600,
          textAlign: "center",
          textDecoration: "none"
        }}
      >
        🛒 Armar carrito en {SUPERMERCADOS[cadena]} ({listos} de {compras.length})
      </a>
      {conFavorito ? (
        <>
          <p style={detalle}>
            Antes, iniciá sesión en su web y elegí la sucursal. Cuando se abra, tocá tu
            favorito <b>Cargar {SUPERMERCADOS[cadena]}</b>. En el celular, escribí ese nombre en la barra
            de direcciones y elegilo de la lista.
          </p>
          <AyudaFavorito cadena={cadena} theme={theme} />
        </>
      ) : (
        <p style={detalle}>
          Se abre la web del supermercado: ahí elegís el retiro y pagás. Si ya lo habías armado,
          vaciá el carrito antes, porque las cantidades se suman.
        </p>
      )}
      {faltan.length > 0 && (
        <p style={{ ...detalle, color: theme.text }}>
          ⚠️ No se {faltan.length === 1 ? "puede" : "pueden"} agregar así. Buscá a mano:{" "}
          {faltan.map(c => `${c.cantidad} x ${describirOpcion(c.opcion)}`).join("; ")}
        </p>
      )}
    </Marco>
  );
}

// Donde el carrito no se carga con un enlace: abre la búsqueda de cada producto y se va tildando.
function CompraGuiada({ cadena, compras, catalogo, agregados, tildar, theme }) {
  const listos = compras.filter(c => agregados[c.clave]).length;

  return (
    <details style={{ marginTop: 6, paddingTop: 10, borderTop: `1px solid ${theme.background}` }}>
      <summary style={{ fontSize: 14, fontWeight: 600, cursor: "pointer" }}>
        🛒 Comprar en la web de {SUPERMERCADOS[cadena]} ({listos} de {compras.length})
      </summary>
      <p style={{ margin: "6px 0", fontSize: 12, lineHeight: 1.4, color: theme.subText }}>
        Iniciá sesión en su web. Después, buscá cada producto, agregalo al carrito y tildalo acá.
        {cadena === "jumbo" && " Con tu cuenta puede haber descuentos que acá no se ven."}
      </p>
      {compras.map(c => (
        <div key={c.clave} style={{ display: "flex", alignItems: "center", gap: 8, padding: "6px 0", fontSize: 14 }}>
          <label style={{ display: "flex", alignItems: "center", gap: 8, flex: 1, minWidth: 0, lineHeight: 1.3 }}>
            <input
              type="checkbox"
              checked={Boolean(agregados[c.clave])}
              onChange={e => tildar(c.clave, e.target.checked)}
              style={{ width: 20, height: 20, flexShrink: 0 }}
            />
            <span style={{ minWidth: 0, overflowWrap: "anywhere", opacity: agregados[c.clave] ? 0.5 : 1 }}>
              <b>{c.cantidad} x</b> {describirOpcion(c.opcion)}
            </span>
          </label>
          {/* ✅ siempre la misma pestaña, para no abrir una por producto */}
          <a
            href={enlaceBusqueda(cadena, c.opcion, catalogo.porEan.get(c.opcion.ean)?.marca)}
            target={`super-${cadena}`}
            referrerPolicy="no-referrer"
            style={{
              padding: "8px 10px",
              borderRadius: 8,
              border: `1px solid ${theme.subText}`,
              color: theme.text,
              fontSize: 13,
              textDecoration: "none"
            }}
          >
            Buscar
          </a>
        </div>
      ))}
    </details>
  );
}

// Solo informativo: la compra recomendada es la repartida.
function CompraCompleta({ completas, total, conArmado, theme }) {
  const { cadenas, comunes, repartida } = completas;
  const fila = { padding: "8px 0", borderTop: `1px solid ${theme.background}`, fontSize: 14, lineHeight: 1.4 };
  const detalle = { fontSize: 12, color: theme.subText };
  const linea = { display: "flex", justifyContent: "space-between", gap: 8 };

  return (
    <Tarjeta titulo="Si compraras todo en un solo supermercado" theme={theme}>
      <p style={{ ...detalle, margin: "0 0 8px", lineHeight: 1.4 }}>
        Es solo informativo: no cambia la compra de arriba.
        {comunes > 0 && ` "En común" suma ${comunes === 1 ? "el producto" : `los ${comunes} productos`} que tienen todos, a igual tamaño.`}
        {conArmado && " Los totales incluyen el costo de armado."}
      </p>

      <div style={fila}>
        <div style={linea}><b>Repartida, como arriba</b><b>{pesos(total)}</b></div>
        {comunes > 0 && <div style={detalle}>En común: {pesos(repartida)}</div>}
      </div>
      {cadenas.map(c => (
        <div key={c.cadena} style={fila}>
          <div style={linea}><span>{SUPERMERCADOS[c.cadena]}</span><span>{pesos(c.total)}</span></div>
          <div style={detalle}>
            {comunes > 0 && <>En común: {pesos(c.totalComunes)}<br /></>}
            {c.faltan.length
              ? `No tiene ${c.faltan.length}: ${resumir(c.faltan.map(nombreRenglon))}`
              : "Tiene todo"}
          </div>
        </div>
      ))}
    </Tarjeta>
  );
}

// Cantidades de una lista de renglones, con "−" y "+".
// `aclarar`: texto opcional para mostrar debajo de cada nombre.
function Cantidades({ renglones, oportunidades, cambiar, aclarar, theme }) {
  const boton = {
    width: 32,
    height: 32,
    borderRadius: 8,
    border: `1px solid ${theme.subText}`,
    background: "transparent",
    color: theme.text,
    fontSize: 16,
    cursor: "pointer"
  };

  return renglones.map(r => {
    const oferta = oportunidades[r.clave];
    return (
      <div key={r.clave} style={{ display: "flex", alignItems: "center", gap: 8, padding: "4px 0", fontSize: 14 }}>
        <div style={{ flex: 1, minWidth: 0, lineHeight: 1.3 }}>
          {nombreRenglon(r)}
          {aclarar && (
            <div style={{ fontSize: 12, color: theme.subText, overflowWrap: "anywhere" }}>{aclarar(r)}</div>
          )}
          {r.soloOferta && (
            <div style={{ fontSize: 12, color: theme.subText }}>
              {oferta
                ? `🏷️ En oferta en ${SUPERMERCADOS[oferta.cadena]}: ${pesos(oferta.precio)}`
                : "Solo en oferta: hoy no hay"}
            </div>
          )}
        </div>
        <button
          style={boton}
          disabled={!r.cantidad}
          onClick={() => cambiar(r.clave, r.cantidad - 1)}
          aria-label={`Uno menos de ${nombreRenglon(r)}`}
        >
          −
        </button>
        <span style={{ minWidth: 20, textAlign: "center" }}>{r.cantidad}</span>
        <button
          style={boton}
          onClick={() => cambiar(r.clave, r.cantidad + 1)}
          aria-label={`Uno más de ${nombreRenglon(r)}`}
        >
          +
        </button>
      </div>
    );
  });
}

// `ajustes` vive en App: al volver de Marcas, la comparación sigue como estaba.
export default function Comparador({
  listaActual,
  listas,
  productos,
  hogar,
  opciones,
  ajustes,
  setAjustes,
  revisarMarcas,
  guardarCantidades,
  theme
}) {
  const [catalogo, setCatalogo] = useState(null);
  const [fallo, setFallo] = useState(false);
  const [abierta, setAbierta] = useState(null);
  const [guardando, setGuardando] = useState(false);
  const [consulta, setConsulta] = useState({ web: {}, buscando: true, fallaron: [] });
  const { cantidades, forzados, fijadas, desplegados = {} } = ajustes;
  const elegida = ajustes.elegida
    || (listaActual.length || !listas.length ? "actual" : listas[0].id);

  useEffect(() => {
    cargarCatalogo().then(setCatalogo).catch(error => {
      console.error(error);
      setFallo(true);
    });
  }, []);

  const guardada = listas.find(l => l.id === elegida);
  const items = guardada ? guardada.items : listaActual;

  const { renglones, sinMarcas: sinOpciones } = useMemo(
    () => armarRenglones((items || []).map(normalizarItem), productos, hogar, catalogo),
    [items, productos, hogar, catalogo]
  );

  const ajustados = useMemo(
    () => renglones.map(r => ({
      ...r,
      cantidad: cantidades[r.clave] ?? r.cantidad,
      fijada: fijadas[r.clave]
    })),
    [renglones, cantidades, fijadas]
  );

  const sinMarcas = sinOpciones
    .map(i => ({ ...i, cantidad: cantidades[i.clave] ?? i.cantidad }))
    .filter(i => i.cantidad > 0);

  // ✅ precios web de lo que se está comparando, y otra vez al cambiar una cantidad
  const cp = opciones?.codigoPostal;
  const cadenasWeb = CON_WEB
    .filter(c => opciones && opciones.supermercados[c]?.uso !== "no")
    .join();
  useEffect(() => {
    if (!catalogo || !cp) return;
    let vigente = true;

    const espera = setTimeout(async () => {
      const mostrar = cambios => vigente && setConsulta(prev => ({ ...prev, web: leerPreciosWeb(cp), ...cambios }));
      mostrar({ buscando: true });
      const cadenas = cadenasWeb.split(",").filter(Boolean);
      const resultados = await Promise.allSettled(cadenas.map(c =>
        Promise.all(armarPedidos(c, ajustados, catalogo).map(items => pedirPreciosWeb(c, cp, items)))
      ));
      resultados.filter(r => r.reason).forEach(r => console.error(r.reason));
      mostrar({ buscando: false, fallaron: cadenas.filter((_, i) => resultados[i].status === "rejected") });
    }, 400);

    return () => {
      vigente = false;
      clearTimeout(espera);
    };
  }, [ajustados, catalogo, cp, cadenasWeb]);

  const resultado = useMemo(() => {
    if (!catalogo || !opciones) return null;
    // ✅ fecha local: con toISOString, a la noche ya sería mañana
    const hoy = new Date().toLocaleDateString("sv");
    return comparar({ renglones: ajustados, catalogo, web: consulta.web, opciones, forzados, hoy });
  }, [ajustados, catalogo, consulta.web, opciones, forzados]);

  const sugerencias = useMemo(() => new Map(
    (resultado?.supermercados || []).flatMap(s => s.compras.map(c => [c.clave, c.buscarSugeridas()]))
  ), [resultado]);
  // ✅ lo que ya se eligió a mano no hace falta sugerirlo
  const sugeridaDe = c => (c.fijada ? null : sugerencias.get(c.clave)?.novedad);

  const simple = {
    padding: "6px 10px",
    borderRadius: 8,
    border: `1px solid ${theme.subText}`,
    background: "transparent",
    color: theme.text,
    fontSize: 13,
    cursor: "pointer"
  };
  const texto = { margin: 0, fontSize: 13, lineHeight: 1.4, color: theme.subText };

  function ajustar(campo, clave, valor) {
    setAjustes(prev => ({ ...prev, [campo]: { ...prev[campo], [clave]: valor } }));
  }

  function forzar(cadena, valor) {
    setAjustes(prev => ({
      ...prev,
      forzados: { ...prev.forzados, [cadena]: valor },
      // ✅ si no se va, lo elegido a mano ahí vuelve a lo recomendado
      fijadas: valor
        ? prev.fijadas
        : Object.fromEntries(Object.entries(prev.fijadas).filter(([, f]) => f?.cadena !== cadena))
    }));
  }

  function fijar(compra, eleccion) {
    ajustar("fijadas", compra.clave, eleccion);
    setAbierta(null);
    toast.success(eleccion
      ? `${nombreRenglon(compra)}: lo comprás en ${SUPERMERCADOS[eleccion.cadena]}`
      : `${nombreRenglon(compra)}: volvió a lo recomendado`);
  }

  const variados = ajustados.filter(r => r.variedades > 1);
  const sinConfirmar = [...new Set(
    renglones.filter(r => !r.confirmado && r.enCatalogo).map(r => r.producto)
  )];
  // ✅ lo escrito en "Otros" sin guardar no está en Marcas
  const sinAgregar = [...new Set(
    [...renglones.filter(r => !r.confirmado), ...sinMarcas].filter(r => !r.enCatalogo).map(r => r.producto)
  )];
  // ✅ los fiambres se comparan entre todas las marcas: no hay cuál cambiar
  const sinPrecioEditables = [...new Set(
    (resultado?.sinPrecio || []).filter(r => r.enCatalogo && !r.tipo).map(r => r.producto)
  )];
  const sinElegir = sinMarcas.filter(i => i.enCatalogo).map(i => i.producto);
  const cambiarCantidad = (clave, cantidad) => ajustar("cantidades", clave, cantidad);
  const cambios = juntarCantidades([...renglones, ...sinOpciones], cantidades);

  async function guardarCambios() {
    setGuardando(true);
    const listo = await guardarCantidades(guardada?.id, cambios);
    setGuardando(false);
    if (!listo) return;

    const guardadas = new Set(cambios.flatMap(c => c.claves));
    setAjustes(prev => ({
      ...prev,
      cantidades: Object.fromEntries(Object.entries(prev.cantidades).filter(([clave]) => !guardadas.has(clave)))
    }));
  }

  const sacados = [...renglones, ...sinOpciones].filter(r => r.cantidad > 0 && cantidades[r.clave] === 0);
  const conWeb = CON_WEB.filter(c =>
    Object.entries(consulta.web).some(([clave, dato]) => dato.disponible && clave.startsWith(`${c}|`))
  );
  const omitidos = Object.keys(forzados).filter(c => forzados[c] === false);

  return (
    <div>
      <h1 className={estilos.titulo}>Comparar precios</h1>

      <details style={{ marginBottom: 10 }}>
        <summary style={{ padding: "8px 0", fontSize: 14, fontWeight: 600, cursor: "pointer" }}>
          🔎 Buscar dónde está más barato un producto
        </summary>
        {catalogo && opciones ? (
          <BuscarPrecio catalogo={catalogo} opciones={opciones} theme={theme} />
        ) : (
          <p style={texto}>{fallo ? "No se pudieron cargar los precios." : "Cargando precios..."}</p>
        )}
      </details>

      <select
        value={guardada ? elegida : "actual"}
        onChange={e => {
          setAjustes({ elegida: e.target.value, cantidades: {}, forzados: {}, fijadas: {}, desplegados });
          setAbierta(null);
        }}
        aria-label="Lista para comparar"
        style={{
          width: "100%",
          padding: 10,
          marginBottom: 10,
          borderRadius: 8,
          border: `1px solid ${theme.subText}`,
          background: theme.background,
          color: theme.text,
          fontSize: 14
        }}
      >
        <option value="actual">Selección actual ({listaActual.length})</option>
        {listas.map(l => (
          <option key={l.id} value={l.id}>
            Lista guardada {l.mes}/{l.anio} ({l.items?.length || 0})
          </option>
        ))}
      </select>

      {!items?.length ? (
        <p style={{ ...texto, padding: 20, textAlign: "center" }}>
          Elegí productos o una lista guardada para comparar.
        </p>
      ) : fallo ? (
        <p style={{ ...texto, padding: 20, textAlign: "center" }}>
          No se pudieron cargar los precios. Revisá la conexión y volvé a entrar.
        </p>
      ) : !resultado ? (
        <p style={{ ...texto, padding: 20, textAlign: "center" }}>Comparando precios...</p>
      ) : (
        <>
          <div style={{
            background: "var(--verde)",
            color: "var(--sobre-verde)",
            borderRadius: 10,
            padding: 12,
            marginBottom: 10
          }}>
            <div style={{ fontSize: 13 }}>Total estimado</div>
            <div style={{ fontSize: 24, fontWeight: 600, lineHeight: 1.3 }}>{pesos(resultado.total)}</div>
            <div style={{ fontSize: 12, lineHeight: 1.4 }}>
              Precios oficiales del {fechaCorta(catalogo.fecha)}
              {conWeb.length > 0 && `, y de la web en ${enumerar(conWeb)}`}.
              {consulta.buscando && " Buscando precios web..."}
            </div>
            {resultado.armado > 0 && (
              <div style={{ fontSize: 12, lineHeight: 1.4 }}>
                Incluye {pesos(resultado.armado)} de armado de pedidos.
              </div>
            )}
          </div>

          {!consulta.buscando && consulta.fallaron.length > 0 && (
            <p style={{ ...texto, marginBottom: 8 }}>
              ⚠️ No se pudo consultar la web de {enumerar(consulta.fallaron)}:
              se usan los precios oficiales, que no incluyen las ofertas de la web.
            </p>
          )}

          {catalogo.avisos.map(a => <p key={a} style={{ ...texto, marginBottom: 8 }}>⚠️ {a}</p>)}

          {sinConfirmar.length > 0 && (
            <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 10 }}>
              <span style={{ ...texto, flex: 1 }}>
                {sinConfirmar.length === 1 ? "1 producto usa" : `${sinConfirmar.length} productos usan`} marcas
                sin guardar: <b style={{ color: theme.text }}>{resumir(sinConfirmar)}</b>
              </span>
              <button style={simple} onClick={() => revisarMarcas(sinConfirmar)}>Revisar</button>
            </div>
          )}

          {sinAgregar.length > 0 && (
            <p style={{ ...texto, marginBottom: 10 }}>
              Para elegirles marcas, primero guardá en el catálogo, desde la Lista:{" "}
              <b style={{ color: theme.text }}>{resumir(sinAgregar)}</b>
            </p>
          )}

          {resultado.supermercados.map(s => (
            <Tarjeta
              key={s.cadena}
              titulo={`${SUPERMERCADOS[s.cadena]} · ${pesos(s.total)}`}
              theme={theme}
            >
              <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 6 }}>
                <span style={{ ...texto, flex: 1 }}>
                  📍 {describirSucursal(s.sucursal)}
                  <br />
                  {s.compras.length} {s.compras.length === 1 ? "producto" : "productos"}
                  {s.armado > 0 && ` · más ${pesos(s.armado)} de armado del pedido`}
                </span>
                {(resultado.supermercados.length > 1 || s.forzado) && (
                  <button style={simple} onClick={() => forzar(s.cadena, s.forzado ? undefined : false)}>
                    {s.forzado ? "No incluir" : "No ir"}
                  </button>
                )}
              </div>
              {s.bajoMinimo && (
                <p style={{ ...texto, marginBottom: 6 }}>
                  ⚠️ No llega al mínimo de {pesos(opciones.minimoPedido)}. Se incluye porque elegiste comprar algo acá.
                </p>
              )}
              <button
                style={{ ...simple, width: "100%", padding: 10, textAlign: "left", lineHeight: 1.4 }}
                aria-expanded={Boolean(desplegados[s.cadena])}
                onClick={() => ajustar("desplegados", s.cadena, !desplegados[s.cadena])}
              >
                {desplegados[s.cadena] ? "▴ Ocultar productos" : "▾ Ver productos"}
                {s.compras.some(sugeridaDe) && (
                  <span style={{ marginLeft: 8, padding: "2px 8px", borderRadius: 10, background: "#FFB300", color: "#222", fontWeight: 600 }}>
                    💡 {s.compras.filter(sugeridaDe).length} para revisar
                  </span>
                )}
              </button>
              {desplegados[s.cadena] && s.compras.map(c => (
                <Compra
                  key={c.clave}
                  sugerida={sugeridaDe(c)}
                  compra={c}
                  abierta={abierta === c.clave}
                  abrir={() => setAbierta(abierta === c.clave ? null : c.clave)}
                  theme={theme}
                >
                  {abierta === c.clave && (
                    <Editor
                      compra={c}
                      cadena={s.cadena}
                      sugerencias={sugerencias.get(c.clave)}
                      cerrar={() => setAbierta(null)}
                      fijar={fijar}
                      cambiar={cambiarCantidad}
                      elegirMarcas={revisarMarcas}
                      theme={theme}
                    />
                  )}
                </Compra>
              ))}
              {CON_BUSCADOR[s.cadena] && (
                <CompraGuiada
                  cadena={s.cadena}
                  compras={s.compras}
                  catalogo={catalogo}
                  agregados={ajustes.agregados || {}}
                  tildar={(clave, valor) => ajustar("agregados", clave, valor)}
                  theme={theme}
                />
              )}
              {(CON_CARRITO[s.cadena] || CON_FAVORITO[s.cadena]) && !consulta.buscando && !consulta.fallaron.includes(s.cadena) && (
                <Carrito cadena={s.cadena} compras={s.compras} web={consulta.web} theme={theme} />
              )}
            </Tarjeta>
          ))}

          <PromosBancarias
            opciones={opciones}
            cadenas={[
              ...resultado.supermercados.map(s => s.cadena),
              ...resultado.descartados.map(d => d.cadena)
            ]}
            theme={theme}
          />

          {sacados.length > 0 && (
            <Tarjeta titulo="Sacados de esta compra" theme={theme}>
              {sacados.map(r => (
                <div key={r.clave} style={{ display: "flex", alignItems: "center", gap: 8, padding: "4px 0" }}>
                  <span style={{ flex: 1, fontSize: 14 }}>{r.cantidad} x {nombreRenglon(r)}</span>
                  <button style={simple} onClick={() => ajustar("cantidades", r.clave, undefined)}>Volver a agregar</button>
                </div>
              ))}
            </Tarjeta>
          )}

          {(resultado.descartados.length > 0 || omitidos.length > 0) && (
            <Tarjeta titulo="No se incluyen" theme={theme}>
              {resultado.descartados.map(d => (
                <div key={d.cadena} style={{ display: "flex", alignItems: "center", gap: 8, padding: "4px 0" }}>
                  <span style={{ ...texto, flex: 1 }}>
                    <b style={{ color: theme.text }}>{SUPERMERCADOS[d.cadena]}:</b>{" "}
                    {d.cantidad
                      ? `${d.cantidad} ${d.cantidad === 1 ? "producto" : "productos"}, ahorrarías ${pesos(d.ahorro)}`
                      : d.porArmado
                        ? "lo que ahorrarías no cubre el costo de armado"
                        : "no tiene nada más barato"}
                  </span>
                  {d.cantidad > 0 && (
                    <button style={simple} onClick={() => forzar(d.cadena, true)}>Incluir</button>
                  )}
                </div>
              ))}
              {omitidos.map(c => (
                <div key={c} style={{ display: "flex", alignItems: "center", gap: 8, padding: "4px 0" }}>
                  <span style={{ ...texto, flex: 1 }}>
                    <b style={{ color: theme.text }}>{SUPERMERCADOS[c]}:</b> lo sacaste de esta compra
                  </span>
                  <button style={simple} onClick={() => forzar(c, undefined)}>Volver a usar</button>
                </div>
              ))}
            </Tarjeta>
          )}

          {resultado.soloAfuera.length > 0 && (
            <Tarjeta titulo="Solo están en otro supermercado" theme={theme}>
              {resultado.soloAfuera.map(r => (
                <div key={r.clave} style={{ padding: "4px 0" }}>
                  <div style={{ fontSize: 14 }}>{r.cantidad} x {nombreRenglon(r)}</div>
                  <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginTop: 4 }}>
                    {r.cadenas.map(c => (
                      <button key={c} style={simple} onClick={() => forzar(c, true)}>
                        Ir a {SUPERMERCADOS[c]}
                      </button>
                    ))}
                  </div>
                </div>
              ))}
            </Tarjeta>
          )}

          {variados.length > 0 && (
            <Tarjeta titulo="Variedades" theme={theme}>
              <p style={{ ...texto, marginBottom: 4 }}>Repartí cuántos querés de cada una.</p>
              <Cantidades
                renglones={variados}
                oportunidades={resultado.oportunidades}
                cambiar={cambiarCantidad}
                theme={theme}
              />
            </Tarjeta>
          )}

          {resultado.agotados.length > 0 && (
            <Tarjeta titulo="No disponibles en la web" theme={theme}>
              <p style={{ ...texto, marginBottom: 4 }}>
                No están en el total. Puede haber en la sucursal, o con menos cantidad u otra marca.
              </p>
              <Cantidades
                renglones={resultado.agotados}
                oportunidades={resultado.oportunidades}
                cambiar={cambiarCantidad}
                theme={theme}
              />
            </Tarjeta>
          )}

          {resultado.sinPrecio.length > 0 && (
            <Tarjeta titulo="No se pudieron comparar" theme={theme}>
              <p style={{ ...texto, marginBottom: 4 }}>
                No hay precio de la marca que elegiste. No están en el total: compralos aparte
                o sumá otra marca.
              </p>
              <Cantidades
                renglones={resultado.sinPrecio}
                oportunidades={resultado.oportunidades}
                cambiar={cambiarCantidad}
                aclarar={r => (r.opciones.length && !r.tipo
                  ? `Buscamos: ${resumir(r.opciones.map(describirOpcion))}`
                  : null)}
                theme={theme}
              />
              {sinPrecioEditables.length > 0 && (
                <button style={{ ...simple, marginTop: 6 }} onClick={() => revisarMarcas(sinPrecioEditables)}>
                  Cambiar marcas
                </button>
              )}
            </Tarjeta>
          )}

          {sinMarcas.length > 0 && (
            <Tarjeta titulo="Sin marcas elegidas" theme={theme}>
              <p style={{ ...texto, marginBottom: 4 }}>
                No están en el total. Para compararlos, elegí qué marcas les sirven.
              </p>
              <Cantidades
                renglones={sinMarcas}
                oportunidades={resultado.oportunidades}
                cambiar={cambiarCantidad}
                theme={theme}
              />
              {sinElegir.length > 0 && (
                <button style={simple} onClick={() => revisarMarcas(sinElegir)}>Elegir marcas</button>
              )}
            </Tarjeta>
          )}

          <button
            onClick={() => window.open(
              `https://wa.me/?text=${encodeURIComponent(armarTexto(resultado, sinMarcas, catalogo.fecha))}`
            )}
            style={{
              width: "100%",
              padding: 12,
              borderRadius: 8,
              border: "none",
              background: "var(--verde)",
              color: "var(--sobre-verde)",
              fontWeight: 600,
              cursor: "pointer"
            }}
          >
            Enviar la compra repartida
          </button>

          {resultado.completas.cadenas.length > 1 && (
            <div style={{ marginTop: 16 }}>
              <CompraCompleta
                completas={resultado.completas}
                total={resultado.total}
                conArmado={Object.values(opciones.supermercados).some(s => s.uso !== "no" && s.armado > 0)}
                theme={theme}
              />
            </div>
          )}

          {cambios.length > 0 && (
            <button
              onClick={guardarCambios}
              disabled={guardando}
              style={{
                position: "fixed",
                bottom: "calc(var(--alto-nav) + 10px)",
                left: "50%",
                transform: "translateX(-50%)",
                width: "calc(100% - 30px)",
                maxWidth: 450,
                zIndex: 1000,
                padding: 12,
                borderRadius: 8,
                border: "none",
                background: "var(--verde)",
                color: "var(--sobre-verde)",
                fontWeight: 600,
                boxShadow: "0 2px 8px rgba(0,0,0,0.3)",
                cursor: "pointer"
              }}
            >
              {guardando ? "Guardando..." : `💾 Guardar cantidades en la lista (${cambios.length})`}
            </button>
          )}
        </>
      )}
    </div>
  );
}
