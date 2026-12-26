import { useState } from "react";
import { buscarCodigo, unirse } from "../services/invitaciones";
import { limpiarCodigo, mostrarCodigo } from "../utils/correos";
import estilos from "./Pantalla.module.css";

// Para una cuenta sin acceso: con el código que le pasaron, se suma a ese hogar.
export default function UnirseConCodigo({ correo }) {
  const [codigo, setCodigo] = useState("");
  const [invitacion, setInvitacion] = useState(null);
  const [error, setError] = useState("");
  const [ocupado, setOcupado] = useState(false);

  async function confirmar(e) {
    e.preventDefault();
    setError("");
    setOcupado(true);
    try {
      if (invitacion) {
        await unirse(correo, invitacion);
        // ✅ la app vuelve a empezar, ya con el hogar que corresponde
        window.location.reload();
        return;
      }
      const encontrada = await buscarCodigo(codigo);
      if (encontrada) setInvitacion(encontrada);
      else setError("Ese código no existe, ya se usó o venció. Pedí uno nuevo.");
    } catch (err) {
      console.error(err);
      setInvitacion(null);
      setError(err.code === "permission-denied"
        ? "Ese código ya no sirve. Pedí uno nuevo."
        : "No se pudo comprobar el código. Revisá la conexión.");
    }
    setOcupado(false);
  }

  return (
    <form onSubmit={confirmar} style={{ width: "100%", maxWidth: 340, display: "grid", gap: 14, margin: "12px 0", lineHeight: 1.4 }}>
      {invitacion ? (
        <p>Te vas a sumar a <b>{invitacion.nombre}</b>. Vas a compartir la lista, el historial, las marcas y las opciones con las personas de ese hogar.</p>
      ) : (
        <>
          <p>¿Te pasaron un código para sumarte a un hogar?</p>
          <input
            className={estilos.campo}
            autoCapitalize="characters"
            autoComplete="off"
            placeholder="ABCD-EFGH"
            aria-label="Código para sumarte a un hogar"
            value={codigo.length > 4 ? mostrarCodigo(codigo) : codigo}
            onChange={e => { setCodigo(limpiarCodigo(e.target.value)); setError(""); }}
          />
        </>
      )}
      {error && <p role="alert">{error}</p>}
      <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
        {invitacion && <button type="button" className={estilos.contorno} disabled={ocupado} onClick={() => setInvitacion(null)}>Cancelar</button>}
        <button className={estilos.lleno} disabled={ocupado || codigo.length < 8}>
          {invitacion ? "Sumarme" : "Continuar"}
        </button>
      </div>
    </form>
  );
}
