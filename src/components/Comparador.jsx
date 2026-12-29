import { useEffect, useMemo, useState } from "react";
import toast from "react-hot-toast";
import usePlus from "../hooks/usePlus";
import { usePromosDelDia } from "../hooks/usePromos";
import { cargarCatalogo } from "../services/hogar";
import { leerPreciosWeb, pedirPreciosWeb } from "../services/web";
import { describirCon, estimarCompra } from "../utils/bancos";
import { armarRenglones, comparar, juntarCantidades } from "../utils/comparador";
import { FAVORITO_JUMBO } from "../utils/favorito";
import { atrasados } from "../utils/actualizacion";
import { cuantos, describirGastos, describirSucursal, fechaCorta, pesos, POR_MEDIDA, porMedida } from "../utils/formato";
import { normalizarItem } from "../utils/items";
import { describirCompra, describirOpcion } from "../utils/marcas";
import { faltaEnvio, gastosWeb, MINIMO_WEB, SUPERMERCADOS } from "../utils/opciones";
import { catalogoConOfertas, catalogoConPlus, faltaPlus, necesitaPlus, usaPlus } from "../utils/plus";
import { ahorroConPrograma, PROGRAMAS_SOCIOS } from "../utils/programas";
import { programasDe } from "../utils/tenencias";
import ancho from "./Ancho.module.css";
import Contador from "./Contador";
import estilos from "./Detalle.module.css";
import ComprarEnLocal from "./ComprarEnLocal";
import ElegirCompra from "./ElegirCompra";
import EstadoPlus from "./EstadoPlus";
import EstadoPrecios from "./EstadoPrecios";
import Icono from "./Icono";
import pantalla from "./Pantalla.module.css";
import PromosBancarias from "./PromosBancarias";
import SiTuvieras from "./SiTuvieras";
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

// `pagoEn(cadena)`: con qué conviene pagar ahí, y de quién es.
function armarTexto({ supermercados, soloAfuera, sinPrecio, agotados, total }, sinMarcas, fecha, deOtroDia, programas, pagoEn) {
  const partes = supermercados.map(s => [
    `*${SUPERMERCADOS[s.cadena]}* - ${describirSucursal(s.sucursal)}`,
    ...s.compras.map(c => {
      const comentario = c.comentario.trim() ? ` (${c.comentario.trim()})` : "";
      return `- ${c.cantidad} x ${describirCompra(c)}${comentario}: ${pesos(c.total)}${c.promo?.plus ? ` con ${programas.plus}` : ""}${c.deSocio ? ` con ${programas.miCarrefour}` : ""}${c.deBanco ? ` con ${programas.banco}` : ""}`;
    }),
    `Total: ${pesos(s.total)}`,
    ...(describirGastos(s) ? [`Más ${describirGastos(s)}`] : []),
    ...pagoEn(s.cadena)
  ].join("\n"));

  const pendientes = [
    ...[...soloAfuera, ...agotados, ...sinPrecio].map(r => `- ${nombreRenglon(r)} x${r.cantidad}`),
    ...sinMarcas.map(i => `- ${i.producto} x${i.cantidad}`)
  ];
  if (pendientes.length) partes.push(["*Para resolver*", ...pendientes].join("\n"));

  partes.push(`Total estimado: ${pesos(total)}\nLos precios pueden cambiar.${deOtroDia.length ? ` Algunos de ${enumerar(deOtroDia)} son del ${fechaCorta(fecha)}.` : ""}`);
  return partes.join("\n\n");
}

// Con más renglones, en pantallas anchas la tarjeta ocupa dos columnas, para no dejar un hueco al lado.
const MUCHOS = 6;

function Tarjeta({ titulo, renglones = [], children }) {
  return (
    <section className={renglones.length > MUCHOS ? `${estilos.tarjeta} ${ancho.doble}` : estilos.tarjeta}>
      <h2>{titulo}</h2>
      {children}
    </section>
  );
}

function Sugerida({ sugerida: s, cantidad, elegida, elegir }) {
  const medida = s.precioPorMedida && porMedida(s.precioPorMedida);
  return (
    <div className={estilos.renglon}>
      <div className={estilos.crece}>
        <b>{s.porcion ? medida : pesos(s.total / cantidad)}</b> · {SUPERMERCADOS[s.cadena]}
        <div className={estilos.texto}>
          {describirCompra(s)}
          {!s.porcion && medida && ` · ${medida}`}
        </div>
        {s.promo && <div className={estilos.oferta}>En oferta</div>}
        {s.ahorro > 0 && (
          <div className={`${estilos.texto} ${estilos.resaltado}`}>
            {s.ahorro}% menos por {POR_MEDIDA[s.precioPorMedida.unidad]}
            {!s.visitada && " · habría que ir a este supermercado"}
          </div>
        )}
      </div>
      {elegida ? <span className={estilos.oferta}>Elegida</span> : (
        <button className={estilos.boton} onClick={elegir}>Elegir</button>
      )}
    </div>
  );
}

