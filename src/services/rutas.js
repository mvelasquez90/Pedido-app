import { collection, doc } from "firebase/firestore";
import { db } from "./firebase";

// Hogar de la cuenta que ingresó. null: todavía no se pasó a hogares, y usa los datos de siempre.
let actual = null;
let propio = true;
let creador = true;
let administra = false;
let correoCreador = null;

export function usarHogar({ id = null, admin = false, creador: loCreo = false, correoCreador: quien = null }) {
  actual = id;
  propio = !id || admin;
  creador = !id || loCreo;
  administra = admin;
  correoCreador = quien;
}

// Correo de quien creó el hogar; null con los datos de siempre.
export function quienCreo() {
  return correoCreador;
}

// Si puede invitar gente a la app. Se da solo desde la consola de Firebase.
export function esAdministrador() {
  return administra;
}

export function esMiHogar(id) {
  return Boolean(id) && id === actual;
}

export function hogarActual() {
  return actual;
}

// Si la cuenta creó el hogar: es quien define el código de administrador.
export function esCreador() {
  return creador;
}

// Si es el hogar de la computadora que genera `precios/hogar.json`.
export function esHogarPropio() {
  return propio;
}

// `nombre`: productos, listas u hogar (datos y opciones). Lo compartido, como los precios PLUS, no pasa por acá.
export function coleccion(nombre) {
  return actual ? collection(db, "hogares", actual, nombre) : collection(db, nombre);
}

export function documento(nombre, id) {
  return actual ? doc(db, "hogares", actual, nombre, id) : doc(db, nombre, id);
}
