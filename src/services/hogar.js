import { doc, getDoc, setDoc } from "firebase/firestore";
import { db } from "./firebase";
import { normalizarNombre } from "../utils/similares";

// Archivos que genera la computadora y que Git ignora. Solo los sirve
// `npm run dev`: en la versión publicada no existen.
async function leerPrivado(archivo) {
  if (!import.meta.env.DEV) return null;

  const respuesta = await fetch(`/precios/${archivo}`);
  // ✅ si falta, Vite responde con la página de la app
  if (!respuesta.headers.get("content-type")?.includes("json")) return null;
  return respuesta.json();
}

const CADENAS = {
  anonima: "La Anónima",
  masonline: "MasOnline",
  carrefour: "Carrefour",
  cooperativa: "Cooperativa",
  jumbo: "Jumbo"
};

const refHogar = () => doc(db, "hogar", "datos");

async function leerRemoto() {
  try {
    const documento = await getDoc(refHogar());
    return documento.exists() ? documento.data() : null;
  } catch (error) {
    // ✅ sin el permiso en las reglas, la app sigue sin sugerencias
    console.error(error);
    return null;
  }
}

// `datos`: { generado, propuesta: { [producto]: marcas }, compras: [...] }
// `porSubir`: el archivo de esta computadora, si todavía no está en Firebase.
export async function cargarHogar() {
  const [remoto, local] = await Promise.all([
    leerRemoto(),
    leerPrivado("hogar.json").catch(() => null)
  ]);

  const porSubir = local && local.generado !== remoto?.generado ? local : null;
  return { datos: porSubir || remoto, porSubir };
}

export function subirHogar(datos) {
  return setDoc(refHogar(), datos);
}

let catalogo;

// Pesa varios MB: se pide recién al buscar una marca. Sin el archivo, da null.
export function cargarCatalogo() {
  catalogo ??= leerPrivado("comodoro.json").then(datos => {
    if (!datos) return null;
    const cadenaDe = Object.fromEntries(datos.sucursales.map(s => [s.id, s.cadena]));

    return datos.productos.map(({ ean, nombre, marca, medida, precios }) => ({
      ean,
      nombre,
      medida,
      texto: ` ${normalizarNombre(`${nombre} ${marca || ""}`)}`,
      cadenas: [...new Set(Object.keys(precios).map(id => CADENAS[cadenaDe[id]]))]
    }));
  }).catch(error => {
    catalogo = undefined;
    throw error;
  });

  return catalogo;
}
