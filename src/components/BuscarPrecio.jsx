import { useEffect, useMemo, useState } from "react";
import usePlus from "../hooks/usePlus";
import usePromos from "../hooks/usePromos";
import { cargarCatalogo, cargarNombresWeb } from "../services/hogar";
import { leerPreciosWeb, pedirPreciosWeb } from "../services/web";
import { CON_PROMOS, estimarPorCantidad, estimarPrecio, localesCoope, LUGARES, promosEn, promosPara, puedeUsarPromos, quedaExcluido } from "../utils/bancos";
import { buscarPrecios, calcularCantidades, compararLugares, elegirMejor, ofertaPorCantidad, ordenarPorPrecio, sePuedeBuscar, sumarNombresWeb } from "../utils/buscador";
import { proximosDias } from "../utils/fecha";
import { describirSucursal, fechaCorta, pesos, POR_MEDIDA, porMedida } from "../utils/formato";
import { describirOpcion } from "../utils/marcas";
import { MINIMO_WEB, SUPERMERCADOS } from "../utils/opciones";
import { paraUnidades } from "../utils/packs";
import { catalogoConOfertas, faltaPlus, usaPlus, usaSucursalPlus } from "../utils/plus";
import { armarCarrito, armarPedidos, CON_CARRITO, CON_WEB, enlaceBusqueda } from "../utils/web";
import Contador from "./Contador";
import estilos from "./Detalle.module.css";
import EstadoPlus from "./EstadoPlus";
import EstadoPrecios from "./EstadoPrecios";
import pantalla from "./Pantalla.module.css";
import SearchBar from "./SearchBar";

const POR_PAGINA = 8;
const SIN_WEB = {};
const MAXIMO = 99;
// En los precios oficiales no figura ninguna oferta de sus sucursales: se saben por su web.
const SIN_OFERTAS_LOCAL = ["masonline", "jumbo"];

const enKilos = kilos => `${kilos.toLocaleString("es-AR", { maximumFractionDigits: 2 })} kg`;

// "$20.000 en La Anónima y Carrefour; $10.000 en Jumbo"
function describirMinimos(supermercados) {
  const porMonto = {};
  Object.entries(MINIMO_WEB)
    .filter(([cadena]) => supermercados[cadena]?.uso !== "no")
    .forEach(([cadena, monto]) => (porMonto[monto] ||= []).push(SUPERMERCADOS[cadena]));
  return Object.entries(porMonto)
    .sort(([a], [b]) => b - a)
    .map(([monto, nombres]) => `${pesos(Number(monto))} en ${new Intl.ListFormat("es").format(nombres)}`)
    .join("; ");
}

// "con Naranja X", "por ser jubilado"
function describirCon(con) {
  if (con.startsWith("Jubilados")) return con.replace("Jubilados", "por ser jubilado");
  return `con ${con === "Cualquier medio de pago" ? "cualquier medio de pago" : con}`;
}

function describirCondiciones({ sinTope, tope, compraMinima, lugar }) {
  return [
    sinTope ? "Sin tope" : tope ? `Tope de ${pesos(tope)}` : "No informa el tope",
    compraMinima && `compra mínima de ${pesos(compraMinima)}`,
    lugar === "local" && LUGARES.local.toLowerCase()
  ].filter(Boolean).join(" · ");
}

// Cómo se llega al precio con la promo: "$ 22.400 − 15% con Mercado Pago". `base`: el precio sin ella.
function ConPromo({ base, estimado: { con, total, minimo, promos, sinBanco } }) {
  const [menor, mayor] = [promos[0].porcentaje, promos.at(-1).porcentaje];
  const alTope = promos[0].llegaAlTope && promos[0].tope;
  return (
    <>
      <div className={estilos.oferta}>
        {pesos(base)} − {alTope ? pesos(alTope) : `${menor}%`} {describirCon(con)}{alTope && " (llega al tope)"}
        {Math.round(total) !== Math.round(minimo) && `. Según tu tarjeta o plan, hasta ${mayor}%: ${pesos(minimo)}`}
        {sinBanco && ", sin la oferta de Carrefour Banco"}
      </div>
      <details className={`${estilos.plegable} ${estilos.texto}`}>
        <summary>{promos.length === 1 ? describirCondiciones(promos[0]) : "Ver condiciones"}</summary>
        {promos.map(p => (
          <p key={p.id} className={`${estilos.texto} ${estilos.separado}`}>
            <b>{p.porcentaje}% · {describirCondiciones(p)}.</b> {p.titulo}. {p.detalle}
            {p.excluye && <><br /><b>No incluye:</b> {p.excluye}</>}
          </p>
        ))}
      </details>
    </>
  );
}