// Edición de un producto: vale solo para esta comparación.
function Editor({ compra, cadena, sugerencias, fijar, cambiar, elegirMarcas, cerrar }) {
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
    />
  );

  return (
    <div className={estilos.editor}>
      <div className={estilos.renglon}>
        <span className={estilos.crece}>Cantidad</span>
        <Contador
          cantidad={compra.cantidad}
          minimo={1}
          nombre={nombreRenglon(compra)}
          cambiar={cantidad => cambiar(compra.clave, cantidad)}
        />
      </div>

      {novedad && (
        <>
          <div className={estilos.subtitulo}>
            {novedad.promo ? "Oferta de una opción que no compran siempre" : "Opción que no compran siempre"}
          </div>
          {mostrar(novedad)}
        </>
      )}

      <div className={estilos.subtitulo}>Elegí cuál llevar y dónde</div>
      {visibles.map(mostrar)}
      {sugeridas.length > principales.length && (
        <button className={estilos.enlace} onClick={() => setTodas(!todas)}>
          {todas ? "Ver menos opciones" : `Ver las ${sugeridas.length} opciones`}
        </button>
      )}

      <div className={estilos.grupo}>
        {compra.fijada && (
          <button className={estilos.boton} onClick={() => fijar(compra, undefined)}>Volver a la recomendada</button>
        )}
        {compra.enCatalogo && !compra.tipo && (
          <button className={estilos.boton} onClick={() => elegirMarcas([compra.producto])}>Cambiar marcas</button>
        )}
        <button className={estilos.boton} onClick={() => cambiar(compra.clave, 0)}>Sacar de esta compra</button>
      </div>
      <button className={`${estilos.boton} ${estilos.ancho}`} onClick={cerrar}>Cerrar</button>
    </div>
  );
}

// "20%", o "10% a 15%" si depende de la tarjeta.
function rango([menor, mayor]) {
  return menor === mayor ? `${menor}%` : `${menor}% a ${mayor}%`;
}

// Cuánto se pagaría en un supermercado con la promoción del día. No se resta del total.
function ConPromo({ estimada: e, dia, despues }) {
  const { tope, sinTope, mensual, compraMinima, llegaAlTope } = e;
  const porMes = mensual ? " por mes" : "";
  return (
    <p className={`${estilos.texto} ${estilos.separado}`}>
      <span className={estilos.oferta}>
        Con {e.con === "Cualquier medio de pago" ? "cualquier medio de pago" : e.con}:{" "}
        {despues ? `te devolverían ${pesos(e.ahorro)} después` : pesos(e.total)}
      </span>
      <br />
      {rango(e.porcentajes)} el {dia.replace("hoy, ", "")}
      {llegaAlTope ? `, hasta el tope de ${pesos(tope)}${porMes}` : tope ? `, con tope de ${pesos(tope)}${porMes}` : sinTope ? ", sin tope" : ", no informa el tope"}
      {compraMinima && `, comprando ${pesos(compraMinima)} o más`}{despues ? ". No se descuenta al pagar." : `: ahorrás ${pesos(e.ahorro)}.`}
      {e.afuera > 0 && ` No cuenta ${e.afuera === 1 ? "1 producto" : `${e.afuera} productos`} que no entrarían.`}
      {e.porCuenta && " Depende de tu cuenta: confirmá cuál aplica y elegila en Más > Opciones."}
    </p>
  );
}

// Falta poco para una oferta por cantidad: se agrega solo si quien compra lo toca.
function MasCantidad({ mas, compra, cadena, cambiar }) {
  return (
    <div className={estilos.renglon}>
      <div className={`${estilos.texto} ${estilos.crece}`}>
        <span className={estilos.oferta}>
          Llevando {mas.cantidad}{mas.programa && ` con ${mas.programa}`}, {pesos(mas.precio)} cada uno
        </span>
        <br />
        {mas.cadena !== cadena && `Se compra en ${SUPERMERCADOS[mas.cadena]}. `}
        {mas.opcion.ean !== compra.opcion.ean && `Es ${describirOpcion(mas.opcion)}. `}
        Pagás {pesos(mas.total)} por {mas.cantidad}, en vez de {pesos(compra.total)} por {compra.cantidad}.
      </div>
      <button className={estilos.boton} onClick={() => cambiar(compra.clave, mas.cantidad)}>Agregar {mas.agregar}</button>
    </div>
  );
}

