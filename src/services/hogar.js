import { normalizarNombre } from "../utils/similares";

// Archivos privados que genera la computadora y que Git ignora. Solo los sirve
// `npm run dev`: en la versión publicada no existen y la app sigue sin ellos.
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

// { propuesta: { [producto]: marcas }, compras: [...] }
export function cargarHogar() {
  return leerPrivado("hogar.json");
}

let catalogo;

// Pesa varios MB: se pide recién al buscar una marca.
export function cargarCatalogo() {
  catalogo ??= leerPrivado("comodoro.json").then(datos => {
    if (!datos) return [];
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