function Plus({ plus: { precio, minimo, verificado, fecha, descuento }, sinPlus }) {
  if (!verificado) {
    return (
      <div className={estilos.texto}>
        PLUS sin verificar: {pesos(precio)}{minimo > 1 && ` llevando ${minimo}`} el {fechaCorta(fecha)}
      </div>
    );
  }
  return (
    <>
      <div className={estilos.oferta}>
        PLUS{minimo > 1 && ` llevando ${minimo}`} {pesos(precio)}{minimo > 1 && " cada uno"} (-{descuento}%)
      </div>
      <div className={estilos.texto}>
        {sinPlus && `Sin PLUS, ${pesos(sinPlus)}. `}Visto en la web el {fechaCorta(fecha)}
      </div>
    </>
  );
}

// Lo que cobra ese supermercado por preparar el pedido, si cobra.
const masArmado = (armado, donde = "") => (armado > 0 ? ` (más ${pesos(armado)} de armado por pedido${donde})` : "");

// Dónde sale menos, comprando en la sucursal o por la web.
function Cartel({ lugares: { local, web, gana } }) {
  const describir = ({ cadena, costo, armado }) => `${pesos(costo)} en ${SUPERMERCADOS[cadena]}${masArmado(armado)}`;
  return (
    <div className={estilos.cartel} role="status">
      {gana === "local" && <><b>Más barato presencial:</b> {describir(local)}. Por la web, {describir(web)}.</>}
      {gana === "web" && <><b>Más barato por la web:</b> {describir(web)}. Presencial, {describir(local)}.</>}
      {!gana && <><b>Sale lo mismo presencial que por la web:</b> {describir(local)}{local.cadena === web.cadena ? masArmado(web.armado, " por la web") : ` y ${describir(web)}`}.</>}
    </div>
  );
}

