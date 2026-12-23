import { useEffect, useRef } from "react";
import estilos from "./Pantalla.module.css";

// Ventana que sube desde abajo. Se cierra con Escape, con "atrás" o tocando afuera,
// salvo que esté `ocupada`.
export default function Hoja({ titulo, cerrar, ocupada = false, children }) {
  const dialogo = useRef(null);

  useEffect(() => {
    if (!dialogo.current.open) dialogo.current.showModal();
    // ✅ sin esto, el foco va al primer campo y el teclado del celular taparía los botones
    dialogo.current.focus();
  }, []);

  return (
    <dialog
      ref={dialogo}
      tabIndex={-1}
      className={estilos.hoja}
      aria-label={titulo}
      onCancel={e => { if (ocupada) e.preventDefault(); }}
      onClose={cerrar}
      onClick={e => { if (e.target === dialogo.current && !ocupada) cerrar(); }}
    >
      <h2>{titulo}</h2>
      {children}
    </dialog>
  );
}
