import { useEffect, useState } from "react";
import toast from "react-hot-toast";
import { borrarTenencia } from "../services/hogar";
import { escucharInvitados, invitar, quitarAcceso } from "../services/hogares";
import { guardarNombre } from "../services/personas";
import { esMiHogar } from "../services/rutas";
import { revisarGmail } from "../utils/correos";
import { agruparPorHogar } from "../utils/personas";
import estilos from "./Detalle.module.css";
import pantalla from "./Pantalla.module.css";

// ✅ el nombre de los otros hogares no se puede leer: se los reconoce por quien los armó
function tituloDe({ tipo, creador }) {
  if (tipo === "mio") return "Tu hogar";
  if (tipo === "pendiente") return "Con invitación";
  return creador ? `Hogar de ${creador}` : "Otro hogar";
}

function detalleDe({ correo, admin, codigo }, { creador }) {
  if (admin) return "Administrador de la app";
  if (codigo) return "Se sumó con un código";
  return correo === creador ? "Armó este hogar" : null;
}

function avisarPorWhatsApp(correo) {
  const texto = `¡Hola! Te invité a la app de compras. Entrá a ${window.location.origin} y tocá "Ingresar con Google" con la cuenta ${correo}.`;
  window.open(`https://wa.me/?text=${encodeURIComponent(texto)}`);
}

// Solo para el administrador de la app: quién puede entrar. Las reglas de Firestore son las
// que lo hacen cumplir; esta pantalla no muestra datos de otros hogares.
export default function Personas({ correoPropio, nombres }) {
  const [nombre, setNombre] = useState("");
  const [personas, setPersonas] = useState(null);
  const [fallo, setFallo] = useState(false);
  const [correo, setCorreo] = useState("");
  const [destino, setDestino] = useState("nuevo");
  const [guardando, setGuardando] = useState(false);

  useEffect(() => escucharInvitados(setPersonas, () => setFallo(true)), []);

  async function agregar(e) {
    e.preventDefault();
    const { limpio, problema } = revisarGmail(correo);
    if (problema) {
      toast.error(problema);
      return;
    }
    if (personas.some(p => p.correo === limpio)) {
      toast.error("Esa cuenta ya está invitada");
      return;
    }

    setGuardando(true);
    try {
      await invitar(limpio, destino === "mio");
      // ✅ si falla, puede entrar igual: se le pregunta a la persona
      if (destino === "mio") await guardarNombre(limpio, nombre.trim()).catch(error => console.error(error));
      setNombre("");
      setCorreo("");
      setDestino("nuevo");
      toast.success("Listo, ya puede entrar. Avisale por WhatsApp");
    } catch (error) {
      console.error(error);
      toast.error("No se pudo invitar. Revisá la conexión y probá de nuevo");
    }
    setGuardando(false);
  }

  async function quitar(persona) {
    const aviso = persona.hogar && !esMiHogar(persona.hogar)
      ? " Su hogar no se borra, pero si la volvés a invitar va a armar uno nuevo."
      : "";
    if (!confirm(`¿Quitarle el acceso a ${persona.correo}?${aviso}`)) return;
    try {
      await quitarAcceso(persona.correo);
      if (esMiHogar(persona.hogar)) await borrarTenencia(persona.correo);
      toast.success("Ya no puede entrar");
    } catch (error) {
      console.error(error);
      toast.error("No se pudo quitar el acceso");
    }
  }

  return (
    <div className={estilos.pantalla}>
      <h1 className={pantalla.titulo}>Invitar personas</h1>
      {fallo ? (
        <p role="alert" className={estilos.error}>No se pudo cargar quién tiene acceso. Revisá la conexión y volvé a entrar.</p>
      ) : !personas ? (
        <p className={`${estilos.texto} ${estilos.centrado}`}>Cargando...</p>
      ) : (
        <>
          <form onSubmit={agregar} className={estilos.tarjeta}>
            <h2>Nueva invitación</h2>
            <label className={estilos.texto}>
              Correo de Gmail
              <input
                type="email"
                inputMode="email"
                autoCapitalize="none"
                autoComplete="off"
                placeholder="nombre@gmail.com"
                value={correo}
                onChange={e => setCorreo(e.target.value)}
                className={estilos.campo}
              />
            </label>
            <label className={estilos.casilla}>
              <input type="radio" name="destino" checked={destino === "nuevo"} onChange={() => setDestino("nuevo")} />
              <span>Arma su propio hogar<small>No ve tu lista, tus marcas ni tu historial.</small></span>
            </label>
            <label className={estilos.casilla}>
              <input type="radio" name="destino" checked={destino === "mio"} onChange={() => setDestino("mio")} />
              <span>Se suma a mi hogar<small>Comparte y puede cambiar tu lista, tus marcas y tu historial.</small></span>
            </label>
            {destino === "mio" ? (
              <label className={estilos.texto}>
                Nombre de la persona
                <input value={nombre} onChange={e => setNombre(e.target.value)} maxLength={30} className={estilos.campo} />
              </label>
            ) : (
              <p className={estilos.texto}>Su nombre lo escribe la persona, cuando arma su hogar.</p>
            )}
            <div className={estilos.grupo}>
              <button className={estilos.principal} disabled={!correo.trim() || (destino === "mio" && !nombre.trim()) || guardando}>
                {guardando ? "Invitando..." : "Invitar"}
              </button>
            </div>
          </form>

          <h2 className={pantalla.subtitulo}>Con acceso ({personas.length})</h2>
          {agruparPorHogar(personas, esMiHogar).map(grupo => (
            <section key={grupo.hogar} className={estilos.tarjeta}>
              <h2 style={{ overflowWrap: "anywhere" }}>{tituloDe(grupo)} ({grupo.personas.length})</h2>
              {grupo.tipo === "pendiente" && <p className={estilos.texto}>Todavía no armaron su hogar.</p>}
              {grupo.personas.map(p => (
                <div key={p.correo} className={`${estilos.linea} ${estilos.separado}`}>
                  <b style={{ overflowWrap: "anywhere" }}>{nombres[p.correo] ? `${nombres[p.correo]} · ` : ""}{p.correo}</b>
                  <div className={estilos.texto}>{detalleDe(p, grupo)}</div>
                  {p.correo !== correoPropio.toLowerCase() && (
                    <div className={estilos.grupo}>
                      {!p.admin && (
                        <button className={estilos.boton} onClick={() => avisarPorWhatsApp(p.correo)}>Avisar por WhatsApp</button>
                      )}
                      <button className={estilos.boton} onClick={() => quitar(p)} aria-label={`Quitar el acceso a ${p.correo}`}>Quitar</button>
                    </div>
                  )}
                </div>
              ))}
            </section>
          ))}
        </>
      )}
    </div>
  );
}