// `etiqueta`: "el más barato", si lo es. `conviene`: cuándo, si es el recomendado para el día elegido.
// `enWeb`: al comprar en la sucursal, lo que cuesta en la web de ese supermercado.
// `unico`: ningún otro supermercado lo tiene. `sinPlus`: puede tener un PLUS que no conocemos.
function Precio({ precio: p, cantidad, kilos, etiqueta, conviene, unico, sinPlus, elegido, elegir, enWeb }) {
  const presencial = !elegir;
  const costo = p.conPromo?.total ?? p.total;
  const minima = p.conPromo?.promos[0].compraMinima;
  const conBanco = p.deBanco && !p.conPromo?.sinBanco;
  return (
    <div className={conviene ? `${estilos.linea} ${estilos.conviene}` : estilos.linea}>
      {conviene && (
        <div className={estilos.oferta}>
          ✓ {unico ? `Solo lo encontramos en ${SUPERMERCADOS[p.cadena]}` : presencial ? `Si comprás en el local, ${conviene} conviene ${SUPERMERCADOS[p.cadena]}` : `Te conviene ${conviene}`}{!unico && `, llevando ${kilos ? enKilos(kilos) : cantidad}`}
          {minima && `, si tu compra llega a ${pesos(minima)}`}
        </div>
      )}
      <label className={estilos.elegir} style={{ fontWeight: conviene ? 700 : undefined, cursor: presencial ? "auto" : undefined }}>
        {/* ✅ tocar el que ya está elegido lo saca */}
        {!presencial && <input type="checkbox" checked={elegido} onChange={() => elegir(elegido ? null : p.cadena)} />}
        <span className={estilos.crece}>{SUPERMERCADOS[p.cadena]}{etiqueta && ` · ${etiqueta}`}</span>
        <span>{pesos(costo)}</span>
      </label>
      {p.conPromo && <ConPromo estimado={p.conPromo} base={p.conPromo.sinBanco ? p.sinBanco : p.total} />}
      {kilos && kilos !== 1 && <div className={estilos.texto}>{pesos(costo / kilos)} el kilo</div>}
      {!kilos && cantidad > 1 && (
        <div className={estilos.texto}>{pesos(costo / cantidad)} cada uno</div>
      )}
      {p.deBanco && (
        <div className={estilos.oferta}>
          {conBanco ? `Precio con Carrefour Banco. Sin él, ${pesos(p.sinBanco)}` : `Con la oferta de Carrefour Banco, ${pesos(p.total)}`}
        </div>
      )}
      {p.plus && <Plus plus={p.plus} sinPlus={p.sinPlus} />}
      {p.promo && (
        <div className={estilos.texto}>
          En oferta{p.web && " en la web"}{p.segunWeb && ", según su web"}
          {p.deSocio && " con Mi Carrefour"}
          {p.promo.hasta && ` hasta el ${fechaCorta(p.promo.hasta)}`}
        </div>
      )}
      {p.soloWeb && <div className={estilos.texto}>Precio de la web: no lo informa en los oficiales</div>}
      {sinPlus && <div className={estilos.texto}>Puede tener PLUS: revisalo en su web</div>}
      {p.deHoy && !p.plus && <div className={estilos.texto}>Precio de hoy, visto en su web</div>}
      {p.totalSocio && <div className={estilos.texto}>Con Mi Carrefour, {pesos(p.totalSocio)}</div>}
      {[p.conMasComun, p.conMas].filter(Boolean).map(o => (
        <div key={o.precio} className={o.banco ? estilos.oferta : estilos.texto}>
          Llevando {o.minimo}{o.banco && " con Carrefour Banco"}, {pesos(o.precio)} cada uno
        </div>
      ))}
      {p.masPromo && (
        <div className={estilos.oferta}>
          Llevando {p.masPromo.cantidad} y sumando el {p.masPromo.promos[0].porcentaje}% {describirCon(p.masPromo.con)}:
          {" "}{pesos(p.masPromo.precio)} cada uno
          {p.masPromo.promos[0].tope && ` (tope de ${pesos(p.masPromo.promos[0].tope)})`}
        </div>
      )}
      {p.soloAhi && <div className={estilos.texto}>Solo figura en {describirSucursal(p.sucursal)}</div>}
      {p.despues && (
        <div className={estilos.texto}>
          {p.despues.porcentaje}% {describirCon(p.despues.con)}: no se descuenta al pagar, lo devolverían después
        </div>
      )}
      {p.sinPorcentaje && (
        <div className={estilos.texto}>
          Hay promo {describirCon(p.sinPorcentaje.con)}, pero no informa el porcentaje.{" "}
          {p.sinPorcentaje.imagen && (
            <a href={p.sinPorcentaje.imagen} target="_blank" rel="noreferrer" className={estilos.resaltado}>Verlo en su imagen</a>
          )}
        </div>
      )}
      {presencial && SIN_OFERTAS_LOCAL.includes(p.cadena) && !p.segunWeb && (
        <div className={estilos.texto}>Precio sin ofertas: no está en su web y no informa las de sus sucursales</div>
      )}
      {p.segunWeb && p.cadena === "masonline" && (p.promo || p.conMas) && (
        <div className={estilos.texto}>No aclara si la oferta es solo para la web: confirmala en el local</div>
      )}
      {enWeb && Math.abs(enWeb.costo - costo) > costo * 0.005 && (
        <div className={enWeb.costo < costo ? estilos.oferta : estilos.texto}>
          {enWeb.costo < costo ? "Más barato por su web" : "Por su web sale más"}: {pesos(enWeb.costo)}{masArmado(enWeb.armado)}
        </div>
      )}
      {p.varia && <div className={estilos.texto}>Cambia según la sucursal. Este es el de {describirSucursal(p.sucursal)}</div>}
    </div>
  );
}

