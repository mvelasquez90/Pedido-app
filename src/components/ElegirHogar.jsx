import { useCallback, useEffect, useState } from "react";
import { signOut } from "firebase/auth";
import { auth } from "../services/firebase";
import { buscarHogar, crearHogar } from "../services/hogares";
import { usarHogar } from "../services/rutas";
import estilos from "./ElegirHogar.module.css";
import pantalla from "./Pantalla.module.css";
import PrimerosPasos from "./PrimerosPasos";

// Muestra la app cuando se sabe qué datos usa la cuenta. Si está invitada y todavía no
// tiene hogar, primero lo crea.
export default function ElegirHogar({ usuario, children }) {
  const [hogar, setHogar] = useState(null);
  const [fallo, setFallo] = useState(false);
  const [nombre, setNombre] = useState("");
  const [creando, setCreando] = useState(false);

  const aplicar = useCallback(resultado => {
    // ✅ antes de mostrar la app: sus lecturas ya salen del hogar que corresponde
    usarHogar(resultado);
    setHogar(resultado);
  }, []);

  const buscar = useCallback(() => {
    buscarHogar(usuario).then(aplicar).catch(error => {
      console.error(error);
      setFallo(true);
    });
  }, [usuario, aplicar]);

  useEffect(buscar, [buscar]);

  async function crear(e) {
    e.preventDefault();
    setCreando(true);
    try {
      aplicar(await crearHogar(usuario, nombre.trim()));
    } catch (error) {
      console.error(error);
      setFallo(true);
    }
    setCreando(false);
  }

  const tema = localStorage.getItem("darkMode") === "true" ? "oscuro" : "claro";
  if (hogar?.sinOpciones && !fallo) {
    return (
      <main data-tema={tema} className={estilos.primeros}>
        <PrimerosPasos terminar={() => setHogar(h => ({ ...h, sinOpciones: false }))} />
      </main>
    );
  }
  if (hogar && hogar.tipo !== "nuevo" && !fallo) return children();

  return (
    <main data-tema={tema} className={estilos.pantalla}>
      {fallo ? (
        <>
          <h1 className={pantalla.titulo}>No pudimos abrir tu hogar</h1>
          <p>Revisá la conexión y probá de nuevo.</p>
          {/* ✅ se vuelve a preguntar todo: si se había llegado a crear, no se crea otro */}
          <button className={pantalla.lleno} onClick={() => { setFallo(false); setHogar(null); buscar(); }}>Reintentar</button>
        </>
      ) : !hogar ? (
        <p>Cargando...</p>
      ) : (
        <form onSubmit={crear} className={estilos.formulario}>
          <h1 className={pantalla.titulo}>Armá tu hogar</h1>
          <p>Va a tener su propia lista, sus marcas y su historial. Empieza con productos comunes, que podés cambiar.</p>
          <label>
            Nombre del hogar
            <input value={nombre} onChange={e => setNombre(e.target.value)} maxLength={40} placeholder="Por ejemplo: Casa" autoFocus />
          </label>
          <button className={pantalla.lleno} disabled={!nombre.trim() || creando}>
            {creando ? "Creando..." : "Crear hogar"}
          </button>
        </form>
      )}
      {(fallo || hogar) && (
        <button className={estilos.salir} onClick={() => signOut(auth)}>Entrar con otra cuenta</button>
      )}
    </main>
  );
}
