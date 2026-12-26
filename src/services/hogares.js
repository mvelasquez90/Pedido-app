import { collection, deleteDoc, doc, getDocFromServer, onSnapshot, setDoc, writeBatch } from "firebase/firestore";
import comunes from "../data/productos-comunes.json";
import { normalizarNombre } from "../utils/similares";
import { db } from "./firebase";
import { hogarActual } from "./rutas";

// `accesos/{correo}`: { hogar, admin }. Lo crea quien invita; `hogar` queda en null hasta que
// la persona arma el suyo. `hogares/{id}`: { nombre, creado, creador, sembrado }.
const refAcceso = correo => doc(db, "accesos", correo.toLowerCase());

// Qué datos usa esta cuenta:
//   { tipo: "anterior" }        sin invitación: los de siempre, si las reglas la dejan
//   { tipo: "nuevo" }           invitada, todavía sin hogar
//   { tipo: "listo", id, admin, creador, sinOpciones }   sinOpciones: falta la pantalla de la primera vez
// ✅ se pregunta al servidor: si falla la conexión da error, y nunca se guarda en el lugar equivocado
export async function buscarHogar({ email }) {
  let acceso;
  try {
    acceso = await getDocFromServer(refAcceso(email));
  } catch (error) {
    // ✅ con las reglas de antes, "accesos" no se puede leer
    if (error.code === "permission-denied") return { tipo: "anterior" };
    throw error;
  }
  if (!acceso.exists()) return { tipo: "anterior" };

  const { hogar, admin = false } = acceso.data();
  if (!hogar) return { tipo: "nuevo" };

  const guardado = await getDocFromServer(doc(db, "hogares", hogar));
  if (!guardado.exists()) throw new Error("El hogar no existe");
  // ✅ si se cortó al crearlo, se termina de cargar
  if (guardado.data().sembrado === false) await sembrar(hogar);
  const opciones = await getDocFromServer(doc(db, "hogares", hogar, "hogar", "opciones"));
  return { tipo: "listo", id: hogar, admin, creador: guardado.data().creador === email.toLowerCase(), sinOpciones: !opciones.exists() };
}

// El mismo producto tiene siempre el mismo ID: repetir la carga no lo duplica.
export const idDeProducto = nombre => normalizarNombre(nombre).replaceAll(" ", "-");

async function sembrar(id) {
  const lote = writeBatch(db);
  Object.entries(comunes).forEach(([categoria, nombres]) => nombres.forEach(nombre => {
    lote.set(doc(db, "hogares", id, "productos", idDeProducto(nombre)), { nombre, categoria });
  }));
  lote.update(doc(db, "hogares", id), { sembrado: true });
  await lote.commit();
}

// Crea el hogar de una cuenta invitada, con los productos comunes: sin marcas ni historial.
export async function crearHogar({ email }, nombre) {
  const correo = email.toLowerCase();
  const ref = doc(collection(db, "hogares"));
  const lote = writeBatch(db);
  lote.set(ref, { nombre, creado: new Date(), creador: correo, sembrado: false });
  lote.update(refAcceso(correo), { hogar: ref.id });
  await lote.commit();
  await sembrar(ref.id);
  return { tipo: "listo", id: ref.id, admin: false, creador: true, sinOpciones: true };
}

// ---------- Solo para el administrador de la app ----------

export function escucharInvitados(alCambiar, alFallar) {
  return onSnapshot(collection(db, "accesos"), ({ docs }) => {
    alCambiar(docs.map(d => ({ correo: d.id, ...d.data() }))
      .sort((a, b) => Boolean(b.admin) - Boolean(a.admin) || a.correo.localeCompare(b.correo)));
  }, error => {
    console.error(error);
    alFallar();
  });
}

// `aMiHogar`: se suma al del administrador; si no, arma el suyo la primera vez que entra.
export function invitar(correo, aMiHogar) {
  return setDoc(refAcceso(correo), { hogar: aMiHogar ? hogarActual() : null });
}

export function quitarAcceso(correo) {
  return deleteDoc(refAcceso(correo));
}
