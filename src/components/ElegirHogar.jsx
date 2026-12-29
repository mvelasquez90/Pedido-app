import { useCallback, useEffect, useState } from "react";
import { signOut } from "firebase/auth";
import { auth } from "../services/firebase";
import { buscarHogar, crearHogar } from "../services/hogares";
import { guardarNombre } from "../services/personas";
import { usarHogar } from "../services/rutas";
import { guardarModo } from "../services/usuario";
import { ENSAYO, pasosDeBienvenida } from "../utils/bienvenida";
import Bienvenida from "./Bienvenida";
import estilos from "./ElegirHogar.module.css";
import pantalla from "./Pantalla.module.css";

// Muestra la app cuando se sabe qué datos usa la cuenta. La primera vez, antes pasa por la bienvenida.
// El administrador, en cambio, primero copia los datos de siempre a su hogar.
export default function ElegirHogar({ usuario, children }) {
  const [hogar, setHogar] = useState(null);
  const [fallo, setFallo] = useState(false);
  const [nombre, setNombre] = useState("");
  const [persona, setPersona] = useState(() => (usuario.displayName || "").split(" ")[0]);
  const [creando, setCreando] = useState(false);

  const aplicar = useCallback(resultado => {
    // ✅ antes de mostrar la app: sus lecturas ya salen del hogar que corresponde
    usarHogar(resultado);
    setHogar({ ...resultado, pasos: pasosDeBienvenida(resultado) });
  }, []);

  const buscar = useCallback(() => {
    buscarHogar(usuario).then(aplicar).catch(error => {
      console.error(error);
      setFallo(true);
    });
  }, [usuario, aplicar]);

  useEffect(buscar, [buscar]);

  // Devuelve el hogar creado, o null si falló.
  async function armar(nombre, persona) {
    try {
      const creado = await crearHogar(usuario, nombre);
      usarHogar(creado);
      // ✅ si falla no se pierde el hogar: la app se lo vuelve a preguntar
      await guardarNombre(usuario.email, persona).catch(error => console.error(error));
      return creado;
    } catch (error) {
      console.error(error);
      setFallo(true);
      return null;
    }
  }

  async function mudar(e) {
    e.preventDefault();
    setCreando(true);
    const creado = await armar(nombre.trim(), persona.trim());
    if (creado) aplicar(creado);
    setCreando(false);
  }

  function terminar() {
    // ✅ si eligió el modo recién, ya quedó anotada. Si falla, la ve otra vez, pero entra igual
    if (hogar.modo && !ENSAYO) guardarModo(usuario.email, hogar.modo).catch(error => console.error(error));
    setHogar(h => ({ ...h, pasos: [] }));
  }

  const tema = localStorage.getItem("darkMode") === "true" ? "oscuro" : "claro";
  if (hogar?.pasos.length > 0 && !hogar.copiado && !fallo) {
    return (
      <main data-tema={tema}>
        <Bienvenida
          usuario={usuario}
          pasos={hogar.pasos}
          hogar={hogar}
          crear={async (nombre, persona) => {
            if (ENSAYO) return true;
            const creado = await armar(nombre, persona);
            // ✅ los pasos siguen siendo los mismos: la bienvenida continúa donde estaba
            if (creado) setHogar(h => ({ ...creado, pasos: h.pasos }));
            return Boolean(creado);
          }}
          terminar={terminar}
        />
      </main>
    );
  }
  if (hogar && hogar.tipo !== "nuevo" && !hogar.copiado && !fallo) return children(hogar);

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
        <form onSubmit={mudar} className={estilos.formulario}>
          <h1 className={pantalla.titulo}>Pasá tus datos a tu hogar</h1>
          <p>Se copian tus productos, listas, marcas, historial y opciones. Los originales no se borran.</p>
          <label>
            Tu nombre
            <input value={persona} onChange={e => setPersona(e.target.value)} maxLength={30} placeholder="Cómo te ven en tu hogar" />
          </label>
          <label>
            Nombre del hogar
            <input value={nombre} onChange={e => setNombre(e.target.value)} maxLength={40} placeholder="Por ejemplo: Casa" autoFocus />
          </label>
          <button className={pantalla.lleno} disabled={!nombre.trim() || !persona.trim() || creando}>
            {creando ? "Copiando..." : "Copiar mis datos"}
          </button>
        </form>
      )}
      {(fallo || hogar) && (
        <button className={estilos.salir} onClick={() => signOut(auth)}>Entrar con otra cuenta</button>
      )}
    </main>
  );
}
