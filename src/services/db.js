import { db } from "./firebase";
import { coleccion, documento } from "./rutas";
import { getDocs, addDoc, runTransaction, writeBatch } from "firebase/firestore";
import { aplicarCantidades } from "../utils/comparador";
import { normalizarItem } from "../utils/items";

export async function getProductos() {
  const snap = await getDocs(coleccion("productos"));
  return snap.docs.map(doc => ({
    id: doc.id,
    ...doc.data()
  }));
}

// 👇 guardar lista
export async function guardarLista(lista) {
  await addDoc(coleccion("listas"), lista);
}

export async function guardarProducto(producto) {
  const ref = await addDoc(coleccion("productos"), producto);
  return ref.id;
}

// 👇 guarda las marcas de uno o más productos: todas o ninguna
export async function guardarMarcas(cambios) {
  const lote = writeBatch(db);
  cambios.forEach(({ id, marcas }) => lote.update(documento("productos", id), { marcas }));
  await lote.commit();
}

// 👇 cambia solo las cantidades indicadas, sobre lo último que haya guardado cualquiera
export async function guardarCantidades(idLista, cambios) {
  const ref = documento("listas", idLista);
  await runTransaction(db, async transaccion => {
    const lista = await transaccion.get(ref);
    if (!lista.exists()) throw new Error("La lista ya no existe");
    const items = (lista.data().items || []).map(normalizarItem);
    transaccion.update(ref, { items: aplicarCantidades(items, cambios) });
  });
}

export async function getListas() {
  const snap = await getDocs(coleccion("listas"));
  return snap.docs.map(doc => doc.data());
}
