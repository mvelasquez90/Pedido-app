import { useMemo, useState } from "react";
import { usePromosPorLugar } from "../hooks/usePromos";
import { estimarCompra, estimarPrecio } from "../utils/bancos";
import { cuantos, describirGastos, juntar, PARADAS, pesos } from "../utils/formato";
import { EN_LOCAL, SUPERMERCADOS } from "../utils/opciones";
import { ahorroConPrograma } from "../utils/programas";
import { programasDe } from "../utils/tenencias";
import { carritoDePlan, comparableWeb, cotizarLista, planesDeLista } from "../utils/presencial";
import ancho from "./Ancho.module.css";
import estilos from "./Detalle.module.css";
import Espera from "./Espera";
import Plan from "./Plan";

const claveDe = plan => plan.lugares.map(l => l.cadena).join();
const comoCompra = c => ({ total: c.total, enOferta: Boolean(c.promo), deBanco: Boolean(c.deBanco), producto: c.producto });

// Una lista, comprada en el local: pregunta si ir a un solo supermercado o repartir, y arma el carrito.
// `porWeb`: lo que da `comparar()` para la misma lista. `sinMarcas`: lo de la lista que no se puede buscar.
// `plus`: los precios PLUS, aunque nadie sea socio.
// `armar({ presencial, sueltos, lugar })`: carga el carrito. `avance`: de 0 a 1, mientras se buscan los precios web.
export default function ComprarEnLocal({ renglones, sinMarcas, catalogo, web, plus, opciones, hoy, buscando, avance, porWeb, pasarAWeb, armar }) {
  const [clave, setClave] = useState(null);
  const { buscando: buscandoPromos, promosDe, clubDe } = usePromosPorLugar(opciones);
  const listo = !buscando && !buscandoPromos;

  const cotizados = useMemo(
    () => (listo ? cotizarLista(renglones, { catalogo, web, opciones, hoy }) : []),
    [listo, renglones, catalogo, web, opciones, hoy]
  );
  if (!listo) return <Espera texto="Armando tus carritos..." avance={buscando ? avance * 0.95 : 0.95} />;

  const promosEn = cadena => promosDe(cadena, hoy, true).filter(p => !p.despues);
  const { uno, varios } = planesDeLista(cotizados, {
    minimo: opciones.minimoProductos,
    unitario: (cadena, precio, producto) => estimarPrecio(promosEn(cadena), precio, producto)?.total ?? precio.total,
    descontar: (cadena, compras) => estimarCompra(promosEn(cadena), compras.map(comoCompra))
  });
  const planes = [...uno, ...varios];
  if (!planes.length) return <p className={`${estilos.texto} ${estilos.centrado}`}>No encontramos precios de esta lista en el local.</p>;

  const programas = programasDe(opciones);
  const ahorrarCon = l => ahorroConPrograma(l.cadena, l.compras, { opciones, plus, hoy, promos: promosEn(l.cadena), deClub: clubDe(hoy, true) });
  const mejor = varios.at(-1) || uno[0];
  const elegido = planes.find(p => claveDe(p) === clave);
  const sinPrecio = [...sinMarcas, ...cotizados.filter(r => !r.precios.length).map(r => ({ ...r.renglon, producto: r.producto.nombre }))];

  // ✅ por la web sale menos solo si ahí también está todo lo del local
  const enWeb = porWeb.supermercados.map(s => {
    const promo = estimarCompra(promosDe(s.cadena, hoy, false), s.compras.map(c => comoCompra({ ...c, producto: catalogo.porEan.get(c.opcion.ean) })));
    return { ...s, ahorro: promo?.ahorro || 0 };
  });
  const totalWeb = porWeb.total - enWeb.reduce((t, s) => t + s.ahorro, 0);
  const estanEnWeb = new Set(enWeb.flatMap(s => s.compras.map(c => c.clave)));
  const enLocal = mejor.lugares.flatMap(l => l.compras.map(c => c.clave));
  const noEstan = enLocal.filter(c => !estanEnWeb.has(c)).length;
  const diferencia = mejor.comparable - comparableWeb(enWeb, totalWeb, cotizados);
  const convieneWeb = !noEstan && diferencia >= 1 && Math.round(totalWeb) < Math.round(mejor.total);

  function confirmar() {
    armar({
      presencial: carritoDePlan(elegido),
      lugar: elegido.lugares.length === 1 ? elegido.lugares[0].cadena : null,
      sueltos: [...sinPrecio, ...elegido.faltan.map(r => ({ ...r.renglon, producto: r.producto.nombre }))]
        .map(({ producto, cantidad, comentario }) => ({ producto, cantidad, comentario: comentario || "" }))
    });
  }

  const opcion = (plan, extra) => (
    <Plan programas={programas} ahorrarCon={ahorrarCon} key={claveDe(plan)} plan={plan} elegido={plan === elegido} elegir={() => setClave(claveDe(plan))} {...extra} />
  );

  return (
    <div className={estilos.carrito}>
      {enWeb.length > 0 && (
        <section className={convieneWeb ? estilos.cartel : estilos.tarjeta}>
          {convieneWeb
            ? <><b>Está más barato por la web:</b> pagarías {pesos(totalWeb)} en {juntar(enWeb.map(s => SUPERMERCADOS[s.cadena]))}. En el local, desde {pesos(mejor.total)}.</>
            : (
              <p className={estilos.texto}>
                Por la web pagarías {pesos(totalWeb)} en {juntar(enWeb.map(s => SUPERMERCADOS[s.cadena]))}
                {noEstan > 0 && `, pero ${noEstan === 1 ? "falta 1 producto" : `faltan ${noEstan} productos`} que en el local sí ${noEstan === 1 ? "está" : "están"}`}.
              </p>
            )}
          {describirGastos(porWeb) && <div className={convieneWeb ? undefined : estilos.texto}>Incluye {describirGastos(porWeb)}.</div>}
          <button className={`${estilos.boton} ${estilos.ancho}`} onClick={pasarAWeb}>Pasar a compra web</button>
        </section>
      )}

      <section data-guia="planes" className={estilos.tarjeta}>
        <h2>¿Dónde querés comprar?</h2>
        <p className={estilos.texto}>
          En cada supermercado elegimos lo que más conviene entre las marcas que aceptás, con tus promos de hoy. Los
          precios del local son estimados.
        </p>

        <div className={ancho.mitades}>
        <div>
        <h3 style={{ margin: "14px 0 6px" }}>Todo en {PARADAS[1]}</h3>
        {opcion(uno[0], { etiqueta: "El más conveniente en un solo lugar" })}
        {uno.length > 1 && (
          <details className={estilos.plegable} open={uno.indexOf(elegido) > 0 || undefined}>
            <summary>Ver los otros supermercados</summary>
            {uno.slice(1).map(p => opcion(p))}
          </details>
        )}

        </div>
        <div>
        <h3 style={{ margin: "14px 0 6px" }}>Donde esté más barato</h3>
        {varios.map((p, i) => {
          const antes = varios[i - 1] || uno[0];
          const comparan = p.faltan.length === antes.faltan.length;
          const [ahorro, igual] = [antes.total - p.total, antes.comparable - p.comparable];
          return opcion(p, {
            etiqueta: p === mejor && `Repartido en ${PARADAS[p.lugares.length]}: lo más barato`,
            ahorro: comparan ? ahorro : 0,
            aIgualTamano: comparan && Math.abs(ahorro - igual) > 1 ? igual : 0
          });
        })}
        {!varios.length && <p className={estilos.texto}>Repartir esta lista en 2 o 3 supermercados no te ahorra: conviene todo en {EN_LOCAL[uno[0].lugares[0].cadena]}.</p>}
        </div>
        </div>

        {sinPrecio.length > 0 && (
          <p className={`${estilos.texto} ${estilos.separado}`}>
            <b>Sin precio, {cuantos(sinPrecio.length)}:</b> {sinPrecio.map(r => r.producto).join(", ")}. Quedan anotados en el carrito.
          </p>
        )}
      </section>

      <button data-guia="armar" className={`${estilos.principal} ${estilos.separado}`} disabled={!elegido} onClick={confirmar}>
        {!elegido ? "Elegí una opción para armar el carrito" : elegido.lugares.length === 1 ? `Armar el carrito en ${EN_LOCAL[elegido.lugares[0].cadena]}` : `Armar los ${elegido.lugares.length} carritos`}
      </button>
    </div>
  );
}
