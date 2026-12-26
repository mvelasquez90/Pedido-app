import { documentId, getDocFromServer, onSnapshot, query, setDoc, where } from "firebase/firestore";
import { coleccion, documento, hogarActual } from "./rutas";
import { nombreDe } from "../utils/carrito";
import { codigosDelHogar, tomarPrecios } from "../utils/variacion";
import { cargarCatalogo } from "./hogar";

// Precios de lo que compra el hogar, un documento por mes: `hogar/precios-2026-12`, { fecha, precios },
// con `precios` en JSON (utils/variacion.js). Durante el mes se actualiza: queda el último.
const PREFIJO = "precios-";
const MARCA = "preciosRegistrados";

// Una vez por día y por celular. Lo que se haya guardado y ya no esté en los oficiales, se conserva.
export async function registrarPrecios({ hogar, productos, listas, opciones }) {
  const hoy = `${hogarActual() || ""}|${new Date().toLocaleDateString("sv")}`;
  if (localStorage.getItem(MARCA) === hoy) return;

  const codigos = codigosDelHogar(hogar, productos, listas);
  // ✅ sin productos con código todavía, se vuelve a intentar
  if (!codigos.length) return;
  const catalogo = await cargarCatalogo();
  const ref = documento("hogar", `${PREFIJO}${catalogo.fecha.slice(0, 7)}`);
  const guardado = (await getDocFromServer(ref)).data();
  if (!guardado || guardado.fecha <= catalogo.fecha) {
    const nuevos = tomarPrecios(codigos, catalogo, opciones, nombreDe);
    const anteriores = guardado ? JSON.parse(guardado.precios) : {};
    const precios = JSON.stringify({ ...anteriores, ...nuevos });
    if (Object.keys(nuevos).length && precios !== guardado?.precios) await setDoc(ref, { fecha: catalogo.fecha, precios });
  }
  localStorage.setItem(MARCA, hoy);
}

// Del mes más viejo al más nuevo.
export function escucharRegistros(alCambiar, alFallar) {
  const meses = query(coleccion("hogar"), where(documentId(), ">=", PREFIJO), where(documentId(), "<", `${PREFIJO}~`));
  return onSnapshot(meses, ({ docs }) => {
    alCambiar(docs.map(d => ({ mes: d.id.slice(PREFIJO.length), fecha: d.data().fecha, precios: JSON.parse(d.data().precios) }))
      .sort((a, b) => a.mes.localeCompare(b.mes)));
  }, error => {
    console.error(error);
    alFallar();
  });
}