function Compra({ compra, cadena, original, cambiar, sugerida, sinPlus, programas, abierta, abrir, children }) {
  const { cantidad, total, promo, otros, otroTamano, conMas, sinComparar, unidad, precioPorMedida, masCantidad } = compra;

  return (
    <div className={`${estilos.linea} ${sugerida || masCantidad ? estilos.sugerida : ""}`}>
      <button data-guia="producto" className={estilos.desplegar} onClick={abrir} aria-expanded={abierta}>
        <span className={estilos.extremos}>
          <span className={estilos.crece}><b>{cantidad} x</b> {describirCompra(compra)}</span>
          <span className={estilos.precio}>{pesos(total)} <Icono nombre={abierta ? "cruz" : "lapiz"} medida={18} /></span>
        </span>
      </button>

      <div className={estilos.texto}>
        {nombreRenglon(compra)}
        {compra.comentario.trim() && ` · ${compra.comentario.trim()}`}
        {cantidad > 1 && ` · ${pesos(total / cantidad)} c/u`}
        {compra.fijada && " · elegido por vos"}
        {compra.porcion && ` · se vende por peso: calculado por ${compra.porcion} g`}
      </div>

      {sugerida && !abierta && (
        <div className={`${estilos.texto} ${estilos.resaltado}`}>
          <b>Hay otra opción en oferta: {sugerida.ahorro}% menos por {POR_MEDIDA[sugerida.precioPorMedida.unidad]}.</b> Tocá para verla
        </div>
      )}

      {precioPorMedida && (
        <div className={`${estilos.texto} ${estilos.resaltado}`}>
          {compra.tipo ? <b>{porMedida(precioPorMedida)}</b> : porMedida(precioPorMedida)}
        </div>
      )}

      {promo && (
        <div className={estilos.oferta}>
          {promo.plus ? `Con ${programas.plus}` : "En oferta"}{compra.web && " en la web"}
          {promo.minimo > 1 && ` llevando ${promo.minimo}: ${pesos(promo.precio)} cada uno`}
          {compra.deSocio && ` con ${programas.miCarrefour}`}
          {compra.deBanco && `${compra.deSocio ? " y" : ""} pagando con ${programas.banco}`}
          {promo.hasta && !promo.plus && !promo.diaria && ` hasta el ${fechaCorta(promo.hasta)}`}
        </div>
      )}
      {compra.deBanco && (
        <div className={estilos.texto}>Con otro medio de pago, {pesos(compra.sinBanco)}</div>
      )}
      {compra.deHoy && !promo?.plus && <div className={estilos.texto}>Precio de hoy, visto en su web</div>}
      {sinPlus && <div className={estilos.texto}>Puede tener PLUS: revisalo en su web</div>}
      {compra.soloWeb && <div className={estilos.texto}>Precio de la web: no lo informa en los oficiales</div>}
      {masCantidad && <MasCantidad mas={masCantidad} compra={compra} cadena={cadena} cambiar={cambiar} />}
      {promo && cantidad > original && (
        <button className={estilos.enlace} onClick={() => cambiar(compra.clave, undefined)}>
          Volver a llevar {original}
        </button>
      )}
      {compra.totalSocio && <SiTuvieras ahorro={{ programa: PROGRAMAS_SOCIOS.carrefour, ahorro: compra.total - compra.totalSocio }} />}
      {conMas && masCantidad?.cadena !== cadena && (
        <div className={estilos.texto}>Llevando {conMas.minimo}{conMas.plus && ` con ${programas.plus}`}{conMas.banco && ` con ${programas.banco}`}, {pesos(conMas.precio)} cada uno</div>
      )}
      {otroTamano && (
        <div className={estilos.texto}>
          {otroTamano.ahorro}% menos por {POR_MEDIDA[unidad]} que
          el de {otroTamano.medida[0].toLocaleString("es-AR")} {unidad}
        </div>
      )}
      {compra.dudoso && (
        <div className={estilos.texto}><b>Revisá el precio:</b> es muy distinto entre supermercados</div>
      )}
      {!compra.tipo && otros.length > 0 && (
        <div className={estilos.texto}>
          {otros.slice(0, 2).map(o =>
            `${SUPERMERCADOS[o.cadena]} ${pesos(o.total)}${o.mismo ? "" : " (otra opción)"}`
          ).join(" · ")}
        </div>
      )}
      {compra.fijadaSinStock && (
        <div className={estilos.texto}>
          <b>Lo que elegiste no está disponible en {SUPERMERCADOS[compra.fijadaSinStock.cadena]}:</b> va lo recomendado
        </div>
      )}
      {compra.sinStock.length > 0 && (
        <div className={estilos.texto}>No lo encontramos disponible en la web de {enumerar(compra.sinStock)}</div>
      )}
      {sinComparar.length > 0 && (
        <div className={estilos.texto}>
          Sin precio oficial: {sinComparar.map(describirOpcion).join(", ")}
        </div>
      )}
      {children}
    </div>
  );
}

// Cómo crear el favorito que carga el carrito. Se hace una sola vez en cada dispositivo.
function AyudaFavorito({ cadena }) {
  async function copiar() {
    try {
      await navigator.clipboard.writeText(FAVORITO_JUMBO);
      toast.success("Código copiado");
    } catch (error) {
      console.error(error);
      toast.error("No se pudo copiar el código");
    }
  }

  return (
    <details className={`${estilos.plegable} ${estilos.texto}`}>
      <summary>Crear el favorito (una sola vez en cada dispositivo)</summary>
      <p className={estilos.texto}>
        <b>En la PC:</b> mostrá la barra de favoritos (Ctrl + Shift + B) y arrastrá este botón hasta ahí:
      </p>
      {/* ✅ React no acepta enlaces "javascript:": se agrega a mano, solo para arrastrarlo */}
      <a
        ref={enlace => enlace?.setAttribute("href", FAVORITO_JUMBO)}
        onClick={e => {
          e.preventDefault();
          toast("Arrastralo a la barra de favoritos");
        }}
        className={`${estilos.boton} ${estilos.separado}`}
      >
        Cargar {SUPERMERCADOS[cadena]}
      </a>
      <p className={`${estilos.texto} ${estilos.separado}`}><b>En el celular:</b></p>
      <ol className={estilos.lista}>
        <li>Tocá "Copiar código".</li>
        <li>Guardá cualquier página en los favoritos del navegador.</li>
        <li>
          Editá ese favorito: de nombre poné <b>Cargar {SUPERMERCADOS[cadena]}</b> y, en la dirección,
          borrá todo y pegá el código.
        </li>
      </ol>
      <button className={estilos.boton} onClick={copiar}>Copiar código</button>
    </details>
  );
}

