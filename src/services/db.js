import { db } from "./firebase";
import { collection, getDocs, addDoc, doc, writeBatch } from "firebase/firestore";

export async function getProductos() {
  const snap = await getDocs(collection(db, "productos"));
  return snap.docs.map(doc => ({
    id: doc.id,
    ...doc.data()
  }));
}

// 👇 guardar lista
export async function guardarLista(lista) {
  await addDoc(collection(db, "listas"), lista);
}

export async function guardarProducto(producto) {
  const ref = await addDoc(collection(db, "productos"), producto);
  return ref.id;
}

// 👇 guarda las marcas de uno o más productos: todas o ninguna
export async function guardarMarcas(cambios) {
  const lote = writeBatch(db);
  cambios.forEach(({ id, marcas }) => lote.update(doc(db, "productos", id), { marcas }));
  await lote.commit();
}

export async function getListas() {
  const snap = await getDocs(collection(db, "listas"));
  return snap.docs.map(doc => doc.data());
}