// `promosDe(cadena, fecha)`: las que se pueden usar ese día.
function Resultado({
  resultado: { producto, precios: normales, agotados, pieza }, cantidad, cambiarCantidad, buscando,
  elegido, elegir, dias, fecha, promosDe, ahorroMinimo, enWeb, mejor, sinPlus
}) {
  const menor = normales[0];
  const llevando = ofertaPorCantidad(normales, ahorroMinimo, cantidad);
  const estimar = (p, dia) => estimarPrecio(promosDe(p.cadena, dia), p, producto);
  // ✅ se decide con el descuento más bajo: el mayor puede ser de otra tarjeta o plan
  const costo = p => p.conPromo?.total ?? p.total;
  const precios = normales.map(p => ({
    ...p,
    conPromo: estimar(p, fecha),
    masPromo: p.conMas && estimarPorCantidad(promosDe(p.cadena, fecha), p.conMas, producto),
    despues: promosDe(p.cadena, fecha).find(x => x.despues && x.porcentaje && !quedaExcluido(x, producto)),
    sinPorcentaje: promosDe(p.cadena, fecha).find(x => x.imagen && !/cuotas/i.test(x.titulo))
  })).sort((a, b) => costo(a) - costo(b));

  const [conviene] = precios;
  const convienePromo = Boolean(conviene?.conPromo);
  const cuando = fecha === dias[0].fecha ? "hoy" : `el ${dias.find(d => d.fecha === fecha).texto}`;
  // ✅ la oferta por cantidad y la promo juntas pueden cambiar dónde conviene
  const conAmbas = precios.filter(p => p.masPromo).sort((a, b) => a.masPromo.precio - b.masPromo.precio)[0];
  const ambasConviene = conAmbas && conAmbas.masPromo.precio <= costo(conviene) / cantidad * (1 - ahorroMinimo / 100);
  const otroDia = precios.flatMap(p => dias.flatMap(d => {
    const estimado = d.fecha !== fecha && estimar(p, d.fecha);
    return estimado ? [{ ...estimado, cadena: p.cadena, texto: d.texto }] : [];
  })).reduce((a, b) => (!a || Math.round(b.total) < Math.round(a.total) ? b : a), null);
  const kilos = producto.porPeso ? cantidad * (pieza || 1) : null;
  const lugares = enWeb && compararLugares(precios.map(p => ({ cadena: p.cadena, costo: costo(p) })), enWeb);
  const soloEnWeb = enWeb?.filter(w => !precios.some(p => p.cadena === w.cadena)) || [];
  const nombre = describirOpcion({ ...producto, nombre: producto.nombreWeb || producto.nombre });
  return (
    <div className={estilos.tarjeta}>
      {mejor && (
        <div className={estilos.cartel} style={{ margin: "0 0 10px" }}>
          <b>★ El más barato de esta búsqueda</b>, por {POR_MEDIDA[mejor.unidad]}
        </div>
      )}
      <h3>{nombre}</h3>
      <div className={estilos.texto} style={{ marginBottom: 8 }}>
        {producto.porPeso
          ? (pieza ? `Se vende por peso: en la web, de a ${enKilos(pieza)}` : "Se vende por peso")
          : menor?.precioPorMedida && `Desde ${porMedida(menor.precioPorMedida)}${convienePromo ? ", sin promo" : ""}`}
      </div>
      {/* ✅ el contador, solo en el producto elegido: en todos, llena la pantalla */}
      {elegido ? (
        <div className={estilos.renglon}>
          <span className={estilos.crece}>{producto.pack ? `Packs de ${producto.pack} que llevo` : "Cuánto llevo"}</span>
          <Contador cantidad={cantidad} minimo={1} maximo={MAXIMO} nombre={nombre} texto={kilos ? enKilos(kilos) : cantidad} cambiar={cambiarCantidad} />
        </div>
      ) : (producto.pack || cantidad > 1) && (
        <div className={estilos.texto} style={{ marginBottom: 8 }}>
          Llevando {producto.pack
            ? `${cantidad} ${cantidad > 1 ? "packs" : "pack"} de ${producto.pack}`
            : kilos ? enKilos(kilos) : `${cantidad} unidades`}
        </div>
      )}
      {buscando && cantidad > 1 && <div className={estilos.texto}>Buscando el precio web por {kilos ? enKilos(kilos) : cantidad}...</div>}
      {lugares && <Cartel lugares={lugares} />}
      {precios.map(p => (
        <Precio
          key={p.cadena}
          precio={p}
          cantidad={cantidad}
          kilos={kilos}
          elegido={elegido === p.cadena}
          elegir={elegir}
          enWeb={enWeb?.find(w => w.cadena === p.cadena)}
          etiqueta={precios.length > 1 && Math.round(costo(p)) === Math.round(costo(conviene)) && "el más barato"}
          conviene={Math.round(costo(p)) === Math.round(costo(conviene)) && cuando}
          unico={precios.length === 1}
          sinPlus={p.cadena === "anonima" && sinPlus}
        />
      ))}
      {llevando && llevando.precio < costo(conviene) / cantidad && (
        <p className={`${estilos.linea} ${estilos.oferta}`} style={{ margin: 0 }}>
          Si llevás {llevando.cantidad}, conviene {SUPERMERCADOS[llevando.cadena]}{llevando.programa && ` con ${llevando.programa}`}:{" "}
          {pesos(llevando.precio)} cada uno, {pesos(llevando.precio * llevando.cantidad)} en total
        </p>
      )}
      {ambasConviene && precios.length > 1 && (
        <p className={`${estilos.linea} ${estilos.oferta}`} style={{ margin: 0 }}>
          Si llevás {conAmbas.masPromo.cantidad} con tu promo, conviene {SUPERMERCADOS[conAmbas.cadena]}:{" "}
          {pesos(conAmbas.masPromo.precio)} cada uno, {pesos(conAmbas.masPromo.precio * conAmbas.masPromo.cantidad)} en total
          {conAmbas.masPromo.promos[0].compraMinima && `, comprando ${pesos(conAmbas.masPromo.promos[0].compraMinima)} o más`}
        </p>
      )}
      {otroDia && Math.round(otroDia.total) < Math.round(costo(conviene)) && (
        <div className={estilos.texto}>
          <b>Si se mantiene el precio de hoy,</b> {otroDia.texto.startsWith("hoy") ? "hoy" : `el ${otroDia.texto}`} pagarías menos: {pesos(otroDia.total)}{" "}
          en {SUPERMERCADOS[otroDia.cadena]}, {describirCon(otroDia.con)}
          {otroDia.promos[0].compraMinima && `, comprando ${pesos(otroDia.promos[0].compraMinima)} o más`}
        </div>
      )}
      {soloEnWeb.length > 0 && (
        <div className={estilos.texto}>
          No informan el precio de sus sucursales, pero está en su web:{" "}
          {soloEnWeb.map(w => `${SUPERMERCADOS[w.cadena]}, ${pesos(w.costo)}`).join("; ")}
        </div>
      )}
      {producto.precioDudoso && (
        <div className={estilos.texto}><b>Revisá el precio:</b> es muy distinto entre supermercados</div>
      )}
      {agotados.length > 0 && (
        <div className={estilos.texto}>
          No {cantidad > 1 ? `encontramos ${kilos ? enKilos(kilos) : cantidad} disponibles` : "lo encontramos disponible"} en la web de {new Intl.ListFormat("es").format(agotados.map(c => SUPERMERCADOS[c]))}
        </div>
      )}
    </div>
  );
}