// Abre la web del supermercado con los productos cargados: ahí se elige el retiro y se paga.
// Con favorito es opcional y va plegado: lo principal es la lista de CompraGuiada.
function Carrito({ cadena, compras, web }) {
  const { enlace, listos, faltan } = armarCarrito(cadena, compras, web);
  if (!enlace) return null;

  const conFavorito = Boolean(CON_FAVORITO[cadena]);
  const Marco = conFavorito ? "details" : "div";

  return (
    <Marco className={conFavorito ? estilos.plegable : estilos.separado}>
      {conFavorito && <summary className={estilos.texto}>Cargar todo junto (opcional, más cómodo en la PC)</summary>}
      {!conFavorito && (
        <p className={estilos.texto} style={{ marginBottom: 10 }}>
          <b>Antes, iniciá sesión en la web de {SUPERMERCADOS[cadena]} y revisá que esté tu sucursal.</b> Si no,
          los precios y descuentos pueden ser otros.
        </p>
      )}
      <a data-guia="carrito-web" href={enlace} target="_blank" rel="noreferrer" className={estilos.principal}>
        Armar carrito en {SUPERMERCADOS[cadena]} ({listos} de {compras.length})
      </a>
      {conFavorito ? (
        <>
          <p className={`${estilos.texto} ${estilos.separado}`}>
            Antes, iniciá sesión en su web y elegí la sucursal. Cuando se abra, tocá tu
            favorito <b>Cargar {SUPERMERCADOS[cadena]}</b>. En el celular, escribí ese nombre en la barra
            de direcciones y elegilo de la lista.
          </p>
          <AyudaFavorito cadena={cadena} />
        </>
      ) : (
        <p className={`${estilos.texto} ${estilos.separado}`}>
          Se abre la web del supermercado: ahí elegís el retiro y pagás. Si ya lo habías armado,
          vaciá el carrito antes, porque las cantidades se suman.
        </p>
      )}
      {faltan.length > 0 && (
        <p className={`${estilos.texto} ${estilos.separado}`}>
          <b>No se {faltan.length === 1 ? "puede" : "pueden"} agregar así. Buscá a mano:</b>{" "}
          {faltan.map(c => `${c.cantidad} x ${describirCompra(c)}`).join("; ")}
        </p>
      )}
    </Marco>
  );
}

// Donde el carrito no se carga con un enlace: abre la búsqueda de cada producto y se va tildando.
function CompraGuiada({ cadena, compras, catalogo, agregados, tildar }) {
  const listos = compras.filter(c => agregados[c.clave]).length;

  return (
    <details data-guia="carrito-guiado" className={estilos.plegable}>
      <summary><b>Comprar en la web de {SUPERMERCADOS[cadena]} ({listos} de {compras.length})</b></summary>
      <p className={estilos.texto}>
        <b>Iniciá sesión en su web y revisá que esté tu sucursal:</b> si no, los precios pueden ser otros.
        Después, buscá cada producto, agregalo al carrito y tildalo acá.
        {cadena === "jumbo" && " Con tu cuenta puede haber descuentos que acá no se ven."}
      </p>
      {compras.map(c => (
        <div key={c.clave} className={estilos.renglon}>
          <label className={`${estilos.casilla} ${estilos.crece}`}>
            <input
              type="checkbox"
              checked={Boolean(agregados[c.clave])}
              onChange={e => tildar(c.clave, e.target.checked)}
            />
            <span style={{ opacity: agregados[c.clave] ? 0.5 : 1 }}>
              <b>{c.cantidad} x</b> {describirCompra(c)}
            </span>
          </label>
          {/* ✅ siempre la misma pestaña, para no abrir una por producto */}
          <a
            href={enlaceBusqueda(cadena, c.opcion, catalogo.porEan.get(c.opcion.ean)?.marca)}
            target={`super-${cadena}`}
            referrerPolicy="no-referrer"
            className={estilos.boton}
          >
            Buscar
          </a>
        </div>
      ))}
    </details>
  );
}

