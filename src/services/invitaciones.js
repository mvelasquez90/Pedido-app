import { collection, deleteDoc, doc, getDocFromServer, onSnapshot, query, setDoc, where, writeBatch } from "firebase/firestore";
import { generarCodigo } from "../utils/correos";
import { db } from "./firebase";
import { hogarActual } from "./rutas";

// `invitaciones/{codigo}`: { hogar, nombre, creador, vence }. Lo genera quien creó el hogar, sirve
// una sola vez y dura un día. Quien lo usa queda en ese hogar: con un código no se puede armar otro.
const HORAS = 24;

const refInvitacion = codigo => doc(db, "invitaciones", codigo);
const vencida = ({ vence }) => vence.toDate() <= new Date();

// ---------- Quien creó el hogar ----------

export function escucharCodigo(email, alCambiar, alFallar) {
  const propias = query(collection(db, "invitaciones"), where("creador", "==", email.toLowerCase()));
  return onSnapshot(propias, ({ docs }) => {
    const vigente = docs.find(d => d.data().hogar === hogarActual() && !vencida(d.data()));
    alCambiar(vigente ? { codigo: vigente.id, vence: vigente.data().vence.toDate() } : null);
  }, alFallar);
}

export async function crearCodigo(email) {
  const hogar = hogarActual();
  const { nombre } = (await getDocFromServer(doc(db, "hogares", hogar))).data();
  const codigo = generarCodigo();
  await setDoc(refInvitacion(codigo), {
    hogar,
    nombre,
    creador: email.toLowerCase(),
    vence: new Date(Date.now() + HORAS * 3600000)
  });
  return codigo;
}

export function anularCodigo(codigo) {
  return deleteDoc(refInvitacion(codigo));
}

export function escucharMiHogar(alCambiar, alFallar) {
  return onSnapshot(query(collection(db, "accesos"), where("hogar", "==", hogarActual())), ({ docs }) => {
    alCambiar(docs.map(d => ({ correo: d.id, ...d.data() })).sort((a, b) => a.correo.localeCompare(b.correo)));
  }, alFallar);
}

// ---------- Quien recibe el código ----------

// Devuelve { codigo, hogar, nombre }, o null si no existe, ya se usó o venció.
export async function buscarCodigo(codigo) {
  const guardada = await getDocFromServer(refInvitacion(codigo));
  if (!guardada.exists() || vencida(guardada.data())) return null;
  const { hogar, nombre } = guardada.data();
  return { codigo, hogar, nombre };
}

// ✅ en un solo paso: el código se borra al usarlo, así no lo pueden usar dos personas
export async function unirse(email, { codigo, hogar }) {
  const lote = writeBatch(db);
  lote.set(doc(db, "accesos", email.toLowerCase()), { hogar, codigo });
  lote.delete(refInvitacion(codigo));
  await lote.commit();
}
