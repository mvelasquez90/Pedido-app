import { deleteField, doc, getDoc, getDocFromServer, onSnapshot, setDoc } from "firebase/firestore";
import { db } from "./firebase";
import { documento as documentoDelHogar, esHogarPropio, quienCreo } from "./rutas";
import { estadoPrecios } from "../utils/actualizacion";
import { diasDesde } from "../utils/fecha";
import { completarOpciones, SUPERMERCADOS } from "../utils/opciones";
import { normalizarNombre } from "../utils/similares";
import { ponerTenencia } from "../utils/tenencias";

// Archivo que genera la computadora y que Git ignora. Solo lo sirve
// `npm run dev`: en la versión publicada no existe.
async function leerPrivado(archivo) {
  if (!import.meta.env.DEV) return null;

  const respuesta = await fetch(`/precios/${archivo}`);
  // ✅ si falta, Vite responde con la página de la app
  if (!respuesta.headers.get("content-type")?.includes("json")) return null;
  return respuesta.json();
}

const refHogar = () => documentoDelHogar("hogar", "datos");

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
    // ✅ son las compras de la casa de esta computadora: no van a otro hogar
    esHogarPropio() ? leerPrivado("hogar.json").catch(() => null) : null
  ]);

  const porSubir = local && local.generado !== remoto?.generado ? local : null;
  return { datos: porSubir || remoto, porSubir };
}

export function subirHogar(datos) {
  return setDoc(refHogar(), datos);
}

const refOpciones = () => documentoDelHogar("hogar", "opciones");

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

// Anota qué tarjetas y programas tiene una persona, sin tocar lo de los demás.
export async function guardarTenencia(correo, propia) {
  const actuales = await getDocFromServer(refOpciones());
  return guardarOpciones(ponerTenencia(completarOpciones(actuales.data()), correo, propia, quienCreo() || correo));
}

// Al quitar a alguien del hogar: sus tarjetas dejan de contar.
export async function borrarTenencia(correo) {
  const actuales = await getDocFromServer(refOpciones());
  if (actuales.data()?.tenencias?.[correo]) await setDoc(refOpciones(), { tenencias: { [correo]: deleteField() } }, { merge: true });
}

// Código del modo administrador, uno por hogar; null si todavía no se eligió.
export async function leerCodigoAdmin() {
  const guardado = await getDocFromServer(documentoDelHogar("hogar", "admin"));
  return guardado.data()?.codigo || null;
}

export function guardarCodigoAdmin(codigo) {
  return setDoc(documentoDelHogar("hogar", "admin"), { codigo });
}

// Precios PLUS que sube la computadora (utils/plus.js), los mismos para todos los hogares. Sin el documento o el permiso, sigue sin ellos.
export function escucharPlus(alCambiar) {
  return onSnapshot(doc(db, "hogar", "plus"), documento => alCambiar(documento.data()), error => {
    console.error(error);
    alCambiar(undefined);
  });
}

let catalogo;
let ultimo = null;
let pedidoEn = 0;
const ESPERA_REPEDIR = 30 * 60000;

// Precios oficiales de la ciudad, en el formato de `compactar()` (scripts/precios).
// Pesa cerca de 1 MB: se pide recién al buscar una marca o comparar.
export function cargarCatalogo() {
  // ✅ con la app abierta y precios pendientes, se fija cada media hora si llegaron
  const pendiente = ultimo && estadoPrecios(ultimo).nivel !== "verde";
  if (pendiente && Date.now() - pedidoEn > ESPERA_REPEDIR) catalogo = undefined;
  if (catalogo) return catalogo;

  pedidoEn = Date.now();
  catalogo = descargarCatalogo().then(nuevo => (ultimo = nuevo)).catch(error => {
    if (ultimo) return ultimo;
    catalogo = undefined;
    throw error;
  });
  return catalogo;
}

const DIAS_VIEJOS = 3;

async function pedirPrecios(direccion, espera) {
  const respuesta = await fetch(direccion, { signal: AbortSignal.timeout(espera) });
  if (!respuesta.ok) throw new Error(`No están los precios (HTTP ${respuesta.status})`);
  return respuesta.json();
}

// Los del día se piden a la propia app, que los trae de la rama "precios" (vercel.json).
// Si no están o quedaron viejos, sirven los que se publicaron con la app.
async function descargarPrecios() {
  // ✅ `npm run dev` no tiene esa dirección: usa los de esta computadora
  const diarios = import.meta.env.DEV ? null : await pedirPrecios("/datos/diarios.json", 20000).catch(error => {
    console.error(error);
    return null;
  });
  if (diarios && diasDesde(diarios.fecha) <= DIAS_VIEJOS) return diarios;

  try {
    const incluidos = await pedirPrecios("/datos/comodoro.json", 60000);
    return diarios && diarios.fecha >= incluidos.fecha ? diarios : incluidos;
  } catch (error) {
    if (diarios) return diarios;
    throw error;
  }
}

let nombresWeb;

// { [código]: nombre completo, o [nombre, otras palabras] }: los oficiales suelen venir abreviados. Sin ellos, sigue con esos.
export function cargarNombresWeb() {
  nombresWeb ||= pedirPrecios("/datos/nombres-web.json", 15000).catch(error => {
    console.error(error);
    nombresWeb = undefined;
    return {};
  });
  return nombresWeb;
}

async function descargarCatalogo() {
  const { fecha, generado = null, avisos: informados, sucursales, leyendas, productos } = await descargarPrecios();
  const dias = diasDesde(fecha);
  const avisos = dias > DIAS_VIEJOS
    ? [`Los precios son de hace ${dias} días: puede haber cambios y ofertas vencidas.`, ...informados]
    : informados;
  const posicion = new Map(sucursales.map((s, i) => [s.id, i]));

  const lista = productos.map(([ean, nombre, marca, medida, dudas, precios]) => ({
    ean,
    nombre,
    marca,
    medida: medida || null,
    medidaDudosa: Boolean(dudas & 1),
    precioDudoso: Boolean(dudas & 2),
    // ✅ códigos propios de cada cadena, con el precio de 1 kilo
    porPeso: /^([a-z]+-|2\d{12}$)/.test(ean) && medida?.[0] === 1000 && medida[1] === "g",
    texto: ` ${normalizarNombre(`${nombre} ${marca}`)}`,
    cadenas: [...new Set(precios.flatMap(([donde]) =>
      donde.map(i => SUPERMERCADOS[sucursales[i].cadena])
    ))],
    precios
  }));

  return {
    fecha,
    generado,
    avisos,
    sucursales,
    productos: lista,
    porEan: new Map(lista.map(p => [p.ean, p])),
    precioEn(producto, sucursal) {
      const grupo = producto.precios.find(([donde]) => donde.includes(posicion.get(sucursal)));
      if (!grupo) return null;
      const [, precio, promos = []] = grupo;
      return { lista: precio, promos: promos.map(([valor, i]) => ({ precio: valor, ...leyendas[i] })) };
    }
  };
}
