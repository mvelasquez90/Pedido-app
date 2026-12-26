import { useEffect, useState } from "react";
import {
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup
} from "firebase/auth";
import { auth } from "../services/firebase";

const MENSAJES = {
  "auth/popup-blocked": "El navegador bloqueó la ventana de Google. Permití las ventanas emergentes y probá de nuevo.",
  "auth/unauthorized-domain": "Este dominio no está autorizado en Firebase Authentication.",
  "auth/operation-not-allowed": "El ingreso con Google no está activado en Firebase.",
  "auth/network-request-failed": "No hay conexión. Revisá internet y probá de nuevo."
};

const CANCELADO = ["auth/popup-closed-by-user", "auth/cancelled-popup-request"];

// Muestra la app solo con sesión iniciada. Quién puede ver los datos lo deciden
// las reglas de Firestore, no este componente.
export default function Acceso({ children }) {
  const [usuario, setUsuario] = useState(undefined); // undefined = verificando
  const [error, setError] = useState("");
  const [ingresando, setIngresando] = useState(false);

  useEffect(() => onAuthStateChanged(auth, setUsuario), []);

  async function ingresar() {
    setError("");
    setIngresando(true);

    try {
      const proveedor = new GoogleAuthProvider();
      proveedor.setCustomParameters({ prompt: "select_account" });
      await signInWithPopup(auth, proveedor);
    } catch (err) {
      if (!CANCELADO.includes(err.code)) {
        console.error(err);
        setError(MENSAJES[err.code] || "No se pudo iniciar sesión. Probá de nuevo.");
      }
    } finally {
      setIngresando(false);
    }
  }

  if (usuario) return children(usuario);

  const oscuro = localStorage.getItem("darkMode") === "true";

  return (
    <div style={{
      minHeight: "100vh",
      display: "flex",
      flexDirection: "column",
      alignItems: "center",
      justifyContent: "center",
      gap: 16,
      padding: 20,
      boxSizing: "border-box",
      textAlign: "center",
      fontFamily: "Arial",
      background: oscuro ? "#121212" : "#ffffff",
      color: oscuro ? "#ffffff" : "#000000"
    }}>
      <img src="/favicon.svg" alt="" width={96} height={96} />
      <h2 style={{ margin: 0, color: "inherit" }}>Pedido App</h2>

      {usuario === undefined ? (
        <p>Cargando...</p>
      ) : (
        <>
          <button
            onClick={ingresar}
            disabled={ingresando}
            style={{
              padding: "12px 20px",
              borderRadius: 12,
              border: "none",
              background: "#17693f",
              color: "white",
              fontSize: 15,
              fontWeight: 600,
              cursor: ingresando ? "default" : "pointer",
              opacity: ingresando ? 0.6 : 1
            }}
          >
            {ingresando ? "Ingresando..." : "Ingresar con Google"}
          </button>

          {error && <p role="alert" style={{ color: "#b8321f" }}>{error}</p>}
        </>
      )}
    </div>
  );
}