// Para el supermercado elegido: agrega al carrito de su web, o abre ahí la búsqueda si no lo permite.
function BarraCarrito({ producto, precio: { cadena }, pieza, cantidad, web, catalogo, buscando }) {
  const enlace = CON_CARRITO[cadena]
    ? !buscando && armarCarrito(cadena, [{ opcion: producto, cantidad }], web).enlace
    : enlaceBusqueda(cadena, producto, catalogo.porEan.get(producto.ean)?.marca);
  const nombre = SUPERMERCADOS[cadena];
  const cuanto = producto.porPeso ? enKilos(cantidad * (pieza || 1)) : cantidad;

  return (
    <div className={`${estilos.flotante} ${estilos.barraCarrito}`} role="status">
      <div className={estilos.texto}>
        {enlace
          ? `${CON_CARRITO[cadena] ? "" : `${nombre} no permite cargar el carrito desde acá: se abre el producto y agregás ${cuanto}. `}Iniciá sesión en su web y revisá tu sucursal.`
          : buscando ? "Buscando el precio web..."
            : `No está disponible en la web de ${nombre}: no se puede agregar desde acá.`}
      </div>
      {enlace && (
        // ✅ siempre la misma pestaña, para no abrir una por producto
        <a href={enlace} target={`super-${cadena}`} referrerPolicy="no-referrer" className={estilos.principal}>
          {CON_CARRITO[cadena] ? `Agregar al carrito de ${nombre} · ${cuanto}` : `Abrir en ${nombre} · ${cuanto}`}
        </a>
      )}
    </div>
  );
}

