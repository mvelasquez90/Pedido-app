import { useEffect, useState } from "react";
import ciudades from "../data/ciudades.json";
import { pedirPromos } from "../services/web";
import { CON_PROMOS, PAGINAS, promosPara } from "../utils/bancos";
import { SUPERMERCADOS } from "../utils/opciones";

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

function Promo({ promo, theme }) {
  const detalle = { fontSize: 12, lineHeight: 1.4, color: theme.subText, overflowWrap: "anywhere" };
  const largo = promo.detalle.length > 160;
  return (
    <div style={{ padding: "6px 0", borderTop: `1px solid ${theme.background}`, fontSize: 14, lineHeight: 1.4 }}>
      <b>{beneficio(promo)}</b> · {promo.con}
      <div style={detalle}>
        {promo.titulo}
        {!largo && promo.detalle && ` · ${promo.detalle}`}
      </div>
      {largo && (
        <details style={detalle}>
          <summary style={{ cursor: "pointer" }}>Ver detalle</summary>
          {promo.detalle}
        </details>
      )}
      <div style={detalle}>
        {LUGARES[promo.lugar] || "Fijate en las condiciones si vale en la web"}
        {promo.imagen && (
          <> · <a href={promo.imagen} target="_blank" rel="noreferrer" style={{ color: theme.text }}>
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
export default function PromosBancarias({ opciones, cadenas, theme }) {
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

  const texto = { margin: 0, fontSize: 13, lineHeight: 1.4, color: theme.subText };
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
    <section style={{ background: theme.card, borderRadius: 10, padding: 12, marginBottom: 10 }}>
      <h3 style={{ margin: "0 0 6px", fontSize: 15, color: "inherit" }}>💳 Promociones bancarias</h3>
      {!medios.length ? (
        <p style={texto}>Marcá tus bancos, tarjetas y billeteras en Más &gt; Opciones para ver cuáles podés usar.</p>
      ) : (
        <>
          <label style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 14 }}>
            Hago el pedido
            <select
              value={fecha}
              onChange={e => setFecha(e.target.value)}
              style={{
                flex: 1,
                minWidth: 0,
                padding: 8,
                borderRadius: 8,
                border: `1px solid ${theme.subText}`,
                background: theme.background,
                color: theme.text,
                fontSize: 14
              }}
            >
              {dias.map(d => <option key={d.fecha} value={d.fecha}>{d.texto}</option>)}
            </select>
          </label>
          <p style={{ ...texto, margin: "6px 0 0", fontSize: 12 }}>
            No están descontadas del total: pueden tener tope, excluir productos o no sumarse a otras ofertas.
          </p>
          {cadenas.map(c => {
            const { resumen, propias } = buscar(c);
            const titulo = <><b>{SUPERMERCADOS[c]}</b>: {resumen}</>;
            const enlace = (
              <a href={PAGINAS[c]} target="_blank" rel="noreferrer" style={{ fontSize: 12, color: theme.text }}>
                {propias.length ? "Ver condiciones en su web" : "Ver su web"}
              </a>
            );
            return propias.length ? (
              <details key={c} style={{ marginTop: 10, fontSize: 14, lineHeight: 1.4 }}>
                <summary style={{ cursor: "pointer" }}>{titulo}</summary>
                {propias.map(p => <Promo key={p.id} promo={p} theme={theme} />)}
                {enlace}
              </details>
            ) : (
              <div key={c} style={{ marginTop: 10, fontSize: 14, lineHeight: 1.4 }}>{titulo} · {enlace}</div>
            );
          })}
        </>
      )}
    </section>
  );
}
