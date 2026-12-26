import { onSnapshot, setDoc } from "firebase/firestore";
import { documento } from "./rutas";

// Cómo usa la app cada persona, aunque comparta el hogar: `hogar/usuario-{correo}`, { modo }.
const refUsuario = correo => documento("hogar", `usuario-${correo.toLowerCase()}`);

// Llama a `alCambiar` con "facil", "completo", o null si todavía no eligió.
export function escucharModo(correo, alCambiar) {
  return onSnapshot(refUsuario(correo), guardado => {
    // ✅ sin conexión no se sabe si ya eligió: no se le vuelve a preguntar
    if (!guardado.exists() && guardado.metadata.fromCache) return;
    alCambiar(guardado.data()?.modo || null);
  }, error => {
    console.error(error);
    alCambiar("completo");
  });
}

export function guardarModo(correo, modo) {
  return setDoc(refUsuario(correo), { modo });
}
