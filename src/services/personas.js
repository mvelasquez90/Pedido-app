import { deleteField, onSnapshot, setDoc } from "firebase/firestore";
import { auth } from "./firebase";
import { documento } from "./rutas";

// Nombres de quienes comparten el hogar: `hogar/personas`, { nombres: { [correo]: nombre }, porCodigo }.
// `porCodigo`: el nombre que se puso al generar un código, cuando todavía no se sabe con qué correo va a entrar.
const refPersonas = () => documento("hogar", "personas");

// ✅ solo el final: este documento lo lee todo el hogar, y el código entero es de quien lo generó
const clave = codigo => codigo.slice(-3);

// Correo de la cuenta que está usando la app.
export const quienSoy = () => auth.currentUser?.email?.toLowerCase() || "";

// Llama a `alCambiar` con { nombres, porCodigo }.
export function escucharPersonas(alCambiar) {
  return onSnapshot(refPersonas(), guardado => {
    // ✅ sin conexión no se sabe si ya hay nombres: no se vuelve a preguntar
    if (!guardado.exists() && guardado.metadata.fromCache) return;
    alCambiar({ nombres: {}, porCodigo: {}, ...guardado.data() });
  }, error => console.error(error));
}

export function guardarNombre(correo, nombre) {
  return setDoc(refPersonas(), { nombres: { [correo.toLowerCase()]: nombre } }, { merge: true });
}

export function guardarNombrePorCodigo(codigo, nombre) {
  return setDoc(refPersonas(), { porCodigo: { [clave(codigo)]: nombre } }, { merge: true });
}

export function borrarNombrePorCodigo(codigo) {
  return setDoc(refPersonas(), { porCodigo: { [clave(codigo)]: deleteField() } }, { merge: true });
}

// El que le pusieron al invitarla con ese código, si hay.
export const nombrePorCodigo = ({ porCodigo }, codigo) => (codigo && porCodigo[clave(codigo)]) || "";
