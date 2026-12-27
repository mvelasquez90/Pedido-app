import { useEffect, useState } from "react";
import { escucharPagados, escucharRegistros } from "../services/registro";
import { nombreMes } from "../utils/fecha";
import { pesos } from "../utils/formato";
import { SUPERMERCADOS } from "../utils/opciones";
import { variacionEntre, variacionMensual, variacionPagada } from "../utils/variacion";
import ancho from "./Ancho.module.css";
import SearchBar from "./SearchBar";
import { normalizarNombre } from "../utils/similares";
import estilos from "./Detalle.module.css";
import pantalla from "./Pantalla.module.css";

const POR_PAGINA = 20;
// Con menos productos en común, el cambio de un mes a otro no dice nada.
const MINIMO_POR_MES = 5;

const mesYAnio = mes => {
  const [anio, numero] = mes.split("-");
  return `${nombreMes(Number(numero))} ${anio}`;
};

function porcentaje(valor) {
  const redondeado = Math.round(valor * 10) / 10;
  return `${redondeado > 0 ? "+" : ""}${redondeado.toLocaleString("es-AR")}%`;
}

const color = valor => ({ flex: "none", fontWeight: 700, color: Math.abs(valor) < 0.05 ? "var(--gris)" : valor > 0 ? "var(--rojo)" : "var(--verde)" });

