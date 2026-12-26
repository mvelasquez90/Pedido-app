import { useMemo, useState } from "react";
import toast from "react-hot-toast";
import usePlus from "../hooks/usePlus";
import usePreciosWeb from "../hooks/usePreciosWeb";
import { usePromosPorLugar } from "../hooks/usePromos";
import { describirCon, estimarCompra, estimarPrecio } from "../utils/bancos";
import { armarElegido, armarPlanes, cotizar, listaDelCarrito, nombreDe, nombreEnHogar, valenIr } from "../utils/carrito";
import { proximosDias } from "../utils/fecha";
import { describirGastos, pesos } from "../utils/formato";
import { EN_LOCAL, faltaEnvio, gastosWeb, MINIMO_WEB, SUPERMERCADOS } from "../utils/opciones";
import { catalogoConOfertas, usaPlus, usaSucursalPlus } from "../utils/plus";
import { armarCarrito, CON_CARRITO, enlaceBusqueda } from "../utils/web";
import Contador from "./Contador";
import estilos from "./Detalle.module.css";

const MAXIMO = 99;
const PARADAS = { 1: "un solo supermercado", 2: "2 supermercados", 3: "3 supermercados" };

const juntar = nombres => new Intl.ListFormat("es").format(nombres);
const cuantos = n => `${n} ${n === 1 ? "producto" : "productos"}`;
const enKilos = kilos => `${kilos.toLocaleString("es-AR", { maximumFractionDigits: 2 })} kg`;
const aItems = carrito => Object.entries(carrito).map(([ean, { cantidad }]) => ({ ean, cantidad }));

function describirPromo({ con, porcentajes: [menor, mayor], ahorro, llegaAlTope, tope, sinTope, mensual, porCuenta }) {
  const porMes = mensual ? " por mes" : "";
  const limite = llegaAlTope ? `, llega al tope de ${pesos(tope)}${porMes}` : tope ? `, tope ${pesos(tope)}${porMes}` : sinTope ? ", sin tope" : "";
  return `−${pesos(ahorro)}: ${menor === mayor ? menor : `${menor} a ${mayor}`}% ${describirCon(con)}${limite}${porCuenta ? ". Depende de tu cuenta: confirmá cuál aplica" : ""}`;
}

// `lugares`: dónde se puede comprar, [{ cadena, total }]. `donde`: el supermercado de este producto.
function Producto({ producto, cantidad, pieza, detalle, precio, cambiar, lugares = [], donde, mudar, tiendas = EN_LOCAL }) {
  const nombre = nombreDe(producto);
  return (
    <div className={estilos.renglon}>
      <div className={estilos.crece}>
        <b>{nombre}</b>
        {detalle && <div className={estilos.texto}>{detalle}</div>}
        {precio && <div className={estilos.texto}>{precio}</div>}
        {lugares.length > 0 && (
          <select value={donde} onChange={e => mudar(e.target.value)} aria-label={`Dónde comprar ${nombre}`} className={estilos.campo} style={{ height: 44, marginTop: 6, fontSize: 15 }}>
            {lugares.map(l => <option key={l.cadena} value={l.cadena}>{tiendas[l.cadena]} · {l.total ? pesos(l.total) : "no disponible"}</option>)}
          </select>
        )}
      </div>
      <Contador
        cantidad={cantidad}
        maximo={MAXIMO}
        nombre={nombre}
        texto={producto.porPeso ? enKilos(cantidad * (pieza || 1)) : cantidad}
        cambiar={cambiar}
      />
    </div>
  );
}

