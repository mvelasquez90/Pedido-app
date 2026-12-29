import { useEffect, useState } from "react";
import toast from "react-hot-toast";
import { borrarTenencia } from "../services/hogar";
import { quitarAcceso } from "../services/hogares";
import { escucharMiHogar } from "../services/invitaciones";
import estilos from "./Detalle.module.css";
import NombrePersona from "./NombrePersona";
import pantalla from "./Pantalla.module.css";
import SumarPersona from "./SumarPersona";

// Solo para quien creó el hogar: suma personas con un código y ve quiénes lo comparten.
export default function MiHogar({ correoPropio, nombres }) {
  const [editando, setEditando] = useState(null);
  const [personas, setPersonas] = useState(null);
  const [fallo, setFallo] = useState(false);
  const [ocupado, setOcupado] = useState(false);

  useEffect(() => {
    return escucharMiHogar(setPersonas, error => {
      console.error(error);
      setFallo(true);
    });
  }, []);

  async function hacer(accion, error) {
    setOcupado(true);
    try {
      await accion();
    } catch (e) {
      console.error(e);
      toast.error(error);
    }
    setOcupado(false);
  }

  function quitar(correo) {
    if (!confirm(`¿Quitar a ${nombres[correo] || correo} de tu hogar? Va a dejar de ver la lista y no va a poder entrar a la app.`)) return;
    hacer(async () => {
      await quitarAcceso(correo);
      await borrarTenencia(correo);
    }, "No se pudo quitar");
  }

  return (
    <div className={estilos.pantalla}>
      <h1 className={pantalla.titulo}>Mi hogar</h1>
      {fallo ? (
        <p role="alert" className={estilos.error}>No se pudo cargar tu hogar. Revisá la conexión y volvé a entrar.</p>
      ) : !personas ? (
        <p className={`${estilos.texto} ${estilos.centrado}`}>Cargando...</p>
      ) : (
        <>
          <SumarPersona correoPropio={correoPropio} />

          <section data-guia="personas" className={estilos.tarjeta}>
            <h2>Comparten este hogar ({personas.length})</h2>
            {personas.map(p => {
              const yo = p.correo === correoPropio.toLowerCase();
              return (
                <div key={p.correo} className={`${estilos.linea} ${estilos.separado}`}>
                  <b style={{ overflowWrap: "anywhere" }}>{nombres[p.correo] || p.correo}{yo && " (vos)"}</b>
                  {nombres[p.correo] && <div className={estilos.texto} style={{ overflowWrap: "anywhere" }}>{p.correo}</div>}
                  <div className={estilos.grupo}>
                    <button className={estilos.boton} onClick={() => setEditando(p.correo)} aria-label={`Cambiar el nombre de ${p.correo}`}>
                      {nombres[p.correo] ? "Cambiar nombre" : "Poner nombre"}
                    </button>
                    {!yo && <button className={estilos.boton} disabled={ocupado} onClick={() => quitar(p.correo)} aria-label={`Quitar a ${p.correo}`}>Quitar</button>}
                  </div>
                </div>
              );
            })}
          </section>
        </>
      )}
      {editando && (
        <NombrePersona correo={editando} inicial={nombres[editando] || ""} propio={editando === correoPropio.toLowerCase()} cerrar={() => setEditando(null)} />
      )}
    </div>
  );
}
