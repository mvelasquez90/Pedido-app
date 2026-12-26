import { arrayUnion, documentId, onSnapshot, query, where } from "firebase/firestore";
import { quienSoy } from "./personas";
import { coleccion, documento } from "./rutas";

// Quién agregó, editó o borró: `hogar/cambios-AAAA-MM`, { cambios: [{ fecha, por, accion, ... }] }.
// Cada `accion` se escribe en utils/cambios.js.
const PREFIJO = "cambios-";

// Lo que hay que pasarle a set(): se guarda en el mismo paso que el cambio.
export function anotacion(cambio) {
  const fecha = new Date();
  const mes = fecha.toLocaleDateString("sv").slice(0, 7);
  return [documento("hogar", `${PREFIJO}${mes}`), { cambios: arrayUnion({ ...cambio, fecha, por: quienSoy() }) }, { merge: true }];
}

// Del más nuevo al más viejo.
export function escucharCambios(alCambiar, alFallar) {
  const meses = query(coleccion("hogar"), where(documentId(), ">=", PREFIJO), where(documentId(), "<", `${PREFIJO}~`));
  return onSnapshot(meses, ({ docs }) => {
    alCambiar(docs.flatMap(d => d.data().cambios).map(c => ({ ...c, fecha: c.fecha.toDate() })).sort((a, b) => b.fecha - a.fecha));
  }, error => {
    console.error(error);
    alFallar();
  });
}
