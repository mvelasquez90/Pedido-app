import { useEffect, useMemo, useState } from "react";
import usePlus from "../hooks/usePlus";
import usePreciosWeb from "../hooks/usePreciosWeb";
import { usePromosPorLugar } from "../hooks/usePromos";
import { cargarCatalogo, cargarNombresWeb } from "../services/hogar";
import { describirCuenta, estimarPorCantidad, estimarPrecio, LUGARES, quedaExcluido, sinSumarse } from "../utils/bancos";
import { buscarPrecios, calcularCantidades, compararLugares, elegirMejor, ofertaPorCantidad, ordenarPara, sePuedeBuscar, sumarNombresWeb } from "../utils/buscador";
import { proximosDias } from "../utils/fecha";
import { describirGastos, describirSucursal, fechaCorta, pesos, POR_MEDIDA, porMedida } from "../utils/formato";
import { describirOpcion } from "../utils/marcas";
import { EN_LOCAL, gastosWeb, MINIMO_WEB, SUPERMERCADOS } from "../utils/opciones";
import { paraUnidades } from "../utils/packs";
import { catalogoConOfertas, faltaPlus, usaPlus, usaSucursalPlus } from "../utils/plus";
import { armarCarrito, CON_CARRITO, enlaceBusqueda } from "../utils/web";
import Carrito from "./Carrito";
import Contador from "./Contador";
import estilos from "./Detalle.module.css";
import EstadoPlus from "./EstadoPlus";
import EstadoPrecios from "./EstadoPrecios";
import Icono from "./Icono";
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

const describirTope = ({ tope, mensual }) => `${pesos(tope)}${mensual ? " por mes" : ""}`;

function describirCondiciones({ sinTope, tope, mensual, compraMinima, lugar }) {
  return [
    sinTope ? "Sin tope" : tope ? `Tope de ${describirTope({ tope, mensual })}` : "No informa el tope",
    compraMinima && `compra mínima de ${pesos(compraMinima)}`,
    lugar === "local" && LUGARES.local.toLowerCase()
  ].filter(Boolean).join(" · ");
}

