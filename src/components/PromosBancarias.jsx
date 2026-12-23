import { useEffect, useState } from "react";
import ciudades from "../data/ciudades.json";
import { pedirPromos } from "../services/web";
import { CON_PROMOS, PAGINAS, promosPara } from "../utils/bancos";
import { SUPERMERCADOS } from "../utils/opciones";
import estilos from "./Detalle.module.css";

const LUGARES = { web: "Vale en la web", local: "Solo en el local" };

// Hoy y los seis días siguientes: { fecha: "2026-12-23", texto: "miércoles 23/12" }.
function proximosDias() {
  return Array.from({ length: 7 }, (_, i) => {
    const dia = new Date();
    dia.setDate(dia.getDate() + i);
    const texto = `${dia.toLocaleDateString("es-AR", { weekday: "long" })} ${dia.getDate()}/${dia.getMonth() + 1}`;
    return { fecha: dia.toLocaleDateString("sv"), texto: i ? texto : `hoy, ${texto}` };
  });
}

function beneficio({ porcentaje, cuotas }) {
  if (porcentaje) return `${porcentaje}%`;
  return cuotas ? `${cuotas} cuotas sin interés` : "Promoción";
}

function Promo({ promo }) {
  const largo = promo.detalle.length > 160;
  return (
    <div className={estilos.linea}>
      <b>{beneficio(promo)}</b> · {promo.con}
      <div className={estilos.texto}>
        {promo.titulo}
        {!largo && promo.detalle && ` · ${promo.detalle}`}
      </div>
      {largo && (
        <details className={`${estilos.plegable} ${estilos.texto}`}>
          <summary>Ver detalle</summary>
          {promo.detalle}
        </details>
      )}
      <div className={estilos.texto}>
        {LUGARES[promo.lugar] || "Fijate en las condiciones si vale en la web"}
        {promo.imagen && (
          <> · <a href={promo.imagen} target="_blank" rel="noreferrer" className={estilos.resaltado}>
            Ver porcentaje y tope
          </a></>
        )}
      </div>
    </div>
  );
}

// Promociones que se pueden usar con los medios de pago marcados en Opciones. Solo
// informa: muchas excluyen productos o devuelven después, y no se restan del total.
// `cadenas`: supermercados en uso, primero los de la compra.
export default function PromosBancarias({ opciones, cadenas }) {
  const [dias] = useState(proximosDias);
  const [fecha, setFecha] = useState(dias[0].fecha);
  const [promos, setPromos] = useState({});
  const { medios } = opciones;
  const consultadas = CON_PROMOS.filter(c => medios.length && cadenas.includes(c)).join();

  useEffect(() => {
    let vigente = true;
    consultadas.split(",").filter(Boolean).forEach(cadena => {
      pedirPromos(cadena)
        .catch(error => {
          console.error(error);
          return "fallo";
        })
        .then(lista => vigente && setPromos(prev => ({ ...prev, [cadena]: lista })));
    });
    return () => { vigente = false; };
  }, [consultadas]);

  const locales = (ciudades.find(c => c.id === opciones.ciudad) || ciudades[0]).sucursales
    .filter(s => s.cadena === "cooperativa")
    .map(s => s.id.split("-").at(-1));

  // Lo que se lee sin desplegar, y las promociones si las hay.
  function buscar(cadena) {
    if (!CON_PROMOS.includes(cadena)) return { resumen: "no se pueden consultar", propias: [] };
    if (!promos[cadena]) return { resumen: "buscando...", propias: [] };
    if (promos[cadena] === "fallo") return { resumen: "no se pudieron consultar", propias: [] };

    const propias = promosPara(promos[cadena], { fecha, medios, locales });
    if (!propias.length) return { resumen: "ese día no hay con lo que tenés", propias };
    const cantidad = propias.length === 1 ? "1 promoción" : `${propias.length} promociones`;
    // ✅ vienen ordenadas: la primera es la de mayor descuento
    return { resumen: propias[0].porcentaje ? `${cantidad}, hasta ${propias[0].porcentaje}%` : cantidad, propias };
  }

  return (
    <section className={estilos.tarjeta}>
      <h2>Promociones bancarias</h2>
      {!medios.length ? (
        <p className={estilos.texto}>Marcá tus bancos, tarjetas y billeteras en Más &gt; Opciones para ver cuáles podés usar.</p>
      ) : (
        <>
          <label className={estilos.renglon}>
            Hago el pedido
            <select
              value={fecha}
              onChange={e => setFecha(e.target.value)}
              className={estilos.campo}
              style={{ flex: 1 }}
            >
              {dias.map(d => <option key={d.fecha} value={d.fecha}>{d.texto}</option>)}
            </select>
          </label>
          <p className={estilos.texto} style={{ marginBottom: 8 }}>
            No están descontadas del total: pueden tener tope, excluir productos o no sumarse a otras ofertas.
          </p>
          {cadenas.map(c => {
            const { resumen, propias } = buscar(c);
            const titulo = <><b>{SUPERMERCADOS[c]}</b>: {resumen}</>;
            const enlace = (
              <a href={PAGINAS[c]} target="_blank" rel="noreferrer" className={`${estilos.texto} ${estilos.resaltado}`}>
                {propias.length ? "Ver condiciones en su web" : "Ver su web"}
              </a>
            );
            return propias.length ? (
              <details key={c} className={`${estilos.plegable} ${estilos.linea}`}>
                <summary><span>{titulo}</span></summary>
                {propias.map(p => <Promo key={p.id} promo={p} />)}
                {enlace}
              </details>
            ) : (
              <div key={c} className={estilos.linea}>{titulo} · {enlace}</div>
            );
          })}
        </>
      )}
    </section>
  );
}
