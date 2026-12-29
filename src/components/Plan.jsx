import { describirPromo } from "../utils/bancos";
import { cuantoLleva, nombreDe } from "../utils/carrito";
import { cuantos, juntar, pesos } from "../utils/formato";
import { EN_LOCAL } from "../utils/opciones";
import { programaUsado } from "../utils/tenencias";
import SiTuvieras from "./SiTuvieras";
import estilos from "./Detalle.module.css";

// Una forma de comprar todo: en qué supermercados, cuánto sale y qué falta.
// `ahorrarCon(lugar)`: cuánto se ahorraría con el programa de socios de ese supermercado.
// `aIgualTamano`: el ahorro si en todos se llevara el mismo tamaño, cuando no es igual al de los totales.
export default function Plan({ plan, elegido, elegir, etiqueta, ahorro, aIgualTamano, pocos = [], programas, ahorrarCon }) {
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
      {aIgualTamano > 0 && <div className={estilos.texto}>Hay paquetes de otro tamaño: llevando lo mismo, ahorrás {pesos(aIgualTamano)}</div>}
      {faltan.length > 0 && <div className={estilos.error} style={{ marginTop: 0 }}>Le {faltan.length === 1 ? "falta 1 producto: el total no lo incluye" : `faltan ${faltan.length} productos: el total no los incluye`}</div>}
      {lugares.map(l => (lugares.length > 1 || l.promo || programaUsado(l.compras, programas) || ahorrarCon(l)) && (
        <div key={l.cadena} className={estilos.texto}>
          {lugares.length > 1 && <><b>{EN_LOCAL[l.cadena]}</b>: {cuantos(l.compras.length)}, {pesos(l.total)}. </>}
          {l.promo && `${describirPromo(l.promo)}. `}
          {programaUsado(l.compras, programas) && `Precios con ${programaUsado(l.compras, programas)}.`}
          <SiTuvieras ahorro={ahorrarCon(l)} />
        </div>
      ))}
      {elegido && (
        <details className={estilos.plegable} open={lugares.length > 1}>
          <summary><b>Qué comprar{lugares.length > 1 && " en cada uno"}</b></summary>
          {lugares.map(l => (
            <div key={l.cadena} className={estilos.separado}>
              {lugares.length > 1 && <h3>{EN_LOCAL[l.cadena]}</h3>}
              {l.compras.map(c => (
                <div key={c.clave || c.ean} className={`${estilos.texto} ${estilos.extremos}`} style={{ padding: "4px 0" }}>
                  <span>{nombreDe(c.producto)} x{cuantoLleva({ cantidad: c.cantidad, kilos: c.producto.porPeso && c.pieza })}{(c.promo || c.plus?.verificado) && " · en oferta"}</span>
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