// Cuánto cambió el precio de lo que compra el hogar, en el período que se elija.
export default function Variacion() {
  const [deLista, setDeLista] = useState(null);
  const [pagados, setPagados] = useState(null);
  const [elegida, setElegida] = useState(null);
  const [fallo, setFallo] = useState(false);
  const [periodo, setPeriodo] = useState({});
  const [texto, setTexto] = useState("");
  const [visibles, setVisibles] = useState(POR_PAGINA);

  useEffect(() => escucharRegistros(setDeLista, () => setFallo(true)), []);
  // ✅ son aparte: si no se pueden leer, quedan los precios de lista
  useEffect(() => escucharPagados(setPagados, () => setPagados([])), []);

  // ✅ nunca se mezclan: lo pagado ya tiene ofertas, y contra el de lista parecería un aumento
  const hayPagados = pagados?.length > 1;
  const pagado = hayPagados && (elegida ? elegida === "pagado" : !(deLista?.length > 1));
  const registros = pagado ? pagados : deLista;

  function cambiarVista(cual) {
    setElegida(cual);
    setPeriodo({});
    setVisibles(POR_PAGINA);
  }

  const contenido = () => {
    if (fallo) return <p role="alert" className={estilos.error}>No se pudieron cargar los precios. Revisá la conexión y volvé a entrar.</p>;
    if (!deLista || !pagados) return <p className={`${estilos.texto} ${estilos.centrado}`}>Cargando...</p>;
    if (registros.length < 2) {
      return (
        <div className={estilos.tarjeta}>
          <h2>{registros.length ? `Empezamos en ${mesYAnio(registros[0].mes)}` : "Todavía no hay precios guardados"}</h2>
          <p className={estilos.texto}>
            {registros.length
              ? `Ya guardamos el precio de ${Object.keys(registros[0].precios).length} productos que comprás. El mes que viene vas a ver cuánto cambió cada uno.`
              : "Se guardan solos, una vez por mes, los de los productos que comprás. Agregá algunos al carrito y guardalo en el historial para empezar."}
          </p>
        </div>
      );
    }

    const meses = registros.map(r => r.mes);
    const hasta = meses.includes(periodo.hasta) ? periodo.hasta : meses.at(-1);
    const desde = periodo.desde < hasta && meses.includes(periodo.desde) ? periodo.desde : meses.filter(m => m < hasta).at(0);
    const elegidos = registros.filter(r => r.mes >= desde && r.mes <= hasta);
    const { productos, porcentaje: total, comparados, meses: puntas } = pagado
      ? variacionPagada(elegidos)
      : variacionEntre(elegidos[0], elegidos.at(-1));
    const buscado = normalizarNombre(texto);
    const hallados = productos.filter(p => normalizarNombre(p.nombre).includes(buscado));
    const elegir = (cual, opciones, valor) => (
      <label className={estilos.texto} style={{ flex: 1 }}>
        {cual === "desde" ? "Desde" : "Hasta"}
        <select value={valor} onChange={e => { setPeriodo({ desde, hasta, [cual]: e.target.value }); setVisibles(POR_PAGINA); }} className={estilos.campo}>
          {opciones.map(m => <option key={m} value={m}>{mesYAnio(m)}</option>)}
        </select>
      </label>
    );

    return (
      <>
        <div data-guia="periodo" style={{ display: "flex", gap: 10 }}>
          {elegir("desde", meses.slice(0, -1), desde)}
          {elegir("hasta", meses.filter(m => m > desde), hasta)}
        </div>
        {!productos.length ? (
          <p className={`${estilos.texto} ${estilos.centrado}`}>
            {pagado ? "No hay ningún producto comprado dos veces en ese período." : "No hay ningún producto con precio en los dos meses."}
          </p>
        ) : (
          <div className={ancho.mitades}>
            <div>
            {total !== null && (
              <section data-guia="cambio" className={estilos.total}>
                En ese período, {pagado ? "lo que pagás" : "lo que comprás"} cambió
                <b>{porcentaje(total)}</b>
                {!pagado
                  ? `Llevando uno de cada uno de los ${productos.length} productos que tienen precio en los dos meses.`
                  : `Llevando uno de cada uno de los ${comparados} productos que compraste ${puntas === 1 ? "el primer mes y también el último" : `en los primeros ${puntas} meses y también en los últimos ${puntas}`}.`}
              </section>
            )}
            <section className={estilos.tarjeta}>
              <h2>Mes a mes</h2>
              {pagado && <p className={estilos.texto}>Sube y baja también por las ofertas de cada compra.</p>}
              {variacionMensual(elegidos).map(m => (
                <div key={m.mes} className={estilos.renglon}>
                  <span className={estilos.crece}>{mesYAnio(m.mes)}<small>Contra {mesYAnio(m.desde)} · {m.cantidad} {m.cantidad === 1 ? "producto" : "productos"}</small></span>
                  {m.porcentaje === null || (pagado && m.cantidad < MINIMO_POR_MES)
                    ? <span style={color(0)}>{m.cantidad ? "Pocos datos" : "Sin datos"}</span>
                    : <span style={color(m.porcentaje)}>{porcentaje(m.porcentaje)}</span>}
                </div>
              )).reverse()}
            </section>
            </div>
            <section data-guia="por-producto" className={estilos.tarjeta}>
              <h2>Producto por producto</h2>
              <p className={estilos.texto} style={{ marginBottom: 10 }}>
                Del que más subió al que más bajó.{pagado && " Cada uno, de la primera a la última vez que lo compraste en ese período, en el mismo supermercado."}
              </p>
              <SearchBar value={texto} onChange={t => { setTexto(t); setVisibles(POR_PAGINA); }} />
              {hallados.slice(0, visibles).map(p => (
                <div key={p.ean} className={estilos.renglon}>
                  <span className={estilos.crece}>{p.nombre}<small>
                    {pesos(p.desde)} → {pesos(p.hasta)}
                    {pagado && <><br />{SUPERMERCADOS[p.cadena]} · {mesYAnio(p.mesDesde)} a {mesYAnio(p.mesHasta)}</>}
                  </small></span>
                  <span style={color(p.porcentaje)}>{porcentaje(p.porcentaje)}</span>
                </div>
              ))}
              {!hallados.length && <p className={estilos.texto}>Ninguno con ese nombre.</p>}
              {hallados.length > visibles && (
                <button className={`${estilos.boton} ${estilos.ancho}`} onClick={() => setVisibles(v => v + POR_PAGINA)}>Ver más ({hallados.length - visibles})</button>
              )}
            </section>
          </div>
        )}
      </>
    );
  };

  return (
    <div className={estilos.pantalla}>
      <h1 className={pantalla.titulo}>Cómo cambiaron los precios</h1>
      <p className={estilos.texto} style={{ marginBottom: 12 }}>
        Son los productos que comprás, con la misma marca y tamaño. {pagado
          ? "Se compara lo que pagaste por cada uno, con los descuentos de ese día, según los correos de los supermercados."
          : "Se compara el precio de lista, sin ofertas, en los supermercados que usás."}
      </p>
      {hayPagados && (
        <div data-guia="vista-precios" className={estilos.filtros}>
          {[["pagado", "Lo que pagaste"], ["lista", "Precio de lista"]].map(([cual, nombre]) => (
            <button key={cual} aria-pressed={pagado === (cual === "pagado")} onClick={() => cambiarVista(cual)} className={estilos.boton}>
              {nombre}
            </button>
          ))}
        </div>
      )}
      {contenido()}
    </div>
  );
}