// Busca un producto cualquiera y muestra dónde está más barato, también con las promociones
// de los bancos marcados en Opciones. No cambia la lista ni la comparación.
export default function BuscarPrecio({ opciones, texto, setTexto }) {
  const [catalogo, setCatalogo] = useState(null);
  const [fallo, setFallo] = useState(false);

  useEffect(() => {
    Promise.all([cargarCatalogo(), cargarNombresWeb()]).then(([oficial, nombres]) => {
      setCatalogo(sumarNombresWeb(oficial, nombres));
    }).catch(error => {
      console.error(error);
      setFallo(true);
    });
  }, []);

  return (
    <div className={estilos.pantalla}>
      <h1 className={pantalla.titulo}>¿Dónde está más barato?</h1>
      {catalogo && <EstadoPrecios catalogo={catalogo} />}
      {catalogo && opciones ? (
        <Buscador catalogo={catalogo} opciones={opciones} texto={texto} setTexto={setTexto} />
      ) : (
        <p className={`${estilos.texto} ${estilos.centrado}`}>
          {fallo ? "No se pudieron cargar los precios. Revisá la conexión y volvé a entrar." : "Cargando precios..."}
        </p>
      )}
    </div>
  );
}

function Buscador({ catalogo: oficial, opciones, texto, setTexto }) {
  const [visibles, setVisibles] = useState(POR_PAGINA);
  const [cantidades, setCantidades] = useState({});
  // ✅ para toda la búsqueda; null: no se eligió, y va de a uno
  const [llevo, setLlevo] = useState(null);
  const unidades = llevo || 1;
  const [elegido, setElegido] = useState(null);
  const [presencial, setPresencial] = useState(false);
  const [consulta, setConsulta] = useState({ web: SIN_WEB, listo: "", fallaron: [] });

  // ✅ cuáles se muestran lo deciden el precio oficial y PLUS: si no, cambiarían al llegar los de la web
  const hoy = new Date().toLocaleDateString("sv");
  const conPlus = usaPlus(opciones);
  const datos = usePlus(usaSucursalPlus(opciones));
  const plus = conPlus ? datos : null;
  const catalogo = useMemo(() => catalogoConOfertas(oficial, datos, hoy), [oficial, datos, hoy]);
  const encontrados = useMemo(
    () => buscarPrecios(texto, { catalogo, web: SIN_WEB, opciones, plus, hoy, unidades }),
    [texto, catalogo, opciones, plus, hoy, unidades]
  );
  const mostrados = useMemo(() => encontrados.slice(0, visibles), [encontrados, visibles]);

  const cp = opciones.codigoPostal;
  const cadenasWeb = CON_WEB.filter(c => opciones.supermercados[c]?.uso !== "no").join();
  const cantidadDe = producto => cantidades[producto.ean] || paraUnidades(unidades, producto);
  // ✅ siempre también la inicial: decide el orden, que no cambia al tocar la de un producto
  const pedido = mostrados.flatMap(({ producto }) => (
    [...new Set([paraUnidades(unidades, producto), cantidadDe(producto)])].map(n => `${producto.ean}:${n}`)
  )).join();
  useEffect(() => {
    if (!pedido || !cadenasWeb) return;
    let vigente = true;

    // ✅ espera a que se termine de escribir
    const espera = setTimeout(async () => {
      const cadenas = cadenasWeb.split(",");
      // ✅ cada uno en un pedido aparte: juntos, se podrían activar ofertas por llevar varios
      const renglones = pedido.split(",").map(p => {
        const [ean, cantidad] = p.split(":");
        return { clave: "busqueda", cantidad: Number(cantidad), conPeso: true, opciones: [{ ean }] };
      });
      const resultados = await Promise.allSettled(cadenas.map(c =>
        Promise.all(armarPedidos(c, renglones, catalogo).map(items => pedirPreciosWeb(c, cp, items)))
      ));
      resultados.filter(r => r.reason).forEach(r => console.error(r.reason));
      if (!vigente) return;
      setConsulta({
        web: leerPreciosWeb(cp),
        listo: pedido,
        fallaron: cadenas.filter((_, i) => resultados[i].status === "rejected")
      });
    }, 700);

    return () => {
      vigente = false;
      clearTimeout(espera);
    };
  }, [pedido, catalogo, cp, cadenasWeb]);

  const porWeb = useMemo(() => {
    const conWeb = new Map(buscarPrecios(texto, { catalogo, web: consulta.web, opciones, plus, hoy, unidades })
      .map(r => [r.producto.ean, r]));
    return calcularCantidades(
      ordenarPorPrecio(mostrados.map(r => conWeb.get(r.producto.ean) || r)),
      cantidades,
      { catalogo, web: consulta.web, opciones, plus, hoy, unidades }
    );
  }, [texto, mostrados, cantidades, catalogo, consulta.web, opciones, plus, hoy, unidades]);

  // ✅ en la sucursal vale el precio de la web, sin las ofertas que son solo de ahí
  const enSucursal = useMemo(() => {
    if (!presencial) return null;
    const datosLocal = { catalogo, web: consulta.web, opciones, plus, hoy, unidades, local: true };
    const locales = new Map(buscarPrecios(texto, datosLocal).map(r => [r.producto.ean, r]));
    return calcularCantidades(
      ordenarPorPrecio(mostrados.map(r => locales.get(r.producto.ean) || r))
        .map(r => ({ ...r, pieza: porWeb.find(w => w.producto.ean === r.producto.ean)?.pieza })),
      cantidades,
      datosLocal
    );
  }, [presencial, texto, mostrados, porWeb, cantidades, catalogo, consulta.web, opciones, plus, hoy, unidades]);
  const resultados = enSucursal || porWeb;

  const [dias] = useState(proximosDias);
  const [fecha, setFecha] = useState(dias[0].fecha);
  const usaPromos = puedeUsarPromos(opciones);
  const conPromos = CON_PROMOS.filter(c => usaPromos && opciones.supermercados[c]?.uso !== "no");
  const promos = usePromos(conPromos.join());
  const locales = localesCoope(opciones.ciudad);
  const promosDe = (cadena, dia, local = presencial) => (
    Array.isArray(promos[cadena])
      ? promosEn(promosPara(promos[cadena], { fecha: dia, opciones, locales }), local)
      : []
  );
  // Lo que cuesta en cada web, también con las promociones que valen ahí.
  const costosWeb = ean => {
    const { producto, precios } = porWeb.find(r => r.producto.ean === ean);
    return precios.filter(p => p.web).map(p => ({
      cadena: p.cadena,
      armado: opciones.supermercados[p.cadena].armado,
      costo: estimarPrecio(promosDe(p.cadena, fecha, false), p, producto)?.total ?? p.total
    }));
  };
  const sinPromos = CON_PROMOS.filter(c => promos[c] === "fallo");

  const minimos = describirMinimos(opciones.supermercados);
  const listo = !cadenasWeb || consulta.listo === pedido;
  const marcado = elegido && resultados.find(r => r.producto.ean === elegido.ean);
  const mejor = listo && elegirMejor(resultados, (p, producto) => (
    estimarPrecio(promosDe(p.cadena, fecha), p, producto)?.total ?? p.total
  ));
  const masBarato = mejor && catalogo.porEan.get(mejor.ean);
  const cambiarUnidades = n => {
    setLlevo(n);
    setCantidades({});
    setElegido(null);
  };
  const precioMarcado = marcado?.precios.find(p => p.cadena === elegido.cadena);

  return (
    <div>
      <SearchBar value={texto} onChange={t => { setTexto(t); setVisibles(POR_PAGINA); setElegido(null); }} />

      {!sePuedeBuscar(texto) ? (
        <p className={`${estilos.texto} ${estilos.separado}`}>Escribí el producto y, si querés, la marca. Por ejemplo: papas noisette mc cain.</p>
      ) : !encontrados.length ? (
        <p className={`${estilos.texto} ${estilos.separado}`}>No encontramos ese producto en los precios oficiales. Probá con menos palabras.</p>
      ) : (
        <>
          <p className={`${estilos.texto} ${estilos.separado}`}>
            {encontrados.length === 1 ? "1 producto" : `${encontrados.length} productos`}, del más barato al más
            caro por kilo, litro o metro. Precios oficiales del {fechaCorta(catalogo.fecha)}.
            {!listo && " Buscando precios web..."}
          </p>
          <label className={`${estilos.casilla} ${estilos.renglon}`}>
            <input
              type="checkbox"
              checked={presencial}
              onChange={e => { setPresencial(e.target.checked); setElegido(null); setCantidades({}); }}
            />
            Compra presencial
          </label>
          <label className={`${estilos.casilla} ${estilos.renglon}`}>
            <input type="checkbox" checked={llevo !== null} onChange={e => cambiarUnidades(e.target.checked ? 1 : null)} />
            Elegir cuántas unidades llevo
          </label>
          {llevo !== null && (
            <>
              <div className={estilos.renglon}>
                <span className={estilos.crece}>Unidades</span>
                <Contador cantidad={llevo} minimo={1} maximo={MAXIMO} nombre="unidades" cambiar={cambiarUnidades} />
              </div>
              <p className={estilos.texto}>
                En bebidas, un pack cuenta por lo que trae: 6 unidades son 1 pack de 6. {!presencial && " Después podés cambiar la cantidad en el producto que elijas."}
              </p>
            </>
          )}
          {presencial && (
            <p className={estilos.texto}>
              Son los precios y ofertas de la web de cada supermercado, sin las que son solo online, y las promos que
              valen en el local. En la góndola puede haber otras ofertas: confirmá el precio ahí.
            </p>
          )}
          {listo && consulta.fallaron.length > 0 && (
            <p className={`${estilos.texto} ${estilos.separado}`}>
              No se pudo consultar la web de{" "}
              {new Intl.ListFormat("es").format(consulta.fallaron.map(c => SUPERMERCADOS[c]))}: se usa el precio oficial.
            </p>
          )}
          {minimos && !presencial && <p className={estilos.texto}>Compra mínima en la web: {minimos}.</p>}
          {conPlus && <EstadoPlus plus={plus} hoy={hoy} />}
          {usaPromos ? (
            <>
              <label className={estilos.renglon}>
                Compro
                <select
                  value={fecha}
                  onChange={e => setFecha(e.target.value)}
                  className={estilos.campo}
                  style={{ flex: 1 }}
                >
                  {dias.map(d => <option key={d.fecha} value={d.fecha}>{d.texto}</option>)}
                </select>
              </label>
              <p className={estilos.texto}>
                Los precios con promo son estimados: pueden excluir productos, y el tope vale para toda la compra.
                La Anónima no permite consultar sus promos.
                {conPromos.some(c => !promos[c]) && " Buscando promos..."}
                {sinPromos.length > 0 && ` No se pudieron consultar las de ${new Intl.ListFormat("es").format(sinPromos.map(c => SUPERMERCADOS[c]))}.`}
              </p>
            </>
          ) : (
            <p className={`${estilos.texto} ${estilos.separado}`}>
              Marcá tus bancos y tarjetas en Más &gt; Opciones para ver el precio con sus promos.
            </p>
          )}
          {mejor && mejor.ean !== resultados[0].producto.ean && (
            <p className={`${estilos.oferta} ${estilos.separado}`}>
              ★ El más barato con tus promos: {describirOpcion({ ...masBarato, nombre: masBarato.nombreWeb || masBarato.nombre })}, en {SUPERMERCADOS[mejor.cadena]}
            </p>
          )}
          {resultados.map(r => (
            <Resultado
              key={r.producto.ean}
              resultado={r}
              cantidad={cantidadDe(r.producto)}
              mejor={mejor?.ean === r.producto.ean ? mejor : null}
              sinPlus={faltaPlus(r.producto, plus, hoy)}
              cambiarCantidad={n => setCantidades(c => ({ ...c, [r.producto.ean]: n }))}
              buscando={!listo}
              elegido={elegido?.ean === r.producto.ean ? elegido.cadena : null}
              elegir={presencial ? null : cadena => setElegido(cadena && { ean: r.producto.ean, cadena })}
              enWeb={presencial && listo ? costosWeb(r.producto.ean) : null}
              dias={dias}
              fecha={fecha}
              promosDe={promosDe}
              ahorroMinimo={opciones.ahorroMinimo}
            />
          ))}
          {encontrados.length > visibles && (
            <button
              onClick={() => setVisibles(v => v + POR_PAGINA)}
              className={`${estilos.boton} ${estilos.ancho}`}
            >
              Ver más ({encontrados.length - visibles})
            </button>
          )}
          {precioMarcado && (
            <>
              {/* ✅ lugar para que la barra no tape el último producto */}
              <div style={{ height: 130 }} />
              <BarraCarrito
                producto={marcado.producto}
                precio={precioMarcado}
                pieza={marcado.pieza}
                cantidad={cantidadDe(marcado.producto)}
                web={consulta.web}
                catalogo={catalogo}
                buscando={!listo}
              />
            </>
          )}
        </>
      )}
    </div>
  );
}
