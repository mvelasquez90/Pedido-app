import { useCallback, useEffect, useRef, useState } from "react";
import toast from "react-hot-toast";
import { GUIA, pasosDe } from "../data/guia";
import estilos from "./Paseo.module.css";

// Tiempo sin cambios en la pantalla antes de empezar: que ya esté todo cargado y nadie esté escribiendo.
const ESPERA = 1200;
const MARGEN = 6;
const AIRE = 16;

// Celular acostado: arriba o abajo no entra, así que la tarjeta va al costado.
const esBajo = () => window.innerHeight <= 500 && window.innerWidth >= 560;

const buscar = ancla => [...document.querySelectorAll(`[data-guia="${ancla}"]`)].find(e => e.getClientRects().length);

// Recorre lo que explica `data/guia.js` de una pantalla, resaltando cada parte. Se abre solo la primera vez.
// `pedido`: se pidió desde "Cómo se usa la app"; va entero, también lo que ahora no está en pantalla.
export default function Paseo({ pantalla, facil, guia: { vistas, apagada, marcarVistas, apagar }, pedido, terminarPedido }) {
  const [paseo, setPaseo] = useState(null); // { ids, pasos, indice }
  const [pospuesto, setPospuesto] = useState(false);

  // ✅ se fija cuando la pantalla deja de cambiar: hay partes que aparecen al buscar o elegir
  useEffect(() => {
    const datos = GUIA[pantalla];
    if (!datos || paseo || (!pedido && (apagada || pospuesto))) return;
    if (facil && datos.completo) return;
    let espera;

    const empezar = () => {
      if (document.querySelector("dialog[open]")) return;
      const etapas = datos.etapas.map(e => ({ ...e, pasos: pasosDe(e, facil) })).filter(e => e.pasos.length);
      if (pedido) {
        setPaseo({ ids: etapas.map(e => e.id), pasos: etapas.flatMap(e => e.pasos.map(p => ({ ...p, cuando: p.cuando || e.cuando }))), indice: 0 });
        return;
      }
      // ✅ todas las que ya se pueden ver van juntas, en un solo recorrido
      const listas = etapas.filter(e => !vistas.includes(e.id) && buscar((e.pasos.find(p => p.inicia) || e.pasos[0]).ancla));
      if (!listas.length) return;
      // ✅ cierra el teclado del celular, que taparía la explicación
      if (document.activeElement instanceof HTMLInputElement) document.activeElement.blur();
      setPaseo({ ids: listas.map(e => e.id), pasos: listas.flatMap(e => e.pasos.filter(p => buscar(p.ancla))), indice: 0 });
    };
    const esperar = () => {
      clearTimeout(espera);
      espera = setTimeout(empezar, pedido ? 500 : ESPERA);
    };

    const observador = new MutationObserver(esperar);
    observador.observe(document.body, { childList: true, subtree: true, characterData: true, attributes: true });
    esperar();
    return () => {
      observador.disconnect();
      clearTimeout(espera);
    };
  }, [pantalla, facil, vistas, apagada, pedido, paseo, pospuesto]);

  if (!paseo) return null;

  const cerrar = () => {
    setPaseo(null);
    if (pedido) terminarPedido();
  };

  return (
    <Pasos
      pasos={paseo.pasos}
      indice={paseo.indice}
      ir={indice => setPaseo(p => ({ ...p, indice }))}
      terminar={() => {
        marcarVistas(paseo.ids);
        cerrar();
      }}
      dejar={() => {
        if (!pedido) setPospuesto(true);
        cerrar();
      }}
      noMostrar={pedido ? null : () => {
        apagar(true);
        cerrar();
        toast("Listo, no te lo mostramos más. Lo encontrás en Más > Cómo se usa la app.", { duration: 6000 });
      }}
    />
  );
}