// Una forma de comprar todo: en qué supermercados, cuánto sale y qué falta.
function Plan({ plan, elegido, elegir, etiqueta, ahorro, pocos = [] }) {
  const { lugares, total, faltan } = plan;
  return (
    <div className={elegido ? `${estilos.linea} ${estilos.conviene}` : estilos.linea}>
      <label className={estilos.elegir} style={{ fontWeight: elegido ? 700 : undefined }}>
        <input type="radio" name="plan" checked={elegido} onChange={elegir} />
        <span className={estilos.crece}>{juntar(lugares.map(l => EN_LOCAL[l.cadena]))}</span>
        <span>{pesos(total)}</span>
      </label>
      {etiqueta && <div className={estilos.oferta}>★ {etiqueta}</div>}
      {pocos.length > 0 && <div className={estilos.texto}>A {juntar(pocos.map(c => EN_LOCAL[c]))} irías por muy pocos productos</div>}
      {ahorro > 0 && <div className={estilos.oferta}>Ahorrás {pesos(ahorro)} más, con una parada más</div>}
      {faltan.length > 0 && <div className={estilos.error} style={{ marginTop: 0 }}>Le {faltan.length === 1 ? "falta 1 producto: el total no lo incluye" : `faltan ${faltan.length} productos: el total no los incluye`}</div>}
      {lugares.map(l => (lugares.length > 1 || l.promo) && (
        <div key={l.cadena} className={estilos.texto}>
          {lugares.length > 1 && <><b>{EN_LOCAL[l.cadena]}</b>: {cuantos(l.compras.length)}, {pesos(l.total)}. </>}
          {l.promo && describirPromo(l.promo)}
        </div>
      ))}
      {elegido && (
        <details className={estilos.plegable} open={lugares.length > 1}>
          <summary><b>Qué comprar{lugares.length > 1 && " en cada uno"}</b></summary>
          {lugares.map(l => (
            <div key={l.cadena} className={estilos.separado}>
              {lugares.length > 1 && <h3>{EN_LOCAL[l.cadena]}</h3>}
              {l.compras.map(c => (
                <div key={c.ean} className={`${estilos.texto} ${estilos.extremos}`} style={{ padding: "4px 0" }}>
                  <span>{nombreDe(c.producto)} x{c.cantidad}{(c.promo || c.plus?.verificado) && " · en oferta"}</span>
                  <span>{pesos(c.total)}</span>
                </div>
              ))}
            </div>
          ))}
          {faltan.length > 0 && (
            <p className={`${estilos.texto} ${estilos.separado}`}><b>Falta:</b> {faltan.map(r => nombreDe(r.producto)).join("; ")}</p>
          )}
        </details>
      )}
    </div>
  );
}

