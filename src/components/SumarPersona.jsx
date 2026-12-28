import { useEffect, useState } from "react";
import toast from "react-hot-toast";
import { anularCodigo, crearCodigo, escucharCodigo } from "../services/invitaciones";
import { borrarNombrePorCodigo, guardarNombrePorCodigo } from "../services/personas";
import { esAdministrador } from "../services/rutas";
import { ENSAYO } from "../utils/bienvenida";
import { mostrarCodigo } from "../utils/correos";
import estilos from "./Detalle.module.css";

function enviarPorWhatsApp(texto) {
  window.open(`https://wa.me/?text=${encodeURIComponent(texto)}`);
}

// WhatsApp abre un mensaje por vez: el código va en otro, solo, para poder copiarlo.
const invitacion = () => `¡Hola! Te sumo a mi hogar en la app de compras. Entrá a ${window.location.origin} con tu cuenta de Google y escribí el código que te mando aparte. Sirve una sola vez y vence en 24 horas.`;

const cuando = fecha => fecha.toLocaleString("es-AR", { weekday: "long", hour: "2-digit", minute: "2-digit", hour12: false });

// Suma a alguien al hogar con un código. Lo usan Mi hogar y la bienvenida (`breve`).
export default function SumarPersona({ correoPropio, breve }) {
  const [nombre, setNombre] = useState("");
  const [codigo, setCodigo] = useState(ENSAYO ? null : undefined); // undefined = cargando; null = no hay
  const [fallo, setFallo] = useState(false);
  const [ocupado, setOcupado] = useState(false);

  useEffect(() => (ENSAYO ? undefined : escucharCodigo(correoPropio, setCodigo, error => {
    console.error(error);
    setFallo(true);
  })), [correoPropio]);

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
    if (ENSAYO) return setCodigo({ codigo: "ENSAYO22", vence: new Date(Date.now() + 86400000) });
    const nuevo = await crearCodigo(correoPropio);
    // ✅ si falla, el código sirve igual: a la persona se le pregunta el nombre al entrar
    await guardarNombrePorCodigo(nuevo, nombre.trim()).catch(error => console.error(error));
    setNombre("");
  }

  async function anular() {
    if (ENSAYO) return setCodigo(null);
    await anularCodigo(codigo.codigo);
    await borrarNombrePorCodigo(codigo.codigo).catch(error => console.error(error));
  }

  return (
    <section data-guia="sumar" className={estilos.tarjeta}>
      <h2>Sumar a alguien</h2>
      <p className={estilos.texto}>
        La persona que sumes va a compartir tu hogar: <b>va a ver y poder cambiar tu lista, tu historial, tus marcas y tus opciones</b>.
      </p>
      {!breve && (
        <p className={estilos.texto}>
          {esAdministrador()
            ? "Para que arme un hogar aparte, usá \"Invitar personas\"."
            : "Por ahora no se puede invitar a alguien para que arme un hogar aparte."}
        </p>
      )}
      {fallo ? (
        <p role="alert" className={estilos.error}>No se pudo cargar. Revisá la conexión.</p>
      ) : codigo === undefined ? (
        <p className={estilos.texto}>Cargando...</p>
      ) : codigo ? (
        <>
          <p style={{ margin: "12px 0 4px", fontSize: 28, fontWeight: 700, letterSpacing: 2, textAlign: "center" }}>{mostrarCodigo(codigo.codigo)}</p>
          <p className={estilos.texto} style={{ textAlign: "center" }}>Sirve para una sola persona. Vence el {cuando(codigo.vence)}.</p>
          <ol className={estilos.texto} style={{ margin: "14px 0", paddingLeft: 20, display: "grid", gap: 6 }}>
            <li>Tocá <b>Enviar invitación</b> y elegí a la persona en WhatsApp. Le llega el enlace para entrar a la app.</li>
            <li>Volvé acá y tocá <b>Enviar código</b>. Le llega solo el código, en otro mensaje, para que lo pueda copiar más fácil.</li>
          </ol>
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
  );
}