// Cómo se llega al precio con la promo: "$ 22.400 − 15% con Mercado Pago". `base`: el precio sin ella.
// Si sirven varios bancos o billeteras, van todos, cada uno con su precio.
function ConPromo({ base, estimado: { con, total, minimo, promos, sinBanco, porCuenta, otras = [] }, conPrecio = otras.length > 0 }) {
  const [menor, mayor] = [promos[0].porcentaje, promos.at(-1).porcentaje];
  const alTope = promos[0].llegaAlTope && promos[0].tope;
  return (
    <>
      <div className={estilos.oferta}>
        {pesos(base)} − {alTope ? pesos(alTope) : `${menor}%`} {describirCon(con)}{alTope && " (llega al tope)"}{conPrecio && `: ${pesos(total)}`}
        {!porCuenta && Math.round(total) !== Math.round(minimo) && `. Según tu tarjeta o plan, hasta ${mayor}%: ${pesos(minimo)}`}
        {sinBanco && ", sin la oferta de Carrefour Banco"}
      </div>
      {porCuenta && (
        <div className={estilos.texto}>
          <b>Depende de tu cuenta:</b>
          {promos.map(p => (
            <div key={p.id}>{p.cuenta ? describirCuenta(p.cuenta) : "Otras"}: {p.porcentaje}%, {pesos(p.total)}{p.tope && `, tope de ${describirTope(p)}`}</div>
          ))}
          Confirmá cuál aplica para la tuya y elegila en Más &gt; Opciones.
        </div>
      )}
      <details className={`${estilos.plegable} ${estilos.texto}`}>
        <summary>{promos.length === 1 ? describirCondiciones(promos[0]) : "Ver condiciones"}</summary>
        {promos.map(p => (
          <p key={p.id} className={`${estilos.texto} ${estilos.separado}`}>
            <b>{p.porcentaje}%{p.cuenta && `, ${describirCuenta(p.cuenta)}`} · {describirCondiciones(p)}.</b> {p.titulo}. {p.detalle}
            {p.excluye && <><br /><b>No incluye:</b> {p.excluye}</>}
          </p>
        ))}
      </details>
      {otras.map(o => <ConPromo key={o.con} base={base} estimado={{ ...o, sinBanco }} conPrecio />)}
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

// Lo que cobra ese supermercado por pedido, si cobra.
const masGastos = (gastos, donde = "") => (describirGastos(gastos) ? ` (más ${describirGastos(gastos)} por pedido${donde})` : "");

// Dónde sale menos, comprando en la sucursal o por la web.
function Cartel({ lugares: { local, web, gana } }) {
  const describir = l => `${pesos(l.costo)} en ${(l === local ? EN_LOCAL : SUPERMERCADOS)[l.cadena]}${masGastos(l)}`;
  return (
    <div className={estilos.cartel} role="status">
      {gana === "local" && <><b>Más barato presencial:</b> {describir(local)}. Por la web, {describir(web)}.</>}
      {gana === "web" && <><b>Más barato por la web:</b> {describir(web)}. Presencial, {describir(local)}.</>}
      {!gana && <><b>Sale lo mismo presencial que por la web:</b> {describir(local)}{local.cadena === web.cadena ? masGastos(web, " por la web") : ` y ${describir(web)}`}.</>}
    </div>
  );
}

// `etiqueta`: "el más barato", si lo es. `conviene`: cuándo, si es el recomendado para el día elegido.
// `enWeb`: al comprar en la sucursal, lo que cuesta en la web de ese supermercado.
// `aca`: es donde se está comprando. `menos`: { cadena, ahorro }, si en otro sale menos.
// `unico`: ningún otro supermercado lo tiene. `sinPlus`: puede tener un PLUS que no conocemos.
function Precio({ precio: p, cantidad, kilos, etiqueta, conviene, unico, sinPlus, elegido, elegir, enWeb, presencial, buscando, aca, menos }) {
  const tiendas = presencial ? EN_LOCAL : SUPERMERCADOS;
  const costo = p.conPromo?.total ?? p.total;
  const minima = p.conPromo?.promos[0].compraMinima;
  const conBanco = p.deBanco && !p.conPromo?.sinBanco;
  return (
    <div className={conviene ? `${estilos.linea} ${estilos.conviene}` : estilos.linea}>
      {conviene && (
        <div className={estilos.oferta}>
          ✓ {unico ? `Solo lo encontramos en ${tiendas[p.cadena]}` : presencial ? `Si comprás en el local, ${conviene} conviene ${tiendas[p.cadena]}` : `Te conviene ${conviene}`}{!unico && `, llevando ${kilos ? enKilos(kilos) : cantidad}`}
          {minima && `, si tu compra llega a ${pesos(minima)}`}
        </div>
      )}
      <label className={estilos.elegir} style={{ fontWeight: conviene ? 700 : undefined }}>
        {/* ✅ en la web, tocar el que ya está elegido lo saca; en el local siempre hay uno */}
        {presencial
          ? <input type="radio" checked={elegido} onChange={() => elegir(p.cadena)} />
          : <input type="checkbox" checked={elegido} onChange={() => elegir(elegido ? null : p.cadena)} />}
        <span className={estilos.crece}>{tiendas[p.cadena]}{etiqueta && ` · ${etiqueta}`}</span>
        <span>{pesos(costo)}</span>
      </label>
      {aca && <div className={estilos.texto}>Donde estás comprando{menos && <>. <b>En {tiendas[menos.cadena]} sale {pesos(menos.ahorro)} menos</b></>}</div>}
      {p.conPromo && <ConPromo estimado={p.conPromo} base={p.conPromo.sinBanco ? p.sinBanco : p.total} />}
      {p.noSuman?.length > 0 && (
        <div className={estilos.texto}>Como el producto está en oferta, no aplica el descuento de {new Intl.ListFormat("es").format(p.noSuman)}</div>
      )}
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
      {presencial && SIN_OFERTAS_LOCAL.includes(p.cadena) && !p.segunWeb && !buscando && (
        <div className={estilos.texto}>Precio sin ofertas: no está en su web y no informa las de sus sucursales</div>
      )}
      {p.segunWeb && p.cadena === "masonline" && (p.promo || p.conMas) && (
        <div className={estilos.texto}>No aclara si la oferta es solo para la web: confirmala en el local</div>
      )}
      {enWeb && Math.abs(enWeb.costo - costo) > costo * 0.005 && (
        <div className={enWeb.costo < costo ? estilos.oferta : estilos.texto}>
          {enWeb.costo < costo ? "Más barato por su web" : "Por su web sale más"}: {pesos(enWeb.costo)}{masGastos(enWeb)}
        </div>
      )}
      {p.varia && <div className={estilos.texto}>Cambia según la sucursal. Este es el de {describirSucursal(p.sucursal)}</div>}
    </div>
  );
}

// `promosDe(cadena, fecha)`: las que se pueden usar ese día.
function Resultado({
  resultado: { producto, precios: normales, agotados, pieza }, cantidad, cambiarCantidad, buscando,
  elegido, elegir, dias, fecha, promosDe, ahorroMinimo, enWeb, mejor, sinPlus, presencial, lugar, enCarrito, agregar, enCarritoWeb, agregarWeb
}) {
  const tiendas = presencial ? EN_LOCAL : SUPERMERCADOS;
  const [tocado, setTocado] = useState(null);
  const llevando = ofertaPorCantidad(normales, ahorroMinimo, cantidad);
  const estimar = (p, dia) => estimarPrecio(promosDe(p.cadena, dia), p, producto);
  // ✅ se decide con el descuento más bajo: el mayor puede ser de otra tarjeta o plan
  const costo = p => p.conPromo?.total ?? p.total;
  const precios = normales.map(p => ({
    ...p,
    conPromo: estimar(p, fecha),
    noSuman: sinSumarse(promosDe(p.cadena, fecha), p, producto),
    masPromo: p.conMas && estimarPorCantidad(promosDe(p.cadena, fecha), p.conMas, producto),
    despues: promosDe(p.cadena, fecha).find(x => x.despues && x.porcentaje && !quedaExcluido(x, producto)),
    sinPorcentaje: promosDe(p.cadena, fecha).find(x => x.imagen && !/cuotas/i.test(x.titulo))
  })).sort((a, b) => costo(a) - costo(b));

  const [conviene] = precios;
  const propio = lugar && precios.find(p => p.cadena === lugar);
  const enOrden = propio ? [propio, ...precios.filter(p => p !== propio)] : precios;
  const menor = propio || normales[0];
  // ✅ en el local siempre hay uno marcado: el del carrito, el que se tocó, donde se está comprando o el más barato
  const donde = presencial && [enCarrito?.cadena, tocado, lugar].find(c => precios.some(p => p.cadena === c)) || conviene?.cadena;
  const convienePromo = Boolean((propio || conviene)?.conPromo);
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
  // ✅ el contador, solo en el producto elegido: en todos, llena la pantalla
  const eligio = enCarrito || tocado;
  const contador = (
    <div className={estilos.renglon}>
      <span className={estilos.crece}>{enCarrito && "En tu carrito: "}{producto.pack ? `packs de ${producto.pack}` : enCarrito ? "cuánto llevo" : "Cuánto llevo"}</span>
      <Contador cantidad={cantidad} minimo={enCarrito ? 0 : 1} maximo={MAXIMO} nombre={nombre} texto={kilos ? enKilos(kilos) : cantidad} cambiar={cambiarCantidad} />
    </div>
  );
  return (
    <div className={estilos.tarjeta}>
      {mejor && (
        <div className={estilos.cartel} style={{ margin: "0 0 10px" }}>
          <b>★ El más barato {lugar ? `en ${tiendas[lugar]}` : "de esta búsqueda"}</b>, por {POR_MEDIDA[mejor.unidad]}
        </div>
      )}
      <h3>{nombre}</h3>
      <div className={estilos.texto} style={{ marginBottom: 8 }}>
        {producto.porPeso
          ? (pieza ? `Se vende por peso: en la web, de a ${enKilos(pieza)}` : "Se vende por peso")
          : menor?.precioPorMedida && `${propio ? `En ${tiendas[lugar]},` : "Desde"} ${porMedida(menor.precioPorMedida)}${convienePromo ? ", sin promo" : ""}`}
      </div>
      {!presencial && elegido ? contador : !eligio && (producto.pack || cantidad > 1) && (
        <div className={estilos.texto} style={{ marginBottom: 8 }}>
          Llevando {producto.pack
            ? `${cantidad} ${cantidad > 1 ? "packs" : "pack"} de ${producto.pack}`
            : kilos ? enKilos(kilos) : `${cantidad} unidades`}
        </div>
      )}
      {buscando && cantidad > 1 && <div className={estilos.texto}>Buscando el precio web por {kilos ? enKilos(kilos) : cantidad}...</div>}
      {lugares && <Cartel lugares={lugares} />}
      {/* ✅ no saca nada del carrito presencial: se pueden usar los dos */}
      {lugares?.gana === "web" && agregarWeb && (enCarritoWeb ? (
        <div className={estilos.oferta} style={{ padding: "8px 0" }}>✓ En tu carrito web, en {SUPERMERCADOS[enCarritoWeb.cadena]}: {enCarritoWeb.cantidad}</div>
      ) : (
        <button className={`${estilos.boton} ${estilos.ancho}`} onClick={() => agregarWeb(lugares.web.cadena)}>
          Sumarlo a mi carrito web de {SUPERMERCADOS[lugares.web.cadena]}
        </button>
      ))}
      {lugar && !propio && precios.length > 0 && <div className={estilos.texto}>No encontramos el precio en {tiendas[lugar]}</div>}
      {enOrden.map(p => (
        <Precio
          key={p.cadena}
          precio={p}
          cantidad={cantidad}
          kilos={kilos}
          presencial={presencial}
          buscando={buscando}
          aca={p === propio}
          menos={Math.round(costo(p)) > Math.round(costo(conviene)) && { cadena: conviene.cadena, ahorro: costo(p) - costo(conviene) }}
          elegido={(presencial ? donde : elegido) === p.cadena}
          elegir={presencial ? cadena => {
            setTocado(cadena);
            if (enCarrito) agregar(cadena);
          } : elegir}
          enWeb={enWeb?.find(w => w.cadena === p.cadena)}
          etiqueta={precios.length > 1 && Math.round(costo(p)) === Math.round(costo(conviene)) && "el más barato"}
          conviene={Math.round(costo(p)) === Math.round(costo(conviene)) && cuando}
          unico={precios.length === 1}
          sinPlus={p.cadena === "anonima" && sinPlus}
        />
      ))}
      {llevando && llevando.precio < costo(conviene) / cantidad && (
        <p className={`${estilos.linea} ${estilos.oferta}`} style={{ margin: 0 }}>
          Si llevás {llevando.cantidad}, conviene {tiendas[llevando.cadena]}{llevando.programa && ` con ${llevando.programa}`}:{" "}
          {pesos(llevando.precio)} cada uno, {pesos(llevando.precio * llevando.cantidad)} en total
        </p>
      )}
      {ambasConviene && precios.length > 1 && (
        <p className={`${estilos.linea} ${estilos.oferta}`} style={{ margin: 0 }}>
          Si llevás {conAmbas.masPromo.cantidad} con tu promo, conviene {tiendas[conAmbas.cadena]}:{" "}
          {pesos(conAmbas.masPromo.precio)} cada uno, {pesos(conAmbas.masPromo.precio * conAmbas.masPromo.cantidad)} en total
          {conAmbas.masPromo.promos[0].compraMinima && `, comprando ${pesos(conAmbas.masPromo.promos[0].compraMinima)} o más`}
        </p>
      )}
      {otroDia && Math.round(otroDia.total) < Math.round(costo(conviene)) && (
        <div className={estilos.texto}>
          <b>Si se mantiene el precio de hoy,</b> {otroDia.texto.startsWith("hoy") ? "hoy" : `el ${otroDia.texto}`} pagarías menos: {pesos(otroDia.total)}{" "}
          en {tiendas[otroDia.cadena]}, {describirCon(otroDia.con)}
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
      {/* ✅ al lado del botón: primero dónde, después cuánto */}
      {presencial && eligio && contador}
      {presencial && precios.length > 0 && (enCarrito ? (
        <div className={estilos.oferta} style={{ paddingTop: 10 }}>✓ En tu carrito, en {tiendas[donde]}. Para cambiarlo, tocá otro supermercado.</div>
      ) : (
        <button className={`${estilos.principal} ${estilos.separado}`} onClick={() => agregar(donde)}>
          Agregar en {tiendas[donde]} · {pesos(costo(precios.find(p => p.cadena === donde)))}
        </button>
      ))}
      {agotados.length > 0 && (
        <div className={estilos.texto}>
          No {cantidad > 1 ? `encontramos ${kilos ? enKilos(kilos) : cantidad} disponibles` : "lo encontramos disponible"} en la web de {new Intl.ListFormat("es").format(agotados.map(c => tiendas[c]))}
        </div>
      )}
    </div>
  );
}

// Para el supermercado elegido: agrega al carrito de su web, o abre ahí la búsqueda si no lo permite.
function BarraCarrito({ producto, precio: { cadena }, pieza, cantidad, web, catalogo, buscando, enCarritoWeb, sumar }) {
  const enlace = CON_CARRITO[cadena]
    ? !buscando && armarCarrito(cadena, [{ opcion: producto, cantidad }], web).enlace
    : enlaceBusqueda(cadena, producto, catalogo.porEan.get(producto.ean)?.marca);
  const nombre = SUPERMERCADOS[cadena];
  const cuanto = producto.porPeso ? enKilos(cantidad * (pieza || 1)) : cantidad;

  return (
    <div className={`${estilos.flotante} ${estilos.barraCarrito}`} role="status">
      <button className={estilos.principal} onClick={sumar}>
        {enCarritoWeb ? "✓ En mi carrito web · Actualizar" : "Guardar en mi carrito web y seguir buscando"}
      </button>
      <div className={estilos.texto}>
        {enlace
          ? `${CON_CARRITO[cadena] ? "" : `${nombre} no permite cargar el carrito desde acá: se abre el producto y agregás ${cuanto}. `}Iniciá sesión en su web y revisá tu sucursal.`
          : buscando ? "Buscando el precio web..."
            : `No está disponible en la web de ${nombre}: no se puede agregar desde acá.`}
      </div>
      {enlace && (
        // ✅ siempre la misma pestaña, para no abrir una por producto
        <a href={enlace} target={`super-${cadena}`} referrerPolicy="no-referrer" className={`${estilos.boton} ${estilos.ancho}`}>
          {CON_CARRITO[cadena] ? `Agregar al carrito de ${nombre} · ${cuanto}` : `Abrir en ${nombre} · ${cuanto}`}
        </a>
      )}
    </div>
  );
}

// Busca un producto cualquiera y muestra dónde está más barato, también con las promociones
// de los bancos marcados en Opciones. No cambia la lista ni la comparación.
// `compra`: "web", "presencial" o null si todavía no eligió. `facil`: solo presencial, sin preguntar.
export default function BuscarPrecio({ opciones, texto, setTexto, facil, compra: elegida, setCompra, carritos, enCarrito, verCarrito, productos, hogar, guardarCarritos, pasarAWeb }) {
  const compra = facil ? "presencial" : elegida;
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
      {enCarrito && (
        <button className={pantalla.volver} onClick={() => verCarrito(false)}><Icono nombre="volver" /> Seguir buscando</button>
      )}
      <h1 className={pantalla.titulo}>{enCarrito ? "Tu carrito" : "¿Dónde está más barato?"}</h1>
      {catalogo && <EstadoPrecios catalogo={catalogo} />}
      {!enCarrito && !facil && <ElegirCompra compra={compra} elegir={setCompra} />}
      {catalogo && opciones ? (enCarrito ? (
        <Carrito
          catalogo={catalogo}
          opciones={opciones}
          carritos={carritos}
          facil={facil}
          productos={productos}
          hogar={hogar}
          guardar={guardarCarritos}
          pasarAWeb={pasarAWeb}
        />
      ) : compra && (
        <Buscador
          key={compra}
          catalogo={catalogo}
          opciones={opciones}
          texto={texto}
          setTexto={setTexto}
          presencial={compra === "presencial"}
          facil={facil}
          carritos={carritos}
          verCarrito={() => verCarrito(true)}
        />
      )
      ) : (
        <p className={`${estilos.texto} ${estilos.centrado}`}>
          {fallo ? "No se pudieron cargar los precios. Revisá la conexión y volvé a entrar." : "Cargando precios..."}
        </p>
      )}
    </div>
  );
}

const COMPRAS = [
  { id: "web", icono: "web", nombre: "Compra web" },
  { id: "presencial", icono: "local", nombre: "Compra presencial" }
];

// Una vez elegida se muestra solo esa, para no cambiarla sin querer.
function ElegirCompra({ compra, elegir }) {
  const [cambiando, setCambiando] = useState(false);
  const elegida = COMPRAS.find(c => c.id === compra);

  if (elegida && !cambiando) {
    return (
      <section aria-label="Cómo comprás" className={estilos.compraElegida}>
        <Icono nombre={elegida.icono} />
        <b className={estilos.crece}>{elegida.nombre}</b>
        <button className={estilos.enlace} aria-label="Cambiar cómo comprás" onClick={() => setCambiando(true)}>Cambiar</button>
      </section>
    );
  }

  return (
    <section aria-label="Cómo preferís comprar" style={{ marginBottom: 14 }}>
      <h2 className={estilos.subtitulo} style={{ marginBottom: 8 }}>¿Cómo preferís comprar?</h2>
      <div className={estilos.opcionesCompra}>
        {COMPRAS.map(c => (
          <button key={c.id} aria-pressed={compra === c.id} onClick={() => { elegir(c.id); setCambiando(false); }}>
            <Icono nombre={c.icono} />{c.nombre}
          </button>
        ))}
      </div>
      {!compra && <p className={`${estilos.texto} ${estilos.separado}`}>Los precios y las promos cambian según dónde comprás. Lo podés cambiar cuando quieras, sin perder lo que haya en tus carritos.</p>}
    </section>
  );
}

function Buscador({ catalogo: oficial, opciones, texto, setTexto, presencial, facil, carritos, verCarrito }) {
  const tiendas = presencial ? EN_LOCAL : SUPERMERCADOS;
  const [visibles, setVisibles] = useState(POR_PAGINA);
  const [propias, setPropias] = useState({});
  // ✅ lo que ya está en el carrito presencial se calcula con esa cantidad
  const cantidades = useMemo(() => (presencial
    ? { ...propias, ...Object.fromEntries(Object.entries(carritos.presencial).map(([ean, c]) => [ean, c.cantidad])) }
    : propias), [presencial, propias, carritos.presencial]);
  // ✅ para toda la búsqueda; al empezar otra vuelve a 1
  const [unidades, setUnidades] = useState(1);
  const [elegido, setElegido] = useState(null);

  // ✅ cuáles se muestran lo deciden el precio oficial y PLUS: si no, cambiarían al llegar los de la web
  const hoy = new Date().toLocaleDateString("sv");
  const conPlus = usaPlus(opciones);
  const datos = usePlus(usaSucursalPlus(opciones));
  const plus = conPlus ? datos : null;
  const catalogo = useMemo(() => catalogoConOfertas(oficial, datos, hoy), [oficial, datos, hoy]);
  // ✅ donde se está comprando, si se sigue usando
  const lugar = (presencial && opciones.supermercados[carritos.lugar]?.uso !== "no" && carritos.lugar) || null;
  const encontrados = useMemo(
    () => ordenarPara(buscarPrecios(texto, { catalogo, web: SIN_WEB, opciones, plus, hoy, unidades }), lugar),
    [texto, catalogo, opciones, plus, hoy, unidades, lugar]
  );
  const mostrados = useMemo(() => encontrados.slice(0, visibles), [encontrados, visibles]);

  const cantidadDe = producto => cantidades[producto.ean] || paraUnidades(unidades, producto);
  // ✅ siempre también la inicial: decide el orden, que no cambia al tocar la de un producto
  const pedido = mostrados.flatMap(({ producto }) => (
    [...new Set([paraUnidades(unidades, producto), cantidadDe(producto)])].map(n => `${producto.ean}:${n}`)
  )).join();
  const consulta = usePreciosWeb(pedido, opciones, catalogo);
  const { listo } = consulta;

  const porWeb = useMemo(() => {
    const conWeb = new Map(buscarPrecios(texto, { catalogo, web: consulta.web, opciones, plus, hoy, unidades })
      .map(r => [r.producto.ean, r]));
    return calcularCantidades(
      ordenarPara(mostrados.map(r => conWeb.get(r.producto.ean) || r), lugar),
      cantidades,
      { catalogo, web: consulta.web, opciones, plus, hoy, unidades }
    );
  }, [texto, mostrados, cantidades, catalogo, consulta.web, opciones, plus, hoy, unidades, lugar]);

  // ✅ en la sucursal vale el precio de la web, sin las ofertas que son solo de ahí
  const enSucursal = useMemo(() => {
    if (!presencial) return null;
    const datosLocal = { catalogo, web: consulta.web, opciones, plus, hoy, unidades, local: true };
    const locales = new Map(buscarPrecios(texto, datosLocal).map(r => [r.producto.ean, r]));
    return calcularCantidades(
      ordenarPara(mostrados.map(r => locales.get(r.producto.ean) || r), lugar)
        .map(r => ({ ...r, pieza: porWeb.find(w => w.producto.ean === r.producto.ean)?.pieza })),
      cantidades,
      datosLocal
    );
  }, [presencial, texto, mostrados, porWeb, cantidades, catalogo, consulta.web, opciones, plus, hoy, unidades, lugar]);
  const resultados = enSucursal || porWeb;

  const [dias] = useState(proximosDias);
  const [fecha, setFecha] = useState(dias[0].fecha);
  const { usaPromos, buscando, sinPromos, promosDe: promosDelLugar } = usePromosPorLugar(opciones);
  const promosDe = (cadena, dia, local = presencial) => promosDelLugar(cadena, dia, local);
  // Lo que cuesta en cada web, también con las promociones que valen ahí.
  const costosWeb = ean => {
    const { producto, precios } = porWeb.find(r => r.producto.ean === ean);
    return precios.filter(p => p.web).map(p => ({
      cadena: p.cadena,
      ...gastosWeb(opciones, p.cadena),
      costo: estimarPrecio(promosDe(p.cadena, fecha, false), p, producto)?.total ?? p.total
    }));
  };

  const minimos = describirMinimos(opciones.supermercados);
  const marcado = elegido && resultados.find(r => r.producto.ean === elegido.ean);
  const delLugar = lugar
    ? resultados.map(r => ({ ...r, precios: r.precios.filter(p => p.cadena === lugar) })).filter(r => r.precios.length)
    : resultados;
  const mejor = listo && elegirMejor(delLugar, (p, producto) => (
    estimarPrecio(promosDe(p.cadena, fecha), p, producto)?.total ?? p.total
  ));
  const masBarato = mejor && catalogo.porEan.get(mejor.ean);
  const cambiarUnidades = n => {
    setUnidades(n);
    setPropias({});
    setElegido(null);
  };
  const enCarritos = Object.keys(carritos.presencial).length + (facil ? 0 : Object.keys(carritos.web).length);
  const precioMarcado = marcado?.precios.find(p => p.cadena === elegido.cadena);

  return (
    <div>
      {presencial && (
        <label className={estilos.renglon} style={{ paddingTop: 0 }}>
          Compro en
          <select value={lugar || ""} onChange={e => { carritos.reemplazar("lugar", e.target.value); setVisibles(POR_PAGINA); }} className={estilos.campo} style={{ flex: 1 }}>
            <option value="">Donde esté más barato</option>
            {Object.entries(tiendas).filter(([c]) => opciones.supermercados[c]?.uso !== "no").map(([c, nombre]) => <option key={c} value={c}>{nombre}, y después el resto</option>)}
          </select>
        </label>
      )}
      <SearchBar value={texto} onChange={t => { setTexto(t); setVisibles(POR_PAGINA); setElegido(null); if (!sePuedeBuscar(t)) setUnidades(1); }} />

      {!sePuedeBuscar(texto) ? (
        <p className={`${estilos.texto} ${estilos.separado}`}>Escribí el producto y, si querés, la marca. Por ejemplo: papas noisette mc cain.</p>
      ) : !encontrados.length ? (
        <p className={`${estilos.texto} ${estilos.separado}`}>No encontramos ese producto en los precios oficiales. Probá con menos palabras.</p>
      ) : (
        <>
          <p className={`${estilos.texto} ${estilos.separado}`}>
            {encontrados.length === 1 ? "1 producto" : `${encontrados.length} productos`}, del más barato al más
            caro por kilo, litro o metro{lugar && `: primero los de ${tiendas[lugar]}`}. Precios oficiales del {fechaCorta(catalogo.fecha)}.
            {!listo && " Buscando precios web..."}
          </p>
          <div className={estilos.renglon}>
            <span className={estilos.crece}>¿Cuántas unidades llevás?</span>
            <Contador cantidad={unidades} minimo={1} maximo={MAXIMO} nombre="unidades" cambiar={cambiarUnidades} />
          </div>
          {unidades > 1 && resultados.some(r => r.producto.pack) && (
            <p className={estilos.texto}>En bebidas, un pack cuenta por lo que trae: 6 unidades son 1 pack de 6.</p>
          )}
          {facil && <p className={estilos.texto}>Son precios estimados del local. En la góndola puede haber otras ofertas: confirmalos ahí.</p>}
          {presencial && !facil && (
            <p className={estilos.texto}>
              Son los precios y ofertas de la web de cada supermercado, sin las que son solo online, y las promos que
              valen en el local. En la góndola puede haber otras ofertas: confirmá el precio ahí.
            </p>
          )}
          {listo && consulta.fallaron.length > 0 && (
            <p className={`${estilos.texto} ${estilos.separado}`}>
              No se pudo consultar la web de{" "}
              {new Intl.ListFormat("es").format(consulta.fallaron.map(c => tiendas[c]))}: se usa el precio oficial.
            </p>
          )}
          {minimos && !presencial && <p className={estilos.texto}>Compra mínima en la web: {minimos}.</p>}
          {conPlus && <EstadoPlus plus={plus} hoy={hoy} />}
          {usaPromos ? (
            <>
              <label className={estilos.renglon}>
                Día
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
                {buscando && " Buscando promos..."}
                {sinPromos.length > 0 && ` No se pudieron consultar las de ${new Intl.ListFormat("es").format(sinPromos.map(c => tiendas[c]))}.`}
              </p>
            </>
          ) : (
            <p className={`${estilos.texto} ${estilos.separado}`}>
              Marcá tus bancos y tarjetas en Más &gt; Opciones para ver el precio con sus promos.
            </p>
          )}
          {mejor && mejor.ean !== resultados[0].producto.ean && (
            <p className={`${estilos.oferta} ${estilos.separado}`}>
              ★ El más barato{lugar && ` en ${tiendas[lugar]}`} con tus promos: {describirOpcion({ ...masBarato, nombre: masBarato.nombreWeb || masBarato.nombre })}, en {tiendas[mejor.cadena]}
            </p>
          )}
          {resultados.map(r => (
            <Resultado
              key={r.producto.ean}
              resultado={r}
              cantidad={cantidadDe(r.producto)}
              mejor={mejor?.ean === r.producto.ean ? mejor : null}
              sinPlus={faltaPlus(r.producto, plus, hoy)}
              cambiarCantidad={n => (presencial && carritos.presencial[r.producto.ean]
                ? carritos.poner("presencial", r.producto.ean, { cantidad: n })
                : setPropias(c => ({ ...c, [r.producto.ean]: n })))}
              presencial={presencial}
              lugar={lugar}
              enCarrito={presencial ? carritos.presencial[r.producto.ean] : null}
              agregar={cadena => carritos.agregarEn(cadena, r.producto.ean, cantidadDe(r.producto))}
              enCarritoWeb={carritos.web[r.producto.ean]}
              agregarWeb={facil ? null : cadena => carritos.poner("web", r.producto.ean, { cantidad: cantidadDe(r.producto), cadena })}
              buscando={!listo}
              elegido={elegido?.ean === r.producto.ean ? elegido.cadena : null}
              elegir={presencial ? null : cadena => setElegido(cadena && { ean: r.producto.ean, cadena })}
              enWeb={presencial && listo && !facil ? costosWeb(r.producto.ean) : null}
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
              <div style={{ height: 190 }} />
              <BarraCarrito
                producto={marcado.producto}
                precio={precioMarcado}
                pieza={marcado.pieza}
                cantidad={cantidadDe(marcado.producto)}
                web={consulta.web}
                catalogo={catalogo}
                buscando={!listo}
                enCarritoWeb={carritos.web[marcado.producto.ean]?.cadena === elegido.cadena}
                sumar={() => {
                  carritos.poner("web", marcado.producto.ean, { cantidad: cantidadDe(marcado.producto), cadena: elegido.cadena });
                  setElegido(null);
                }}
              />
            </>
          )}
        </>
      )}
      {!precioMarcado && enCarritos > 0 && (
        <>
          <div style={{ height: 70 }} />
          <button className={`${estilos.principal} ${estilos.flotante}`} onClick={verCarrito}>
            {facil || !Object.keys(carritos.web).length || !Object.keys(carritos.presencial).length ? "Ver mi carrito" : "Ver mis carritos"} · {enCarritos} {enCarritos === 1 ? "producto" : "productos"}
          </button>
        </>
      )}
    </div>
  );
}