// Los dos carritos, con lo que cuesta cada uno y dónde conviene ir. No cambia la lista del mes.
export default function Carrito({ catalogo: oficial, opciones, carritos, facil, productos, hogar, guardar, pasarAWeb, vaciar, enviar }) {
  const [clave, setClave] = useState(null);
  const [guardando, setGuardando] = useState(false);
  const [dias] = useState(proximosDias);
  const [fecha, setFecha] = useState(dias[0].fecha);
  const { usaPromos, buscando, promosDe } = usePromosPorLugar(opciones);

  const hoy = new Date().toLocaleDateString("sv");
  const datosPlus = usePlus(usaSucursalPlus(opciones));
  const plus = usaPlus(opciones) ? datosPlus : null;
  const catalogo = useMemo(() => catalogoConOfertas(oficial, datosPlus, hoy), [oficial, datosPlus, hoy]);

  const presenciales = useMemo(() => aItems(carritos.presencial), [carritos.presencial]);
  const deWeb = useMemo(() => (facil ? [] : aItems(carritos.web)), [carritos.web, facil]);
  // Todo junto por la web, por si se arrepiente de ir: lo que está en los dos carritos se suma.
  const juntos = useMemo(() => (facil || !presenciales.length ? [] : aItems(Object.fromEntries(
    [...new Set([...deWeb, ...presenciales].map(i => i.ean))].map(ean => [ean, {
      cantidad: Math.min(MAXIMO, (carritos.web[ean]?.cantidad || 0) + (carritos.presencial[ean]?.cantidad || 0))
    }])
  ))), [facil, presenciales, deWeb, carritos.web, carritos.presencial]);
  // ✅ también de a uno: de ahí sale cuánto pesa cada pieza
  const pedido = [...new Set([...presenciales, ...deWeb, ...juntos].flatMap(i => [`${i.ean}:1`, `${i.ean}:${i.cantidad}`]))].join();
  const { web, listo, fallaron } = usePreciosWeb(pedido, opciones, catalogo, true);

  const datos = useMemo(() => ({ catalogo, web, opciones, plus, hoy }), [catalogo, web, opciones, plus, hoy]);
  const enLocal = useMemo(() => cotizar(presenciales, { ...datos, local: true }), [presenciales, datos]);
  const enWeb = useMemo(() => cotizar(deWeb, datos), [deWeb, datos]);
  const todoEnWeb = useMemo(() => cotizar(juntos, datos), [juntos, datos]);
  const perdidos = [...presenciales, ...deWeb].filter(i => !catalogo.porEan.has(i.ean));

  const comoCompra = c => ({ total: c.total, enOferta: Boolean(c.promo), deBanco: Boolean(c.deBanco), producto: c.producto });
  // ✅ en el carrito web también cuenta lo que devuelven después: ahí se muestran los dos montos
  const descontar = (cadena, compras, local) =>
    estimarCompra(promosDe(cadena, fecha, local).filter(p => !local || !p.despues), compras.map(comoCompra));

  const marcados = valenIr(productos);
  const valeIr = ean => carritos.presencial[ean]?.solo ?? marcados.has(ean);
  const descontarLocal = (cadena, compras) => descontar(cadena, compras, true);
  const { uno, varios } = armarPlanes(enLocal.map(r => ({ ...r, valeIr: valeIr(r.producto.ean) })), {
    minimo: opciones.minimoProductos,
    unitario: (cadena, precio, producto) =>
      estimarPrecio(promosDe(cadena, fecha, true).filter(p => !p.despues), precio, producto)?.total ?? precio.total,
    descontar: descontarLocal
  });
  // Como lo armó: si es todo en un lugar, ya está entre los de una sola parada.
  const armado = armarElegido(enLocal, ean => carritos.presencial[ean]?.cadena, descontarLocal);
  const enUno = armado.lugares.length === 1 && uno.find(p => p.lugares[0].cadena === armado.lugares[0].cadena && p.faltan.length === armado.faltan.length);
  const propio = enUno || armado;
  const planes = [...(enUno ? [] : [armado]), ...uno, ...varios];
  const claveDe = p => (p === armado ? "propio" : p.lugares.map(l => l.cadena).join());
  const elegido = uno.length ? planes.find(p => claveDe(p) === clave) || propio : null;
  const lugarDe = Object.fromEntries((elegido?.lugares || []).flatMap(l => l.compras.map(c => [c.ean, l.cadena])));
  // ✅ se cambia sobre lo que se está viendo: el resto queda como en ese plan
  const mudar = (ean, cadena) => {
    Object.entries({ ...lugarDe, [ean]: cadena }).forEach(([e, c]) => carritos.poner("presencial", e, { cadena: c }));
    setClave("propio");
  };
  // ✅ otro solo lugar que tiene todo, o lo mismo, y sale menos que lo que se está viendo
  const [mejorLugar] = elegido ? uno.filter(p => p !== elegido && p.faltan.length <= elegido.faltan.length && Math.round(p.total) < Math.round(elegido.total)) : [];
  const pocos = armado.lugares.length > 1
    ? armado.lugares.filter(l => l.compras.length < opciones.minimoProductos && !l.compras.some(c => valeIr(c.ean))).map(l => l.cadena)
    : [];
  const faltanMenos = Math.min(...planes.map(p => p.faltan.length));
  const completos = planes.filter(p => p.faltan.length === faltanMenos);
  const masBarato = completos.length > 1 && completos.reduce((a, b) => (b.total < a.total ? b : a));

  // El carrito web: cada producto donde dice `cadenaDe(ean)`.
  const armarWeb = (cotizados, cadenaDe) => Object.keys(SUPERMERCADOS).flatMap(cadena => {
    const compras = cotizados.filter(r => cadenaDe(r.producto.ean) === cadena).map(r => ({
      ...r.precios.find(p => p.cadena === cadena), ean: r.producto.ean, producto: r.producto, cantidad: r.cantidad, pieza: r.pieza, precios: r.precios
    }));
    if (!compras.length) return [];
    const conPrecio = compras.filter(c => c.total);
    const subtotal = conPrecio.reduce((t, c) => t + c.total, 0);
    const promo = descontar(cadena, conPrecio, false);
    const { armado, envio } = gastosWeb(opciones, cadena);
    // ✅ la web muestra la oferta de Carrefour Banco recién al elegir esa tarjeta
    const enSuWeb = conPrecio.reduce((t, c) => t + (c.deBanco ? c.sinBanco : c.total), 0);
    const gastos = armado + envio;
    return [{
      cadena, compras, conPrecio, subtotal, promo, armado, envio, enSuWeb,
      sinPromo: enSuWeb + gastos, total: (promo ? promo.total : subtotal) + gastos
    }];
  });
  const webPorCadena = armarWeb(enWeb, ean => carritos.web[ean].cadena);
  const totalWeb = webPorCadena.reduce((t, l) => t + l.total, 0);
  const totalSinPromo = webPorCadena.reduce((t, l) => t + l.sinPromo, 0);
  const conDescuento = Math.round(totalSinPromo) > Math.round(totalWeb);
  const totalPresencial = elegido?.total || 0;
  const hayWeb = webPorCadena.length > 0;

  // Si pasa a la web: cada uno en el mismo supermercado; si ahí no está, en el más barato que lo tenga.
  const destinos = Object.fromEntries(todoEnWeb.flatMap(({ producto: { ean }, precios }) => {
    const cadena = carritos.web[ean]?.cadena || (precios.some(p => p.cadena === lugarDe[ean]) ? lugarDe[ean] : precios[0]?.cadena);
    return cadena ? [[ean, cadena]] : [];
  }));
  const pasan = presenciales.filter(i => destinos[i.ean]);
  const sinWeb = presenciales.length - pasan.length;
  const webSiPasa = pasan.length ? armarWeb(todoEnWeb, ean => destinos[ean]) : [];

  function pasar() {
    pasarAWeb(
      Object.fromEntries(juntos.filter(i => destinos[i.ean]).map(i => [i.ean, { cantidad: i.cantidad, cadena: destinos[i.ean] }])),
      Object.fromEntries(Object.entries(carritos.presencial).filter(([ean]) => !destinos[ean]))
    );
  }

  const nombrar = producto => nombreEnHogar(producto, productos, hogar);

  function armarListas() {
    const listas = [];
    if (presenciales.length && elegido) listas.push(listaDelCarrito(elegido, "presencial", nombrar, fecha));
    if (hayWeb) {
      listas.push(listaDelCarrito({
        lugares: webPorCadena.map(l => ({ ...l, compras: l.conPrecio })),
        faltan: webPorCadena.flatMap(l => l.compras.filter(c => !c.total)),
        total: totalWeb
      }, "web", nombrar, fecha));
    }
    return listas;
  }

  async function terminar() {
    setGuardando(true);
    try {
      await guardar(armarListas());
    } catch (error) {
      console.error(error);
      toast.error("No se pudo guardar. Revisá la conexión: tus productos siguen acá.");
      setGuardando(false);
    }
  }

  if (!presenciales.length && !deWeb.length) {
    return <p className={`${estilos.texto} ${estilos.centrado}`}>Todavía no agregaste productos. Buscá uno y tocá "Agregar al carrito".</p>;
  }

  return (
    <div className={estilos.carrito}>
      {usaPromos && (
        <label className={estilos.renglon}>
          Compro
          <select value={fecha} onChange={e => setFecha(e.target.value)} className={estilos.campo} style={{ flex: 1 }}>
            {dias.map(d => <option key={d.fecha} value={d.fecha}>{d.texto}</option>)}
          </select>
        </label>
      )}
      {(!listo || buscando) && <p className={estilos.texto} role="status">Buscando precios y promos: los totales pueden cambiar...</p>}
      {listo && fallaron.length > 0 && <p className={estilos.texto}>No se pudo consultar la web de {juntar(fallaron.map(c => (facil ? EN_LOCAL : SUPERMERCADOS)[c]))}: se usa el precio oficial.</p>}
      {perdidos.length > 0 && (
        <p className={estilos.error}>
          {cuantos(perdidos.length)} ya no figura{perdidos.length > 1 && "n"} en los precios de hoy.{" "}
          <button className={estilos.enlace} onClick={() => perdidos.forEach(i => ["presencial", "web"].forEach(cual => carritos.poner(cual, i.ean, { cantidad: 0 })))}>Sacar</button>
        </p>
      )}

      {listo && mejorLugar && (
        <section className={estilos.cartel} role="status">
          <b>En {EN_LOCAL[mejorLugar.lugares[0].cadena]} sale {pesos(elegido.total - mejorLugar.total)} menos:</b> {mejorLugar.faltan.length ? "tiene los mismos productos" : "tiene todos los productos"} y pagarías {pesos(mejorLugar.total)}.
          <button className={`${estilos.boton} ${estilos.ancho}`} onClick={() => setClave(claveDe(mejorLugar))}>Comprar todo en {EN_LOCAL[mejorLugar.lugares[0].cadena]}</button>
        </section>
      )}

      {presenciales.length > 0 && (
        <>
          <section className={estilos.tarjeta}>
            <h2>Carrito presencial ({cuantos(presenciales.length)})</h2>
            {enLocal.map(r => (
              <Producto
                key={r.producto.ean}
                producto={r.producto}
                cantidad={r.cantidad}
                pieza={r.pieza}
                detalle={r.precios.length ? null : "Ningún supermercado informa el precio en el local"}
                cambiar={cantidad => carritos.poner("presencial", r.producto.ean, { cantidad })}
                lugares={r.precios}
                donde={lugarDe[r.producto.ean] || r.precios[0]?.cadena}
                mudar={cadena => mudar(r.producto.ean, cadena)}
              />
            ))}
          </section>

          {!facil && (
            <section className={estilos.tarjeta}>
              <h2>¿Preferís comprar por la web?</h2>
              <p className={estilos.texto}>
                {!listo ? "Buscando precios..." : !pasan.length ? "Ninguno de estos productos está en la web." : (<>
                Pagarías {pesos(webSiPasa.reduce((t, l) => t + l.total, 0))}
                {webSiPasa.some(l => describirGastos(l)) && `, con ${juntar(webSiPasa.filter(l => describirGastos(l)).map(l => `${describirGastos(l)} en ${SUPERMERCADOS[l.cadena]}`))}`}
                , en {juntar(webSiPasa.map(l => SUPERMERCADOS[l.cadena]))}{hayWeb && ", contando lo que ya tenés en el carrito web"}.
                {" "}El precio final puede variar.
                {sinWeb > 0 && ` ${cuantos(sinWeb)} no ${sinWeb === 1 ? "está" : "están"} en la web: ${sinWeb === 1 ? "queda" : "quedan"} en el carrito presencial.`}
                </>)}
              </p>
              <button className={`${estilos.boton} ${estilos.ancho}`} disabled={guardando || !listo || !pasan.length} onClick={pasar}>Pasar a compra web</button>
            </section>
          )}

          {uno.length > 0 && (
            <section className={estilos.tarjeta}>
              <h2>¿Dónde conviene ir?</h2>
              <p className={estilos.texto}>
                <b>No todos los productos van a ser los más baratos:</b> te recomendamos el total más bajo de todo el
                carrito, con tus promos y programas. Elegí a cuántos lugares querés ir.
              </p>
              {!enUno && (
                <>
                  <h3 style={{ margin: "14px 0 6px" }}>Como lo armaste</h3>
                  <Plan
                    plan={armado}
                    elegido={armado === elegido}
                    elegir={() => setClave("propio")}
                    etiqueta={armado === masBarato && "El total más bajo"}
                    pocos={pocos}
                  />
                </>
              )}
              <h3 style={{ margin: "14px 0 6px" }}>Todo en {PARADAS[1]}</h3>
              {uno.map((p, i) => (
                <Plan
                  key={claveDe(p)}
                  plan={p}
                  elegido={p === elegido}
                  elegir={() => setClave(claveDe(p))}
                  etiqueta={[
                    p === enUno && "Como lo armaste",
                    uno.length > 1 && i === 0 && (p === masBarato || !masBarato ? "el más conveniente" : "el más conveniente en un solo lugar")
                  ].filter(Boolean).join(", ").replace(/^./, l => l.toUpperCase())}
                />
              ))}
              {varios.map((p, i) => {
                const antes = varios[i - 1] || uno[0];
                return (
                  <div key={claveDe(p)}>
                    <h3 style={{ margin: "14px 0 6px" }}>Repartido en {PARADAS[p.lugares.length]}</h3>
                    <Plan
                      plan={p}
                      elegido={p === elegido}
                      elegir={() => setClave(claveDe(p))}
                      etiqueta={p === masBarato && "El total más bajo"}
                      ahorro={p.faltan.length === antes.faltan.length ? antes.total - p.total : 0}
                    />
                  </div>
                );
              })}
              {!varios.length && uno.length > 1 && (
                <p className={`${estilos.texto} ${estilos.separado}`}>
                  Repartir la compra en 2 o más supermercados no te ahorra{presenciales.length < opciones.minimoProductos * 2 && `, o hay muy pocos productos: van al menos ${opciones.minimoProductos} en cada uno`}.
                </p>
              )}
              <details className={estilos.plegable}>
                <summary>Productos por los que irías aparte</summary>
                <p className={estilos.texto}>
                  A cada supermercado van al menos {cuantos(opciones.minimoProductos)}, para no ir por tan poco. Lo que marques acá
                  vale la pena aunque vayas solo por eso. El mínimo se cambia en Más &gt; Opciones.
                </p>
                {enLocal.map(({ producto }) => (
                  <label key={producto.ean} className={estilos.casilla}>
                    <input
                      type="checkbox"
                      checked={valeIr(producto.ean)}
                      onChange={e => carritos.poner("presencial", producto.ean, { solo: e.target.checked })}
                    />
                    <span>{nombreDe(producto)}</span>
                  </label>
                ))}
              </details>
            </section>
          )}
        </>
      )}

      {hayWeb && (
        <section className={estilos.tarjeta}>
          <h2>Carrito web ({cuantos(deWeb.length)})</h2>
          {webPorCadena.map(l => {
            const minimo = MINIMO_WEB[l.cadena];
            const enlace = CON_CARRITO[l.cadena] && listo
              ? armarCarrito(l.cadena, l.compras.map(c => ({ opcion: c.producto, cantidad: c.cantidad })), web).enlace
              : null;
            return (
              <div key={l.cadena} className={`${estilos.linea} ${estilos.separado}`}>
                <div className={estilos.extremos}><b>{SUPERMERCADOS[l.cadena]}</b><b>{pesos(l.sinPromo)}</b></div>
                {describirGastos(l) && <div className={estilos.texto}>{pesos(l.enSuWeb)} de productos, más {describirGastos(l)}</div>}
                {Math.round(l.enSuWeb) > Math.round(l.subtotal) && <div className={estilos.oferta}>−{pesos(l.enSuWeb - l.subtotal)}: ofertas pagando con Carrefour Banco</div>}
                {l.promo && <div className={estilos.oferta}>{describirPromo(l.promo)}</div>}
                {Math.round(l.sinPromo) > Math.round(l.total) && (
                  <>
                    <div className={estilos.extremos}><b>Vas a pagar</b><b>{pesos(l.total)}</b></div>
                    {l.promo && (
                      <div className={estilos.texto}>
                        {l.promo.despues
                          ? `Es un reintegro: en la web pagás ${pesos(l.total + l.promo.ahorro)} y después te devuelven ${pesos(l.promo.ahorro)}.`
                          : `El carrito de la web no muestra este descuento. Si es un reintegro, pagás ${pesos(l.total + l.promo.ahorro)} y después te devuelven ${pesos(l.promo.ahorro)}.`}
                      </div>
                    )}
                  </>
                )}
                {faltaEnvio(opciones, l.cadena) && <div className={estilos.error}>No incluye el envío: completá cuánto te cobra en Más &gt; Opciones</div>}
                {minimo > l.subtotal && <div className={estilos.error}>No llega a la compra mínima de su web, {pesos(minimo)}: faltan {pesos(minimo - l.subtotal)}</div>}
                {l.compras.map(c => (
                  <Producto
                    key={c.ean}
                    producto={c.producto}
                    cantidad={c.cantidad}
                    pieza={c.pieza}
                    precio={c.total ? pesos(c.total) : !listo ? "Buscando..." : c.precios.length ? `No está disponible en ${SUPERMERCADOS[l.cadena]}. Elegí dónde comprarlo:` : "No está disponible en esa cantidad"}
                    tiendas={SUPERMERCADOS}
                    lugares={c.total || !listo || !c.precios.length ? [] : [{ cadena: l.cadena }, ...c.precios]}
                    donde={l.cadena}
                    mudar={cadena => carritos.poner("web", c.ean, { cadena })}
                    cambiar={cantidad => carritos.poner("web", c.ean, { cantidad })}
                  />
                ))}
                {CON_CARRITO[l.cadena] ? enlace && (
                  <a href={enlace} target={`super-${l.cadena}`} referrerPolicy="no-referrer" className={`${estilos.boton} ${estilos.separado}`}>
                    Armar el carrito en {SUPERMERCADOS[l.cadena]}
                  </a>
                ) : (
                  <details className={estilos.plegable}>
                    <summary>Abrir cada producto en {SUPERMERCADOS[l.cadena]}</summary>
                    <p className={estilos.texto}>No permite cargar el carrito desde acá.</p>
                    {l.compras.map(c => (
                      <a key={c.ean} href={enlaceBusqueda(l.cadena, c.producto, c.producto.marca)} target={`super-${l.cadena}`} referrerPolicy="no-referrer" className={`${estilos.boton} ${estilos.separado}`}>
                        {nombreDe(c.producto)} x{c.cantidad}
                      </a>
                    ))}
                  </details>
                )}
              </div>
            );
          })}
        </section>
      )}

      <section className={estilos.total}>
        {hayWeb && conDescuento && <div>Total carrito web: {pesos(totalSinPromo)}</div>}
        {presenciales.length > 0 && hayWeb ? "Vas a pagar, presencial más web" : !hayWeb ? "Total estimado" : conDescuento ? "Vas a pagar" : "Total carrito web"}
        <b>{pesos(totalPresencial + totalWeb)}</b>
        {presenciales.length > 0 && elegido && <div>{hayWeb && `Presencial ${pesos(totalPresencial)}, `}{hayWeb ? "en " : "En "}{juntar(elegido.lugares.map(l => EN_LOCAL[l.cadena]))}</div>}
        {hayWeb && presenciales.length > 0 && <div>Web {pesos(totalWeb)}, en {juntar(webPorCadena.map(l => SUPERMERCADOS[l.cadena]))}</div>}
      </section>
      <p className={`${estilos.texto} ${estilos.separado}`}>
        Es un estimado: las promos pueden excluir productos, y en la góndola el precio puede ser otro. La Anónima no permite consultar sus promos bancarias.
      </p>
      <button className={`${estilos.principal} ${estilos.separado}`} disabled={guardando || !listo} onClick={terminar}>
        {guardando ? "Guardando..." : "Guardar en el historial y vaciar"}
      </button>
      <button className={`${estilos.boton} ${estilos.ancho}`} disabled={!listo} onClick={() => enviar(armarListas())}>Enviar por WhatsApp</button>
      {presenciales.length > 0 && hayWeb ? (
        <div className={estilos.grupo}>
          <button className={estilos.boton} style={{ flex: "1 1 0" }} disabled={guardando} onClick={() => vaciar("presencial")}>Vaciar el presencial</button>
          <button className={estilos.boton} style={{ flex: "1 1 0" }} disabled={guardando} onClick={() => vaciar("web")}>Vaciar el web</button>
        </div>
      ) : (
        <button className={`${estilos.boton} ${estilos.ancho}`} disabled={guardando} onClick={() => vaciar(presenciales.length ? "presencial" : "web")}>Vaciar sin guardar</button>
      )}
    </div>
  );
}