function Pasos({ pasos, indice, ir, terminar, dejar, noMostrar }) {
  const dialogo = useRef(null);
  const marco = useRef(null);
  const tarjeta = useRef(null);
  const { ancla, titulo, texto, cuando } = pasos[indice];
  const ultimo = indice === pasos.length - 1;
  const [falta, setFalta] = useState(false);

  useEffect(() => {
    if (!dialogo.current.open) dialogo.current.showModal();
  }, []);

  // Pone el marco sobre lo que se explica y la tarjeta en la mitad que queda libre.
  const ubicar = useCallback(() => {
    const parte = buscar(ancla);
    setFalta(!parte);
    if (!parte) {
      dialogo.current.dataset.lugar = "centro";
      return;
    }
    const { top, bottom, left, right, width } = parte.getBoundingClientRect();
    const alto = window.innerHeight;
    if (esBajo()) {
      const total = window.innerWidth;
      const aLaIzquierda = left + width / 2 > total / 2;
      dialogo.current.dataset.lugar = aLaIzquierda ? "izquierda" : "derecha";
      const anchoTarjeta = tarjeta.current.offsetWidth + AIRE * 2;
      const inicio = Math.max(aLaIzquierda ? anchoTarjeta : 2, left - MARGEN);
      const fin = Math.min(aLaIzquierda ? total - 2 : total - anchoTarjeta, right + MARGEN);
      const arribaDe = Math.max(2, top - MARGEN);
      Object.assign(marco.current.style, {
        top: `${arribaDe}px`, left: `${inicio}px`, width: `${Math.max(0, fin - inicio)}px`, height: `${Math.max(0, Math.min(alto - 2, bottom + MARGEN) - arribaDe)}px`
      });
      return;
    }
    const altoTarjeta = tarjeta.current.offsetHeight + AIRE * 2;
    const arriba = top > alto - altoTarjeta - 40;
    dialogo.current.dataset.lugar = arriba ? "arriba" : "abajo";
    // ✅ lo muy largo se corta donde empieza la tarjeta
    const desde = Math.max(arriba ? altoTarjeta : MARGEN, top - MARGEN);
    const hasta = Math.min(arriba ? alto - 2 : alto - altoTarjeta, bottom + MARGEN);
    Object.assign(marco.current.style, {
      top: `${desde}px`, left: `${left - MARGEN}px`, width: `${width + MARGEN * 2}px`, height: `${Math.max(0, hasta - desde)}px`
    });
  }, [ancla]);

  useEffect(() => {
    const parte = buscar(ancla);
    if (parte) window.scrollTo({ top: window.scrollY + parte.getBoundingClientRect().top - (esBajo() ? 20 : 90), behavior: "instant" });
    const cuadro = requestAnimationFrame(ubicar);
    tarjeta.current.focus({ preventScroll: true });
    window.addEventListener("resize", ubicar);
    window.addEventListener("scroll", ubicar, { passive: true });
    return () => {
      cancelAnimationFrame(cuadro);
      window.removeEventListener("resize", ubicar);
      window.removeEventListener("scroll", ubicar);
    };
  }, [ancla, ubicar]);

  return (
    <dialog
      ref={dialogo}
      className={estilos.paseo}
      aria-label="Cómo se usa esta pantalla"
      onCancel={e => {
        e.preventDefault();
        dejar();
      }}
    >
      <div ref={marco} className={estilos.marco} />
      <div ref={tarjeta} tabIndex={-1} className={estilos.tarjeta} aria-labelledby="paseo-titulo" aria-describedby="paseo-texto" role="group">
        {pasos.length > 1 && <div className={estilos.paso}>{indice + 1} de {pasos.length}</div>}
        <h2 id="paseo-titulo">{titulo}</h2>
        <p id="paseo-texto">{texto}{falta && cuando && <small>{cuando}</small>}</p>
        <div className={estilos.botones}>
          {indice > 0 && <button className={estilos.anterior} onClick={() => ir(indice - 1)}>Anterior</button>}
          <button className={estilos.siguiente} onClick={() => (ultimo ? terminar() : ir(indice + 1))}>{ultimo ? "Listo" : "Siguiente"}</button>
        </div>
        <div className={estilos.salir}>
          <button onClick={dejar}>{noMostrar ? "Ver después" : "Cerrar"}</button>
          {noMostrar && <button onClick={noMostrar}>No mostrar más</button>}
        </div>
      </div>
    </dialog>
  );
}
