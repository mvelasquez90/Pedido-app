import { buscarIgual, normalizarNombre } from "./similares";
import { buscarTipo } from "./tipos";

const MAX_COMPRAS = 4;
const MAX_RESULTADOS = 20;
const PALABRAS_VACIAS = new Set(["de", "del", "la", "el", "los", "las", "en", "con", "para", "y", "x"]);

// ✅ los nombres oficiales vienen en mayúsculas: "ARROZ PARBOIL, GALLO, 1000 gr"
export function formatearNombre(nombre = "") {
  if (nombre !== nombre.toUpperCase() && !/^[^a-z]{8}/.test(nombre)) return nombre;

  return nombre
    .toLowerCase()
    .replace(/(^|, ?)([a-zà-ü])/g, (_, antes, letra) => antes + letra.toUpperCase());
}

// Para agregar la medida cuando el nombre no la dice.
export function describirOpcion({ nombre, medida }) {
  const texto = formatearNombre(nombre);
  if (!medida || /\d/.test(nombre)) return texto;

  const [valor, unidad] = medida;
  const grande = { g: "kg", ml: "L" }[unidad];
  return valor >= 1000 && grande
    ? `${texto}, ${(valor / 1000).toLocaleString("es-AR")} ${grande}`
    : `${texto}, ${valor.toLocaleString("es-AR")} ${unidad}`;
}

// Lo que se compra por peso va con los gramos calculados, y no con el kilo del precio oficial.
export function describirCompra({ opcion, porcion }) {
  if (!porcion) return describirOpcion(opcion);
  // ✅ "JAMON COCIDO X KG. FETEADO SOB-1-Kg" -> "Jamon cocido feteado"
  const nombre = opcion.nombre
    .replace(/\s+[a-z/]+-1-kg$/i, "")
    .replace(/[\s,]+((x|por)\s*)?(1\s*)?(kgs?|kilos?|1000\s*gr?s?)\b\.?/gi, "");
  return `${formatearNombre(nombre)}, ${porcion} g`;
}

export function claveOpcion({ ean, nombre }) {
  return ean || normalizarNombre(nombre);
}

function crearOpcion({ ean, nombre, oficial, medida }) {
  const opcion = { nombre: oficial || nombre };
  if (ean) opcion.ean = ean;
  if (medida) opcion.medida = medida;
  return opcion;
}

// Caros o que casi nunca están en oferta: por ellos puede valer la pena ir a otro
// supermercado. Es el valor inicial; se cambia en cada producto.
const VALE_IR = /\b(mc ?cain|paty|finish|cervezas?|vinos?|champagnes?|champan|espumantes?|licor(es)?|whisk(y|ys|ies)|fernet|gin|vodka|aperitivos?)\b/;

export function sugerirValeIr(opciones = []) {
  return opciones.map(o => normalizarNombre(o.nombre))
    .some(nombre => VALE_IR.test(nombre) && !nombre.includes("vinagre"));
}

// Deja solo lo que se guarda: sin repetidos, vacíos ni campos sin valor.
export function limpiarMarcas(marcas = []) {
  return marcas
    .map(m => {
      const vistas = new Set();
      return {
        variedad: (m.variedad || "").trim(),
        soloOferta: Boolean(m.soloOferta),
        valeIr: m.valeIr ?? sugerirValeIr(m.opciones),
        opciones: (m.opciones || []).map(crearOpcion).filter(o => {
          const clave = claveOpcion(o);
          if (!clave || vistas.has(clave)) return false;
          vistas.add(clave);
          return true;
        })
      };
    })
    .filter(m => m.opciones.length);
}

export function separarPalabras(texto) {
  return normalizarNombre(texto).split(" ").filter(p => p && !PALABRAS_VACIAS.has(p));
}

// "galletita" encuentra "galletitas", y al revés.
export function raiz(palabra) {
  return palabra.length > 3 ? palabra.replace(/s$/, "") : palabra;
}

