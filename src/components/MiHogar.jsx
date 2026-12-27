import { useEffect, useState } from "react";
import toast from "react-hot-toast";
import { quitarAcceso } from "../services/hogares";
import { anularCodigo, crearCodigo, escucharCodigo, escucharMiHogar } from "../services/invitaciones";
import { borrarNombrePorCodigo, guardarNombrePorCodigo } from "../services/personas";
import { esAdministrador } from "../services/rutas";
import { mostrarCodigo } from "../utils/correos";
import estilos from "./Detalle.module.css";
import NombrePersona from "./NombrePersona";
import pantalla from "./Pantalla.module.css";

function enviarPorWhatsApp(texto) {
  window.open(`https://wa.me/?text=${encodeURIComponent(texto)}`);
}

// WhatsApp abre un mensaje por vez: el código va en otro, solo, para poder copiarlo.
const invitacion = () => `¡Hola! Te sumo a mi hogar en la app de compras. Entrá a ${window.location.origin} con tu cuenta de Google y escribí el código que te mando aparte. Sirve una sola vez y vence en 24 horas.`;

const cuando = fecha => fecha.toLocaleString("es-AR", { weekday: "long", hour: "2-digit", minute: "2-digit", hour12: false });

// Solo para quien creó el hogar: suma personas con un código y ve quiénes lo comparten.
export default function MiHogar({ correoPropio, nombres }) {
  const [nombre, setNombre] = useState("");
  const [editando, setEditando] = useState(null);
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

  async function generar() {
    const nuevo = await crearCodigo(correoPropio);
    // ✅ si falla, el código sirve igual: a la persona se le pregunta el nombre al entrar
    await guardarNombrePorCodigo(nuevo, nombre.trim()).catch(error => console.error(error));
    setNombre("");
  }

  async function anular() {
    await anularCodigo(codigo.codigo);
    await borrarNombrePorCodigo(codigo.codigo).catch(error => console.error(error));
  }

  function quitar(correo) {
    if (!confirm(`¿Quitar a ${nombres[correo] || correo} de tu hogar? Va a dejar de ver la lista y no va a poder entrar a la app.`)) return;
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
          <section data-guia="sumar" className={estilos.tarjeta}>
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
                  <button className={estilos.boton} disabled={ocupado} onClick={() => hacer(anular, "No se pudo anular")}>Anular</button>
                </div>
              </>
            ) : (
              <div className={estilos.grupo}>
                <label className={estilos.texto} style={{ flex: "1 1 100%" }}>
                  Nombre de la persona
                  <input value={nombre} onChange={e => setNombre(e.target.value)} maxLength={30} className={estilos.campo} />
                </label>
                <button className={estilos.principal} disabled={ocupado || !nombre.trim()} onClick={() => hacer(generar, "No se pudo generar el código. Revisá la conexión")}>
                  Generar código
                </button>
              </div>
            )}
          </section>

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
