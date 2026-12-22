import { medidaComparable } from "./medidas";
import { normalizarNombre } from "./similares";

// Busca productos iguales a los que se compran, de otra marca o tamaño. Compara las
// palabras que los describen: ante la duda, no los ofrece.

// Envases y adornos: no cambian qué producto es.
const SIN_IMPORTANCIA = new Set((
  "de del la el los las en con para y x a c s p al por "
  + "original clasico clasica tradicional comun comune ultra max pet dp doy pack "
  + "sachet bot botella botellon bidon lata frasco paquete estuche caja pouch pote bolsa bsa fco paq "
  + "repuesto rep gatillo descartable retorno "
  + "gr g grs kg ml cc l lt lts cm3 cu un u uni unidad unidade"
).split(" "));

function raiz(palabra) {
  return palabra.length > 3 ? palabra.replace(/s$/, "") : palabra;
}

function palabras(texto) {
  return normalizarNombre(texto).split(" ").filter(Boolean).map(raiz);
}

// "ARROZ PARBOIL, GALLO, 1000 gr" -> "arroz parboil"
function describir({ nombre, marca }, unidad) {
  const deMarca = palabras(marca);
  const propias = palabras(nombre).filter(p => {
    if (SIN_IMPORTANCIA.has(p) || deMarca.includes(p)) return false;
    // ✅ la harina 000 no es la 0000, ni una bolsa de 45x60 es una de 60x90
    if (/^\d/.test(p)) return /^0{2,}$/.test(p) || (unidad === "u" && /^\d+x\d+$/.test(p));
    return true;
  });
  return [...new Set(propias)].sort().join(" ");
}

// Del papel higiénico importa si es de hoja simple o doble; se compara por metro.
function describirPapel(texto) {
  if (!/papel hig/.test(texto) || /humed/.test(texto)) return null;
  if (/\b(dh|doble|triple|th)\b/.test(texto)) return "papel higienico doble";
  return /\b(hs|sh|simple)\b/.test(texto) ? "papel higienico simple" : null;
}

const indices = new WeakMap();

function indexar(catalogo) {
  if (indices.has(catalogo)) return indices.get(catalogo);

  const porClave = new Map();
  const claves = new Map();
  catalogo.productos.forEach(p => {
    const medida = medidaComparable(p);
    if (!medida || p.precioDudoso || p.porPeso) return;

    const papel = medida[1] === "m" ? describirPapel(p.texto) : null;
    const descripcion = papel || describir(p, medida[1]);
    if (!descripcion) return;

    const clave = `${descripcion}|${medida[1]}`;
    const datos = { producto: p, medida, papel: Boolean(papel), descripcion };
    claves.set(p.ean, { clave, ...datos });
    if (!porClave.has(clave)) porClave.set(clave, []);
    porClave.get(clave).push(datos);
  });

  const indice = { porClave, claves };
  indices.set(catalogo, indice);
  return indice;
}

// Opciones equivalentes a las de un renglón que todavía no están entre las elegidas.
export function buscarEquivalentes({ producto, tipo, opciones }, catalogo) {
  // ✅ de los fiambres ya se comparan todas las marcas
  if (tipo) return [];

  const { porClave, claves } = indexar(catalogo);
  const pedidas = palabras(producto);
  const propias = new Set(opciones.map(o => o.ean));
  const halladas = new Map();

  opciones.forEach(o => {
    const referencia = claves.get(o.ean);
    if (!referencia) return;

    // ✅ una sola palabra que no es el producto dice poco: "manzana", de Levite
    const descripcion = referencia.descripcion.split(" ");
    if (descripcion.length < 2 && !pedidas.includes(descripcion[0])) return;

    // ✅ "Galletitas Oreo" pide esa marca: solo sirve en otro tamaño
    const marca = normalizarNombre(referencia.producto.marca);
    const pideMarca = palabras(marca).some(p => pedidas.includes(p));
    const tope = referencia.papel ? 4 : 2;

    porClave.get(referencia.clave).forEach(({ producto: p, medida }) => {
      const proporcion = medida[0] / referencia.medida[0];
      if (propias.has(p.ean) || proporcion > tope || proporcion < 1 / tope) return;
      if (pideMarca && normalizarNombre(p.marca) !== marca) return;
      halladas.set(p.ean, { ean: p.ean, nombre: p.nombre, medida: p.medida });
    });
  });

  return [...halladas.values()];
}
