import { doc, getDoc, onSnapshot, setDoc } from "firebase/firestore";
import { db } from "./firebase";
import { SUPERMERCADOS } from "../utils/opciones";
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

const refOpciones = () => doc(db, "hogar", "opciones");

// Llama a `alCambiar` con lo guardado, o con undefined si todavía no hay nada.
export function escucharOpciones(alCambiar) {
  return onSnapshot(refOpciones(), documento => {
    // ✅ sin conexión no se sabe si hay opciones guardadas: se espera
    if (!documento.exists() && documento.metadata.fromCache) return;
    alCambiar(documento.data());
  }, error => {
    console.error(error);
    alCambiar(undefined);
  });
}

export function guardarOpciones(opciones) {
  return setDoc(refOpciones(), opciones);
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
      cadenas: [...new Set(Object.keys(precios).map(id => SUPERMERCADOS[cadenaDe[id]]))]
    }));
  }).catch(error => {
    catalogo = undefined;
    throw error;
  });

  return catalogo;
}
