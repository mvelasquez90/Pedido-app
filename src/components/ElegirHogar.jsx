import { useCallback, useEffect, useState } from "react";
import { signOut } from "firebase/auth";
import { auth } from "../services/firebase";
import { buscarHogar, crearHogar } from "../services/hogares";
import { guardarNombre } from "../services/personas";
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
  const [persona, setPersona] = useState(() => (usuario.displayName || "").split(" ")[0]);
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
      const creado = await crearHogar(usuario, nombre.trim());
      usarHogar(creado);
      // ✅ si falla no se pierde el hogar: la app se lo vuelve a preguntar
      await guardarNombre(usuario.email, persona.trim()).catch(error => console.error(error));
      aplicar(creado);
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
  if (hogar && hogar.tipo !== "nuevo" && !hogar.copiado && !fallo) return children(hogar);
  const mudar = hogar?.admin;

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
      ) : hogar.copiado ? (
        <>
          <h1 className={pantalla.titulo}>Tus datos ya están en tu hogar</h1>
          <p>Se copiaron {hogar.copiado.productos} productos y {hogar.copiado.listas} listas, con las marcas, el historial y las opciones. Se compararon con los originales y coinciden.</p>
          <button className={pantalla.lleno} style={{ flex: "none", padding: "0 32px" }} onClick={() => setHogar(h => ({ ...h, copiado: null }))}>Entrar</button>
        </>
      ) : (
        <form onSubmit={crear} className={estilos.formulario}>
          <h1 className={pantalla.titulo}>{mudar ? "Pasá tus datos a tu hogar" : "Armá tu hogar"}</h1>
          <p>{mudar
            ? "Se copian tus productos, listas, marcas, historial y opciones. Los originales no se borran."
            : "Va a tener su propia lista, sus marcas y su historial. Empieza con productos comunes, que podés cambiar."}</p>
          <label>
            Tu nombre
            <input value={persona} onChange={e => setPersona(e.target.value)} maxLength={30} placeholder="Cómo te ven en tu hogar" />
          </label>
          <label>
            Nombre del hogar
            <input value={nombre} onChange={e => setNombre(e.target.value)} maxLength={40} placeholder="Por ejemplo: Casa" autoFocus />
          </label>
          <button className={pantalla.lleno} disabled={!nombre.trim() || !persona.trim() || creando}>
            {mudar ? (creando ? "Copiando..." : "Copiar mis datos") : (creando ? "Creando..." : "Crear hogar")}
          </button>
        </form>
      )}
      {(fallo || hogar) && (
        <button className={estilos.salir} onClick={() => signOut(auth)}>Entrar con otra cuenta</button>
      )}
    </main>
  );
}