function contieneTodas(texto, buscadas) {
  const palabras = separarPalabras(texto);
  return buscadas.every(b => palabras.some(p => p.startsWith(raiz(b))));
}

// Lo comprado que corresponde a un producto, de lo más a lo menos comprado.
export function buscarCompras(nombre, compras = [], productos = []) {
  const buscado = normalizarNombre(nombre);
  const palabras = separarPalabras(nombre);
  if (buscado.length < 3 || !palabras.length) return [];

  const propias = compras.filter(c => normalizarNombre(c.producto) === buscado);
  if (propias.length) return propias.slice(0, MAX_COMPRAS);

  // ✅ palabras enteras: "pan" no es "panceta"
  const halladas = compras.filter(c => {
    const texto = separarPalabras(c.nombre).map(raiz);
    return palabras.every(p => texto.includes(raiz(p)));
  });

  // ✅ "leche" es la leche, no el dulce de leche
  const empiezan = halladas.filter(c =>
    palabras.some(p => raiz(p) === raiz(separarPalabras(c.nombre)[0]))
  );
  // ✅ "huevos" no son las papas fritas sabor huevo, pero "lays" sí son las papas
  const deLaMarca = halladas.filter(c =>
    palabras.length > 1 || separarPalabras(c.marca).map(raiz).includes(raiz(palabras[0]))
  );
  const candidatas = empiezan.length ? empiezan : deLaMarca;

  // ✅ lo que ya es de otro producto solo sirve si se escribió algo más preciso
  const libres = candidatas.filter(c => !c.producto || !buscarIgual(c.producto, productos));
  if (libres.length) return libres.slice(0, MAX_COMPRAS);
  return palabras.length > 1 ? candidatas.slice(0, MAX_COMPRAS) : [];
}

export function marcasDesdeCompras(compras) {
  return limpiarMarcas([{ opciones: compras }]);
}

// Marcas sugeridas para un producto que todavía no tiene. `confirmada` indica
// que salieron de la propuesta revisada y no de una búsqueda por nombre.
export function proponerMarcas(nombre, hogar, productos) {
  // ✅ de los fiambres se comparan todas las marcas, salvo que se elijan algunas
  if (!hogar || buscarTipo(nombre)) return null;

  const clave = Object.keys(hogar.propuesta || {})
    .find(p => normalizarNombre(p) === normalizarNombre(nombre));
  if (clave) return { confirmada: true, marcas: limpiarMarcas(hogar.propuesta[clave]) };

  const marcas = marcasDesdeCompras(buscarCompras(nombre, hogar.compras, productos));
  return marcas.length ? { confirmada: false, marcas } : null;
}

// Primero lo que ya se compró; después, lo que se vende en más supermercados.
export function buscarOpciones(texto, compras = [], catalogo = []) {
  const palabras = separarPalabras(texto);
  if (!palabras.length || normalizarNombre(texto).length < 3) return [];

  const resultados = new Map();
  const agregar = (item, detalle) => {
    const opcion = crearOpcion(item);
    const clave = claveOpcion(opcion);
    if (!resultados.has(clave)) resultados.set(clave, { opcion, detalle });
  };

  compras
    .filter(c => contieneTodas(`${c.nombre} ${c.oficial || ""}`, palabras))
    .slice(0, MAX_RESULTADOS / 2)
    .forEach(c => agregar(c, `Comprado ${c.veces} ${c.veces === 1 ? "vez" : "veces"}`));

  catalogo
    .filter(p => palabras.every(b => p.texto.includes(` ${raiz(b)}`)))
    .sort((a, b) => b.cadenas.length - a.cadenas.length)
    .slice(0, MAX_RESULTADOS)
    .forEach(p => agregar(p, p.cadenas.join(", ")));

  return [...resultados.values()].slice(0, MAX_RESULTADOS);
}
