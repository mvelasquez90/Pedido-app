import { db } from "./firebase";
import { coleccion, documento } from "./rutas";
import { getDocs, addDoc, doc, runTransaction, writeBatch } from "firebase/firestore";
import { anotacion } from "./cambios";
import { quienSoy } from "./personas";
import { nombreMes } from "../utils/fecha";
import { aplicarCantidades } from "../utils/comparador";
import { describirCantidades } from "../utils/cambios";
import { normalizarItem } from "../utils/items";

export async function getProductos() {
  const snap = await getDocs(coleccion("productos"));
  return snap.docs.map(doc => ({
    id: doc.id,
    ...doc.data()
  }));
}

// 👇 guarda la lista, con quién la hizo
export async function guardarLista(lista) {
  const { id } = await addDoc(coleccion("listas"), { ...lista, por: quienSoy() });
  return id;
}

// `datos`: { por, compra } de listas ya guardadas: todas o ninguna. No cambia nada más.
export async function guardarDatosLista(ids, datos) {
  const lote = writeBatch(db);
  ids.forEach(id => lote.update(documento("listas", id), datos));
  await lote.commit();
}

export async function guardarProducto(producto) {
  const ref = doc(coleccion("productos"));
  const lote = writeBatch(db);
  lote.set(ref, { ...producto, agregadoPor: quienSoy() });
  lote.set(...anotacion({ accion: "agregar", producto: producto.nombre }));
  await lote.commit();
  return ref.id;
}

// `cambios`: { nombre, categoria }. Si no cambió nada, no se anota.
export async function editarProducto(producto, cambios) {
  const distintos = Object.fromEntries(Object.entries(cambios).filter(([campo, valor]) => valor !== producto[campo]));
  if (!Object.keys(distintos).length) return;
  const lote = writeBatch(db);
  lote.update(documento("productos", producto.id), { ...distintos, editadoPor: quienSoy() });
  lote.set(...anotacion({ accion: "editar", producto: producto.nombre, ...distintos }));
  await lote.commit();
}

export async function borrarProducto(producto) {
  const lote = writeBatch(db);
  lote.delete(documento("productos", producto.id));
  lote.set(...anotacion({ accion: "borrar", producto: producto.nombre }));
  await lote.commit();
}

const mesDe = ({ mes, anio }) => `${nombreMes(mes)} ${anio}`;

export async function borrarLista(lista) {
  const lote = writeBatch(db);
  lote.delete(documento("listas", lista.id));
  lote.set(...anotacion({ accion: "borrarLista", lista: mesDe(lista) }));
  await lote.commit();
}

// 👇 guarda las marcas de uno o más productos: todas o ninguna
export async function guardarMarcas(cambios) {
  const lote = writeBatch(db);
  cambios.forEach(({ id, marcas }) => lote.update(documento("productos", id), { marcas, editadoPor: quienSoy() }));
  lote.set(...anotacion({ accion: "marcas", productos: cambios.map(c => c.nombre) }));
  await lote.commit();
}

// 👇 cambia solo las cantidades indicadas, sobre lo último que haya guardado cualquiera
export async function guardarCantidades(idLista, cambios) {
  const ref = documento("listas", idLista);
  await runTransaction(db, async transaccion => {
    const lista = await transaccion.get(ref);
    if (!lista.exists()) throw new Error("La lista ya no existe");
    const items = (lista.data().items || []).map(normalizarItem);
    const nuevos = aplicarCantidades(items, cambios);
    const productos = describirCantidades(items, nuevos);
    transaccion.update(ref, { items: nuevos, ...(productos.length && { editadaPor: quienSoy() }) });
    if (productos.length) transaccion.set(...anotacion({ accion: "cantidades", lista: mesDe(lista.data()), productos }));
  });
}

export async function getListas() {
  const snap = await getDocs(coleccion("listas"));
  return snap.docs.map(doc => doc.data());
}
