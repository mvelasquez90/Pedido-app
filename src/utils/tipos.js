import { normalizarNombre } from "./similares";

// Fiambres y quesos: cada supermercado vende otras marcas y tamaños, así que se
// comparan todos los del mismo tipo, por kilo.

// Nombran jamón, salame o queso, pero son otra cosa.
const OTRA_COSA = new RegExp([
  "pizza", "raviol", "sorrent", "cap[ep]l", "\\bcap\\b", "tortel", "empanad", "sandwich", "bagu", "pebete", "wrap",
  "tarta", "papas", "mani\\b", "snack", "chips", "twistos", "gall", "crack", "tostad", "tostex", "entrerianos",
  "discos", "crujitas", "minit", "\\bpf (jamon|p)\\b", "unta", "\\bunt", "fundid", "procesad", "primer prem",
  "\\bqso\\b", "pate\\b", "diablo", "salch", "chorizo", "croqueta", "milanesas", "chuleta", "melon", "bocadit",
  "baston", "barrit", "pampit", "vegetal", "flv", "sabor", "recorte", "raza", "aceituna", "yerba", "provoletera",
  "dos hermanos"
].join("|"));

const EN_PIEZA = /troz|horma|\bhma\b|\bpza\b|\bbar 1\b|\be v 1 kg|\bs e 1 kg/;

const TIPOS = [
  {
    nombre: "Jamón cocido en fetas",
    pedido: /^jamon( cocido)?$/,
    es: t => /jamon.*coc|jamon (genuino|nat)|cagnolijamon/.test(t) && !EN_PIEZA.test(t)
  },
  {
    nombre: "Jamón crudo en fetas",
    pedido: /^jamon (crudo|serrano)$/,
    es: t => /\bjam(on)? cru/.test(t) && !EN_PIEZA.test(t)
  },
  {
    nombre: "Salame picado fino",
    pedido: /^(salame|salamin) (picado )?fino$|^salamin$/,
    es: t => /\bsalam\w*.*(fino|\bpf)/.test(t)
  },
  {
    nombre: "Salame en fetas",
    pedido: /^salame( milan)?$/,
    es: t => (/\bsalame\b/.test(t) || /salamin en rodajas/.test(t))
      && !/fuet|fino|grueso|baston|vacio/.test(t) && !EN_PIEZA.test(t)
  },
  {
    nombre: "Queso en fetas",
    pedido: /^(queso )?(en )?barra$|^queso$|^(queso )?barra m[ou]zz?arell?as?$|^(queso )?(barra )?(tybo|danbo|dambo)$/,
    pedidoFetas: /^(queso )?(barra )?(muzzarella|muzarella|mozzarella|mozarella)$/,
    es: t => (/tybo|danbo|queso barra/.test(t) || (/m[ou]zz?ar/.test(t) && /\bfeta?/.test(t)))
      && !EN_PIEZA.test(t),
    // ✅ "queso tybo" es solo tybo; "queso barra", cualquiera
    variante: pedido => (/tybo/.test(pedido) ? /tybo/
      : /dan?mbo|danbo/.test(pedido) ? /danbo/
      : /m[ou]zz?ar/.test(pedido) ? /m[ou]zz?ar/ : null)
  },
  {
    nombre: "Muzzarella en tubo",
    pedido: /^(queso )?(muzzarella|muzarella|mozzarella|mozarella)s?( (en )?(tubo|cilindro))?$/,
    porcion: 500,
    es: t => /m[ou]zz?ar/.test(t)
      && !/\bfeta?|bocconc|bochita|polpet|burrata|hebra|parmes|ahumad|bufala|170g|7170/.test(t)
  },
  {
    nombre: "Queso provolone",
    pedido: /^(queso )?provolone$/,
    es: t => /provolon/.test(t)
  },
  {
    nombre: "Queso port salut",
    pedido: /^(queso )?(port|por) salut$/,
    es: t => /\bport? salut/.test(t)
  }
];

// Lo que se vende por peso no tiene tamaño: se calcula esta cantidad, en gramos.
const PORCION = 200;

// Tipo que corresponde al nombre de un producto de la lista, o null.
export function buscarTipo(nombre) {
  const texto = normalizarNombre(nombre);
  const enFetas = /\b(en )?(fetas?|feteado|feteada)\b/.test(texto);
  const pedido = texto.replace(/\s*\b(en )?(fetas?|feteado|feteada)\b/, "").trim();

  const tipo = TIPOS.find(t => t.pedido.test(pedido) && !(enFetas && t.porcion === 500))
    || (enFetas && TIPOS.find(t => t.pedidoFetas?.test(pedido)));
  return tipo ? { ...tipo, porcion: tipo.porcion || PORCION, filtro: tipo.variante?.(pedido) || null } : null;
}

const porCatalogo = new WeakMap();

// Productos del supermercado de un tipo, como opciones para comparar.
export function opcionesDeTipo(tipo, catalogo) {
  if (!porCatalogo.has(catalogo)) porCatalogo.set(catalogo, new Map());
  const guardadas = porCatalogo.get(catalogo);
  const clave = `${tipo.nombre}|${tipo.filtro || ""}`;

  if (!guardadas.has(clave)) {
    guardadas.set(clave, catalogo.productos
      .filter(p => {
        const texto = p.texto.trim();
        return p.medida?.[1] === "g" && tipo.es(texto) && !OTRA_COSA.test(texto)
          && (!tipo.filtro || tipo.filtro.test(texto));
      })
      .map(({ ean, nombre, medida }) => ({ ean, nombre, medida })));
  }
  return guardadas.get(clave);
}
