import { useEffect, useState } from "react";
import toast from "react-hot-toast";
import { quitarAcceso } from "../services/hogares";
import { anularCodigo, crearCodigo, escucharCodigo, escucharMiHogar } from "../services/invitaciones";
import { esAdministrador } from "../services/rutas";
import { mostrarCodigo } from "../utils/correos";
import estilos from "./Detalle.module.css";
import pantalla from "./Pantalla.module.css";

function enviarPorWhatsApp(texto) {
  window.open(`https://wa.me/?text=${encodeURIComponent(texto)}`);
}

// WhatsApp abre un mensaje por vez: el código va en otro, solo, para poder copiarlo.
const invitacion = () => `¡Hola! Te sumo a mi hogar en la app de compras. Entrá a ${window.location.origin} con tu cuenta de Google y escribí el código que te mando aparte. Sirve una sola vez y vence en 24 horas.`;

const cuando = fecha => fecha.toLocaleString("es-AR", { weekday: "long", hour: "2-digit", minute: "2-digit", hour12: false });

// Solo para quien creó el hogar: suma personas con un código y ve quiénes lo comparten.
export default function MiHogar({ correoPropio }) {
  const [codigo, setCodigo] = useState(undefined); // undefined = cargando; null = no hay
  const [personas, setPersonas] = useState(null);
  const [fallo, setFallo] = useState(false);
  const [ocupado, setOcupado] = useState(false);

  useEffect(() => {
    const alFallar = error => {
      console.error(error);
      setFallo(true);
    };
    const cortes = [escucharCodigo(correoPropio, setCodigo, alFallar), escucharMiHogar(setPersonas, alFallar)];
    return () => cortes.forEach(cortar => cortar());
  }, [correoPropio]);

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
    if (!confirm(`¿Quitar a ${correo} de tu hogar? Va a dejar de ver la lista y no va a poder entrar a la app.`)) return;
    hacer(() => quitarAcceso(correo), "No se pudo quitar");
  }

  return (
    <div className={estilos.pantalla}>
      <h1 className={pantalla.titulo}>Mi hogar</h1>
      {fallo ? (
        <p role="alert" className={estilos.error}>No se pudo cargar tu hogar. Revisá la conexión y volvé a entrar.</p>
      ) : codigo === undefined || !personas ? (
        <p className={`${estilos.texto} ${estilos.centrado}`}>Cargando...</p>
      ) : (
        <>
          <section className={estilos.tarjeta}>
            <h2>Sumar a alguien</h2>
            <p className={estilos.texto}>
              La persona que sumes va a compartir tu hogar: <b>va a ver y poder cambiar tu lista, tu historial, tus marcas y tus opciones</b>.
            </p>
            <p className={estilos.texto}>
              {esAdministrador()
                ? "Para que arme un hogar aparte, usá \"Invitar personas\"."
                : "Por ahora no se puede invitar a alguien para que arme un hogar aparte."}
            </p>
            {codigo ? (
              <>
                <p style={{ margin: "12px 0 4px", fontSize: 28, fontWeight: 700, letterSpacing: 2, textAlign: "center" }}>{mostrarCodigo(codigo.codigo)}</p>
                <p className={`${estilos.texto} ${estilos.centrado}`}>Sirve para una sola persona. Vence el {cuando(codigo.vence)}. Se manda por WhatsApp en dos mensajes, para que sea fácil copiar el código.</p>
                <div className={estilos.grupo}>
                  <button className={estilos.principal} onClick={() => enviarPorWhatsApp(invitacion())}>1. Enviar invitación</button>
                  <button className={estilos.principal} onClick={() => enviarPorWhatsApp(mostrarCodigo(codigo.codigo))}>2. Enviar código</button>
                  <button className={estilos.boton} disabled={ocupado} onClick={() => hacer(() => anularCodigo(codigo.codigo), "No se pudo anular")}>Anular</button>
                </div>
              </>
            ) : (
              <div className={estilos.grupo}>
                <button className={estilos.principal} disabled={ocupado} onClick={() => hacer(() => crearCodigo(correoPropio), "No se pudo generar el código. Revisá la conexión")}>
                  Generar código
                </button>
              </div>
            )}
          </section>

          <section className={estilos.tarjeta}>
            <h2>Comparten este hogar ({personas.length})</h2>
            {personas.map(p => {
              const yo = p.correo === correoPropio.toLowerCase();
              return (
                <div key={p.correo} className={`${estilos.linea} ${estilos.separado}`}>
                  <b style={{ overflowWrap: "anywhere" }}>{p.correo}</b>
                  {yo ? <div className={estilos.texto}>Vos</div> : (
                    <div className={estilos.grupo}>
                      <button className={estilos.boton} disabled={ocupado} onClick={() => quitar(p.correo)} aria-label={`Quitar a ${p.correo}`}>Quitar</button>
                    </div>
                  )}
                </div>
              );
            })}
          </section>
        </>
      )}
    </div>
  );
}
