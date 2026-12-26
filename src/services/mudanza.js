import { doc, collection, getDocFromServer, getDocsFromServer, updateDoc, writeBatch } from "firebase/firestore";
import { db } from "./firebase";

// Copia los datos de siempre al hogar del administrador, con los mismos ID. No borra ni cambia
// los originales. `hogar/plus` no se copia: es de todos los hogares.
const COLECCIONES = ["productos", "listas"];
const DOCUMENTOS = ["datos", "opciones", "admin"];
const POR_LOTE = 200;

// ✅ siempre del servidor: una lista incompleta en la memoria del celular no puede pasar por completa
async function leer(...base) {
  const [colecciones, documentos] = await Promise.all([
    Promise.all(COLECCIONES.map(nombre => getDocsFromServer(collection(db, ...base, nombre)))),
    Promise.all(DOCUMENTOS.map(id => getDocFromServer(doc(db, ...base, "hogar", id))))
  ]);
  const datos = new Map();
  colecciones.forEach(({ docs }, i) => docs.forEach(d => datos.set(`${COLECCIONES[i]}/${d.id}`, d.data())));
  documentos.forEach((d, i) => d.exists() && datos.set(`hogar/${DOCUMENTOS[i]}`, d.data()));
  return datos;
}

// El orden de los campos no cuenta.
const enTexto = valor => JSON.stringify(valor, (_, v) => (
  v && typeof v === "object" && !Array.isArray(v) ? Object.fromEntries(Object.entries(v).sort(([a], [b]) => (a < b ? -1 : 1))) : v
));

// Se puede repetir si se cortó: el hogar no se abre hasta que todo coincide.
export async function copiarDatos(id) {
  const originales = await leer();
  const faltan = [...originales];
  while (faltan.length) {
    const lote = writeBatch(db);
    faltan.splice(0, POR_LOTE).forEach(([ruta, datos]) => lote.set(doc(db, "hogares", id, ...ruta.split("/")), datos));
    await lote.commit();
  }

  const copia = await leer("hogares", id);
  const distintos = [...originales].filter(([ruta, datos]) => enTexto(copia.get(ruta)) !== enTexto(datos));
  if (distintos.length || copia.size !== originales.size) {
    throw new Error(`La copia no coincide: ${distintos.length} distintos, ${copia.size} de ${originales.size}`);
  }

  await updateDoc(doc(db, "hogares", id), { sembrado: true });
  const contar = nombre => [...originales.keys()].filter(ruta => ruta.startsWith(`${nombre}/`)).length;
  return { productos: contar("productos"), listas: contar("listas") };
}
