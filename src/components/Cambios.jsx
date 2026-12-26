import { useEffect, useState } from "react";
import { escucharCambios } from "../services/cambios";
import { describirCambio, nombrePersona } from "../utils/cambios";
import estilos from "./Detalle.module.css";
import pantalla from "./Pantalla.module.css";

const POR_PAGINA = 40;

const cuando = fecha => fecha.toLocaleString("es-AR", { day: "numeric", month: "numeric", year: "numeric", hour: "2-digit", minute: "2-digit", hour12: false });

// Quién agregó, editó o borró productos y listas del hogar.
export default function Cambios({ nombres }) {
  const [cambios, setCambios] = useState(null);
  const [fallo, setFallo] = useState(false);
  const [visibles, setVisibles] = useState(POR_PAGINA);

  useEffect(() => escucharCambios(setCambios, () => setFallo(true)), []);

  return (
    <div className={estilos.pantalla}>
      <h1 className={pantalla.titulo}>Quién hizo cambios</h1>
      {fallo ? (
        <p role="alert" className={estilos.error}>No se pudieron cargar los cambios. Revisá la conexión y volvé a entrar.</p>
      ) : !cambios ? (
        <p className={`${estilos.texto} ${estilos.centrado}`}>Cargando...</p>
      ) : !cambios.length ? (
        <p className={estilos.texto}>Todavía no hay cambios anotados. Se anotan desde ahora: lo anterior no quedó registrado.</p>
      ) : (
        <section className={estilos.tarjeta}>
          {cambios.slice(0, visibles).map((c, i) => (
            <div key={i} className={`${estilos.linea} ${estilos.separado}`}>
              <div style={{ overflowWrap: "anywhere" }}><b>{nombrePersona(nombres, c.por)}</b> {describirCambio(c)}</div>
              <div className={estilos.texto}>{cuando(c.fecha)}</div>
            </div>
          ))}
          {cambios.length > visibles && (
            <button className={`${estilos.boton} ${estilos.ancho}`} onClick={() => setVisibles(v => v + POR_PAGINA)}>Ver más ({cambios.length - visibles})</button>
          )}
        </section>
      )}
    </div>
  );
}
