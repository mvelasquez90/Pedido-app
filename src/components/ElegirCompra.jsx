import { useState } from "react";
import estilos from "./Detalle.module.css";
import Icono from "./Icono";

const COMPRAS = [
  { id: "web", icono: "web", nombre: "Compra web" },
  { id: "presencial", icono: "local", nombre: "Compra presencial" }
];

// Una vez elegida se muestra solo esa, para no cambiarla sin querer.
export default function ElegirCompra({ compra, elegir }) {
  const [cambiando, setCambiando] = useState(false);
  const elegida = COMPRAS.find(c => c.id === compra);

  if (elegida && !cambiando) {
    return (
      <section data-guia="compra" aria-label="Cómo comprás" className={estilos.compraElegida}>
        <Icono nombre={elegida.icono} />
        <b className={estilos.crece}>{elegida.nombre}</b>
        <button className={estilos.enlace} aria-label="Cambiar cómo comprás" onClick={() => setCambiando(true)}>Cambiar</button>
      </section>
    );
  }

  return (
    <section data-guia="compra" aria-label="Cómo preferís comprar" style={{ marginBottom: 14 }}>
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