// Solo informativo: la compra recomendada es la repartida.
function CompraCompleta({ completas, total, conGastos }) {
  const { cadenas, comunes, repartida } = completas;

  return (
    <Tarjeta titulo="Si compraras todo en un solo supermercado">
      <p className={estilos.texto} style={{ marginBottom: 8 }}>
        Es solo informativo: no cambia la compra de arriba.
        {comunes > 0 && ` "En común" suma ${comunes === 1 ? "el producto" : `los ${comunes} productos`} que tienen todos, a igual tamaño.`}
        {conGastos && " Los totales incluyen los costos de armado y envío."}
      </p>

      <div className={estilos.linea}>
        <div className={estilos.extremos}><b>Repartida, como arriba</b><b>{pesos(total)}</b></div>
        {comunes > 0 && <div className={estilos.texto}>En común: {pesos(repartida)}</div>}
      </div>
      {cadenas.map(c => (
        <div key={c.cadena} className={estilos.linea}>
          <div className={estilos.extremos}><span>{SUPERMERCADOS[c.cadena]}</span><span>{pesos(c.total)}</span></div>
          <div className={estilos.texto}>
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
function Cantidades({ renglones, oportunidades, cambiar, aclarar }) {
  const filas = renglones.map(r => {
    const oferta = oportunidades[r.clave];
    return (
      <div key={r.clave} className={estilos.renglon}>
        <div className={estilos.crece}>
          {nombreRenglon(r)}
          {aclarar && <small>{aclarar(r)}</small>}
          {r.soloOferta && (
            <small>
              {oferta
                ? `En oferta en ${SUPERMERCADOS[oferta.cadena]}: ${pesos(oferta.precio)}`
                : "Solo en oferta: hoy no hay"}
            </small>
          )}
        </div>
        <Contador cantidad={r.cantidad} nombre={nombreRenglon(r)} cambiar={cantidad => cambiar(r.clave, cantidad)} />
      </div>
    );
  });
  return <div className={renglones.length > MUCHOS ? ancho.enDos : undefined}>{filas}</div>;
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
  pasarAWeb,
  armarPresencial
}) {
  const [oficial, setCatalogo] = useState(null);
  const [fallo, setFallo] = useState(false);
  const [abierta, setAbierta] = useState(null);
  const [guardando, setGuardando] = useState(false);
  const [consulta, setConsulta] = useState({ web: {}, buscando: true, fallaron: [], avance: 0 });
  const { cantidades, forzados, fijadas, desplegados = {} } = ajustes;
  const elegida = ajustes.elegida
    || (listaActual.length || !listas.length ? "actual" : listas[0].id);

  useEffect(() => {
    cargarCatalogo().then(setCatalogo).catch(error => {
      console.error(error);
      setFallo(true);
    });
  }, []);

  const fechaHoy = new Date().toLocaleDateString("sv");
  const conPlus = Boolean(opciones) && usaPlus(opciones);
  const plus = usePlus(Boolean(opciones) && necesitaPlus(opciones));
  const catalogo = useMemo(() => {
    const conOfertas = catalogoConOfertas(oficial, plus, fechaHoy);
    return conPlus ? catalogoConPlus(conOfertas, plus) : conOfertas;
  }, [oficial, plus, conPlus, fechaHoy]);

  const guardada = listas.find(l => l.id === elegida);
  const items = guardada ? guardada.items : listaActual;
  // ✅ lo que se eligió acá; si no, lo que dice la lista
  const presencial = (ajustes.compra || guardada?.compra) === "presencial";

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

  // ✅ en el local también vale el precio de la web de lo que va por peso
  const porConsultar = useMemo(
    () => (presencial ? ajustados.map(r => ({ ...r, conPeso: true })) : ajustados),
    [ajustados, presencial]
  );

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
      mostrar({ buscando: true, avance: 0 });
      const cadenas = cadenasWeb.split(",").filter(Boolean);
      const pedidos = cadenas.map(c => armarPedidos(c, porConsultar, catalogo));
      const total = pedidos.flat().length;
      let hechos = 0;
      // ✅ solo el avance: con los precios se vuelve a comparar todo, y alcanza con hacerlo al final
      const contar = () => {
        hechos += 1;
        const avance = hechos / total;
        if (vigente) setConsulta(prev => ({ ...prev, avance }));
      };
      const resultados = await Promise.allSettled(cadenas.map((c, i) =>
        Promise.all(pedidos[i].map(items => pedirPreciosWeb(c, cp, items).finally(contar)))
      ));
      resultados.filter(r => r.reason).forEach(r => console.error(r.reason));
      mostrar({ buscando: false, fallaron: cadenas.filter((_, i) => resultados[i].status === "rejected") });
    }, 400);

    return () => {
      vigente = false;
      clearTimeout(espera);
    };
  }, [porConsultar, catalogo, cp, cadenasWeb]);

  const promociones = usePromosDelDia(opciones);

  const resultado = useMemo(() => {
    if (!catalogo || !opciones) return null;
    // ✅ fecha local: con toISOString, a la noche ya sería mañana
    const hoy = new Date().toLocaleDateString("sv");
    return comparar({ renglones: ajustados, catalogo, web: consulta.web, opciones, forzados, hoy });
  }, [ajustados, catalogo, consulta.web, opciones, forzados]);

  // Cuánto bajaría el total con PLUS o Mi Carrefour, si nadie los tiene: puede cambiar dónde conviene cada producto.
  const siTuvieran = useMemo(() => {
    if (!resultado || consulta.buscando || presencial) return [];
    const comprados = r => r.supermercados.reduce((t, s) => t + s.compras.length, 0);
    return ["anonima", "carrefour"].flatMap(cadena => {
      const { uso, socio } = opciones.supermercados[cadena];
      if (uso === "no" || socio) return [];
      const otro = comparar({
        renglones: ajustados,
        catalogo: cadena === "anonima" ? catalogoConPlus(catalogo, plus) : catalogo,
        web: consulta.web,
        opciones: { ...opciones, supermercados: { ...opciones.supermercados, [cadena]: { ...opciones.supermercados[cadena], socio: true } } },
        forzados,
        hoy: fechaHoy
      });
      const ahorro = Math.round(resultado.total - otro.total);
      // ✅ con lo mismo comprado: si no, los totales no se pueden comparar
      if (ahorro < 1 || comprados(otro) !== comprados(resultado)) return [];
      const enEse = otro.supermercados.find(s => s.cadena === cadena)?.compras.length || 0;
      return [{ cadena, programa: PROGRAMAS_SOCIOS[cadena], ahorro, donde: `comprando ${cuantos(enEse)} en ${SUPERMERCADOS[cadena]}` }];
    });
  }, [resultado, consulta.buscando, consulta.web, presencial, opciones, ajustados, catalogo, plus, forzados, fechaHoy]);

  const sugerencias = useMemo(() => new Map(
    (resultado?.supermercados || []).flatMap(s => s.compras.map(c => [c.clave, c.buscarSugeridas()]))
  ), [resultado]);
  // ✅ lo que ya se eligió a mano no hace falta sugerirlo
  const sugeridaDe = c => (c.fijada ? null : sugerencias.get(c.clave)?.novedad);

  const porRevisar = c => Boolean(sugeridaDe(c) || c.masCantidad);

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
  // ✅ si una web falló, ahí también se usan los oficiales
  const deOtroDia = [...new Set([...(catalogo && opciones ? atrasados(catalogo, opciones) : []), ...consulta.fallaron])];
  const omitidos = Object.keys(forzados).filter(c => forzados[c] === false);

  const visitados = resultado?.supermercados.map(s => s.cadena) || [];

  // Lo que se pagaría en cada supermercado con las promociones del día elegido.
  const estimarPromos = despues => Object.fromEntries((resultado?.supermercados || []).flatMap(s => {
    const compras = s.compras.map(c => ({
      total: c.total, enOferta: Boolean(c.promo), deBanco: Boolean(c.deBanco), producto: catalogo.porEan.get(c.opcion.ean)
    }));
    const propias = promociones.propiasDe(s.cadena).filter(p => Boolean(p.despues) === despues);
    const estimada = estimarCompra(propias, compras);
    return estimada ? [[s.cadena, estimada]] : [];
  }));
  const estimadas = estimarPromos(false);
  const devoluciones = estimarPromos(true);
  const ahorroPromos = Object.values(estimadas).reduce((t, e) => t + e.ahorro, 0);
  const diaPromos = promociones.dias.find(d => d.fecha === promociones.fecha).texto;

  const programas = opciones && programasDe(opciones);
  const ahorrarCon = ({ cadena, compras }) => ahorroConPrograma(cadena, compras.map(c => ({ ...c, producto: catalogo.porEan.get(c.opcion.ean) })), {
    opciones, plus, hoy: fechaHoy, promos: promociones.propiasDe(cadena), deClub: promociones.deClub
  });
  const pagoEn = cadena => {
    const enElMomento = estimadas[cadena];
    const e = enElMomento || devoluciones[cadena];
    if (!e) return [];
    const cuanto = enElMomento ? `${pesos(e.total)}, ahorrás ${pesos(e.ahorro)}` : `te devolverían ${pesos(e.ahorro)} después`;
    return [`Conviene pagar ${describirCon(e.con)}, ${diaPromos.replace("hoy, ", "el ")}: ${cuanto}`];
  };

  return (
    <div className={estilos.pantalla}>
      <h1 className={pantalla.titulo}>Comparar precios</h1>
      {catalogo && <EstadoPrecios catalogo={catalogo} />}

      <select
        value={guardada ? elegida : "actual"}
        onChange={e => {
          setAjustes({ elegida: e.target.value, cantidades: {}, forzados: {}, fijadas: {}, desplegados });
          setAbierta(null);
        }}
        aria-label="Lista para comparar"
        data-guia="lista"
        className={estilos.campo}
      >
        <option value="actual">Selección actual ({listaActual.length})</option>
        {listas.map(l => (
          <option key={l.id} value={l.id}>
            Lista guardada {l.mes}/{l.anio} ({l.items?.length || 0})
          </option>
        ))}
      </select>
      {items?.length > 0 && (
        <div className={estilos.separado}>
          <ElegirCompra compra={presencial ? "presencial" : "web"} elegir={compra => setAjustes(prev => ({ ...prev, compra }))} />
        </div>
      )}

      {!items?.length ? (
        <p className={`${estilos.texto} ${estilos.centrado}`}>
          Elegí productos o una lista guardada para comparar.
        </p>
      ) : fallo ? (
        <p className={`${estilos.texto} ${estilos.centrado}`}>
          No se pudieron cargar los precios. Revisá la conexión y volvé a entrar.
        </p>
      ) : !resultado ? (
        <p className={`${estilos.texto} ${estilos.centrado}`}>Comparando precios...</p>
      ) : presencial ? (
        <ComprarEnLocal
          key={elegida}
          renglones={ajustados}
          sinMarcas={sinMarcas}
          catalogo={catalogo}
          web={consulta.web}
          plus={plus}
          opciones={opciones}
          hoy={fechaHoy}
          buscando={consulta.buscando}
          avance={consulta.avance}
          porWeb={resultado}
          pasarAWeb={() => pasarAWeb(guardada?.id)}
          armar={carrito => armarPresencial({ ...carrito, lista: guardada?.id || "actual" })}
        />
      ) : (
        <>
          <div className={ancho.resumen}>
          <div data-guia={consulta.buscando ? undefined : "total"} className={estilos.total}>
            Total estimado
            <b>{pesos(resultado.total)}</b>
            {consulta.buscando ? "Buscando precios web..." : (
              <>
                Precios actualizados
                {deOtroDia.length > 0 && `, salvo algunos de ${enumerar(deOtroDia)}, que son del ${fechaCorta(catalogo.fecha)}`}.
              </>
            )}
            {resultado.supermercados.filter(describirGastos).map(s => (
              <div key={s.cadena}>En {SUPERMERCADOS[s.cadena]} incluye {describirGastos(s)}.</div>
            ))}
            {resultado.envio > 0 && <div>El envío es si en la web del supermercado elegís que te lo lleven.</div>}
            {ahorroPromos > 0 && (
              <>
                {!resultado.armado && !resultado.envio && <br />}
                Con tus promos del {diaPromos.replace("hoy, ", "")}, <strong>{pesos(resultado.total - ahorroPromos)}</strong>.
              </>
            )}
          </div>

          <div>
          {!consulta.buscando && consulta.fallaron.length > 0 && (
            <p className={`${estilos.texto} ${estilos.separado}`}>
              No se pudo consultar la web de {enumerar(consulta.fallaron)}:
              se usan los precios oficiales, que no incluyen las ofertas de la web.
            </p>
          )}

          {siTuvieran.map(a => <SiTuvieras key={a.cadena} ahorro={a} />)}

          {conPlus && <EstadoPlus plus={plus} hoy={fechaHoy} />}

          {catalogo.avisos.map(a => <p key={a} className={`${estilos.texto} ${estilos.separado}`}>{a}</p>)}

          {sinConfirmar.length > 0 && (
            <div className={estilos.renglon}>
              <span className={`${estilos.texto} ${estilos.crece}`}>
                {sinConfirmar.length === 1 ? "1 producto usa" : `${sinConfirmar.length} productos usan`} marcas
                sin guardar: <b>{resumir(sinConfirmar)}</b>
              </span>
              <button className={estilos.boton} onClick={() => revisarMarcas(sinConfirmar)}>Revisar</button>
            </div>
          )}

          {sinAgregar.length > 0 && (
            <p className={`${estilos.texto} ${estilos.separado}`}>
              Para elegirles marcas, primero guardá en el catálogo, desde la Lista:{" "}
              <b>{resumir(sinAgregar)}</b>
            </p>
          )}

          </div>
          </div>

          <div className={ancho.supermercados}>
          {resultado.supermercados.map(s => (
            <section key={s.cadena} className={estilos.tarjeta}>
              <button
                className={estilos.desplegar}
                data-guia="supermercado"
                aria-expanded={Boolean(desplegados[s.cadena])}
                onClick={() => ajustar("desplegados", s.cadena, !desplegados[s.cadena])}
              >
                <span className={`${estilos.extremos} ${estilos.supermercado}`}>
                  <span>{SUPERMERCADOS[s.cadena]}</span><span>{pesos(s.total)}</span>
                </span>
                <span className={`${estilos.texto} ${estilos.flecha}`}>
                  <span>
                    {describirSucursal(s.sucursal)}
                    <br />
                    {s.compras.length} {s.compras.length === 1 ? "producto" : "productos"}
                    {describirGastos(s) && ` · más ${describirGastos(s)}`}
                    {faltaEnvio(opciones, s.cadena) && " · falta el costo de envío, en Opciones"}
                  </span>
                </span>
                {s.compras.some(porRevisar) && (
                  <span className={estilos.revisar}>{s.compras.filter(porRevisar).length} para revisar</span>
                )}
              </button>
              {estimadas[s.cadena] && <ConPromo estimada={estimadas[s.cadena]} dia={diaPromos} />}
              {devoluciones[s.cadena] && <ConPromo estimada={devoluciones[s.cadena]} dia={diaPromos} despues />}
              {s.cadena === "masonline" && <SiTuvieras ahorro={ahorrarCon(s)} />}
              {MINIMO_WEB[s.cadena] && (
                <p className={`${estilos.texto} ${estilos.separado}`}>
                  {s.total < MINIMO_WEB[s.cadena] && <b>Te faltan {pesos(MINIMO_WEB[s.cadena] - s.total)}. </b>}
                  Su web pide una compra mínima de {pesos(MINIMO_WEB[s.cadena])}.
                </p>
              )}
              {s.bajoMinimo && (
                <p className={`${estilos.texto} ${estilos.separado}`}>
                  <b>No llega a los {pesos(opciones.minimoPedido)} que pusiste como mínimo en Opciones.</b> Se incluye porque elegiste comprar algo acá.
                </p>
              )}
              {desplegados[s.cadena] && (
                <div className={`${estilos.separado} ${estilos.compras}`}>
                  {s.compras.map(c => (
                    <Compra
                      key={c.clave}
                      cadena={s.cadena}
                      original={renglones.find(r => r.clave === c.clave)?.cantidad ?? c.cantidad}
                      cambiar={cambiarCantidad}
                      sugerida={sugeridaDe(c)}
                      sinPlus={conPlus && s.cadena === "anonima" && faltaPlus({ ...catalogo.porEan.get(c.opcion.ean), ean: c.opcion.ean }, plus, fechaHoy)}
                      programas={programas}
                      compra={c}
                      abierta={abierta === c.clave}
                      abrir={() => setAbierta(abierta === c.clave ? null : c.clave)}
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
                        />
                      )}
                    </Compra>
                  ))}
                </div>
              )}
              {CON_BUSCADOR[s.cadena] && (
                <CompraGuiada
                  cadena={s.cadena}
                  compras={s.compras}
                  catalogo={catalogo}
                  agregados={ajustes.agregados || {}}
                  tildar={(clave, valor) => ajustar("agregados", clave, valor)}
                />
              )}
              {(CON_CARRITO[s.cadena] || CON_FAVORITO[s.cadena]) && !consulta.buscando && !consulta.fallaron.includes(s.cadena) && (
                <Carrito cadena={s.cadena} compras={s.compras} web={consulta.web} />
              )}
              {(resultado.supermercados.length > 1 || s.forzado) && (
                <button data-guia="no-ir" className={estilos.enlace} onClick={() => forzar(s.cadena, s.forzado ? undefined : false)}>
                  {s.forzado ? "No incluir" : "No ir"} a {SUPERMERCADOS[s.cadena]}
                </button>
              )}
            </section>
          ))}
          </div>

          <div className={ancho.medida}>
          <div className={`${ancho.mitades} ${ancho.tarjetas}`}>
          <PromosBancarias
            promociones={promociones}
            cadenas={[
              ...resultado.supermercados.map(s => s.cadena),
              ...resultado.descartados.map(d => d.cadena)
            ]}
          />

          {sacados.length > 0 && (
            <Tarjeta titulo="Sacados de esta compra">
              {sacados.map(r => (
                <div key={r.clave} className={estilos.renglon}>
                  <span className={estilos.crece}>{r.cantidad} x {nombreRenglon(r)}</span>
                  <button className={estilos.boton} onClick={() => ajustar("cantidades", r.clave, undefined)}>Volver a agregar</button>
                </div>
              ))}
            </Tarjeta>
          )}

          {(resultado.descartados.length > 0 || omitidos.length > 0) && (
            <Tarjeta titulo="No se incluyen">
              {resultado.descartados.map(d => (
                <div key={d.cadena} className={estilos.renglon}>
                  <span className={`${estilos.texto} ${estilos.crece}`}>
                    <b>{SUPERMERCADOS[d.cadena]}:</b>{" "}
                    {d.cantidad
                      ? `${d.cantidad} ${d.cantidad === 1 ? "producto" : "productos"}, ahorrarías ${pesos(d.ahorro)}`
                      : d.porGastos
                        ? "lo que ahorrarías no cubre lo que cobra por el pedido"
                        : "no tiene nada más barato"}
                  </span>
                  {d.cantidad > 0 && (
                    <button className={estilos.boton} onClick={() => forzar(d.cadena, true)}>Incluir</button>
                  )}
                </div>
              ))}
              {omitidos.map(c => (
                <div key={c} className={estilos.renglon}>
                  <span className={`${estilos.texto} ${estilos.crece}`}>
                    <b>{SUPERMERCADOS[c]}:</b> lo sacaste de esta compra
                  </span>
                  <button className={estilos.boton} onClick={() => forzar(c, undefined)}>Volver a usar</button>
                </div>
              ))}
            </Tarjeta>
          )}

          {resultado.soloAfuera.length > 0 && (
            <Tarjeta titulo="No están donde vas a comprar">
              {resultado.soloAfuera.map(r => (
                <div key={r.clave} className={estilos.linea}>
                  <div>{r.cantidad} x {nombreRenglon(r)}</div>
                  {/* ✅ ya se va a ese supermercado, pero a otra sucursal */}
                  {r.cadenas.filter(c => visitados.includes(c)).map(c => (
                    <div key={c} className={estilos.texto}>
                      Está en {SUPERMERCADOS[c]}, pero en otra sucursal:{" "}
                      {r.sucursales.filter(id => id.startsWith(`${c}-`)).map(describirSucursal).join(", ")}
                    </div>
                  ))}
                  <div className={estilos.grupo}>
                    {r.cadenas.filter(c => !visitados.includes(c)).map(c => (
                      <button key={c} className={estilos.boton} onClick={() => forzar(c, true)}>
                        Ir a {SUPERMERCADOS[c]}
                      </button>
                    ))}
                  </div>
                </div>
              ))}
            </Tarjeta>
          )}

          {variados.length > 0 && (
            <Tarjeta titulo="Variedades" renglones={variados}>
              <p className={estilos.texto}>Repartí cuántos querés de cada una.</p>
              <Cantidades
                renglones={variados}
                oportunidades={resultado.oportunidades}
                cambiar={cambiarCantidad}
              />
            </Tarjeta>
          )}

          {resultado.agotados.length > 0 && (
            <Tarjeta titulo="No disponibles en la web" renglones={resultado.agotados}>
              <p className={estilos.texto}>
                No están en el total. Puede haber en la sucursal, o con menos cantidad u otra marca.
              </p>
              <Cantidades
                renglones={resultado.agotados}
                oportunidades={resultado.oportunidades}
                cambiar={cambiarCantidad}
              />
            </Tarjeta>
          )}

          {resultado.sinPrecio.length > 0 && (
            <Tarjeta titulo="No se pudieron comparar" renglones={resultado.sinPrecio}>
              <p className={estilos.texto}>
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
              />
              {sinPrecioEditables.length > 0 && (
                <button className={`${estilos.boton} ${estilos.separado}`} onClick={() => revisarMarcas(sinPrecioEditables)}>
                  Cambiar marcas
                </button>
              )}
            </Tarjeta>
          )}

          {sinMarcas.length > 0 && (
            <Tarjeta titulo="Sin marcas elegidas" renglones={sinMarcas}>
              <p className={estilos.texto}>
                No están en el total. Para compararlos, elegí qué marcas les sirven.
              </p>
              <Cantidades
                renglones={sinMarcas}
                oportunidades={resultado.oportunidades}
                cambiar={cambiarCantidad}
              />
              {sinElegir.length > 0 && (
                <button className={estilos.boton} onClick={() => revisarMarcas(sinElegir)}>Elegir marcas</button>
              )}
            </Tarjeta>
          )}
          </div>
          </div>

          <button
            onClick={() => window.open(
              `https://wa.me/?text=${encodeURIComponent(armarTexto(resultado, sinMarcas, catalogo.fecha, deOtroDia, programas, pagoEn))}`
            )}
            data-guia="enviar"
            className={estilos.principal}
            style={{ marginTop: 16 }}
          >
            Enviar la compra repartida
          </button>

          {resultado.completas.cadenas.length > 1 && (
            <CompraCompleta
              completas={resultado.completas}
              total={resultado.total}
              conGastos={Object.entries(opciones.supermercados).some(([c, s]) => s.uso !== "no" && describirGastos(gastosWeb(opciones, c)))}
            />
          )}

          {cambios.length > 0 && (
            <button
              onClick={guardarCambios}
              disabled={guardando}
              className={`${estilos.principal} ${estilos.flotante}`}
            >
              {guardando ? "Guardando..." : `Guardar cantidades en la lista (${cambios.length})`}
            </button>
          )}
        </>
      )}
    </div>
  );
}
