// Lectura de los datos oficiales de Precios Claros (SEPA).
// Cada archivo diario es un zip con un zip por comercio, y cada uno de esos
// trae comercio.csv, sucursales.csv y productos.csv separados por "|".
import { Buffer } from "node:buffer";
import zlib from "node:zlib";

// En orden de confianza para elegir nombre, marca y tamaño.
export const CADENAS = [
  { id: "anonima", nombre: "La Anónima", cuit: "30506730038" },
  { id: "masonline", nombre: "MasOnline", cuit: "30678138300" },
  { id: "cooperativa", nombre: "Cooperativa Obrera", cuit: "30525705931" },
  { id: "carrefour", nombre: "Carrefour", cuit: "30687310434" },
  { id: "jumbo", nombre: "Jumbo", cuit: "30590360763" }
];

const FIN_ZIP = Buffer.from("504b0506", "hex");

export function leerZip(datos) {
  const fin = datos.lastIndexOf(FIN_ZIP);
  // El índice va al final: si no está ahí, la descarga se cortó.
  if (fin < 0 || fin + 22 + datos.readUInt16LE(fin + 20) !== datos.length) {
    throw new Error("zip incompleto o dañado");
  }

  const entradas = [];
  const cantidad = datos.readUInt16LE(fin + 10);
  let p = datos.readUInt32LE(fin + 16);

  for (let i = 0; i < cantidad; i++) {
    const metodo = datos.readUInt16LE(p + 10);
    const tamano = datos.readUInt32LE(p + 20);
    const largoNombre = datos.readUInt16LE(p + 28);
    const inicio = datos.readUInt32LE(p + 42);

    entradas.push({
      nombre: datos.toString("utf8", p + 46, p + 46 + largoNombre),
      abrir() {
        const desde = inicio + 30 + datos.readUInt16LE(inicio + 26) + datos.readUInt16LE(inicio + 28);
        const contenido = datos.subarray(desde, desde + tamano);
        return metodo === 0 ? contenido : zlib.inflateRawSync(contenido);
      }
    });

    p += 46 + largoNombre + datos.readUInt16LE(p + 30) + datos.readUInt16LE(p + 32);
  }

  return entradas;
}

function leerTabla(datos) {
  const [cabecera, ...filas] = datos
    .toString("utf8")
    .replace(/^\uFEFF/, "")
    .split(/\r?\n/)
    .filter(Boolean)
    .map(linea => linea.split("|"));

  return filas.map(f => Object.fromEntries(cabecera.map((c, i) => [c, f[i] ?? ""])));
}

// El archivo de productos tiene millones de filas: busca solo las de una sucursal.
function* filasDeSucursal(datos, columnas, prefijo) {
  const buscado = Buffer.from(`\n${prefijo}|`);
  let p = 0;

  while ((p = datos.indexOf(buscado, p)) >= 0) {
    const inicio = p + 1;
    const fin = datos.indexOf(10, inicio);
    const valores = datos
      .toString("utf8", inicio, fin < 0 ? datos.length : fin)
      .replace(/\r$/, "")
      .split("|");

    // Una fila con otra cantidad de columnas tiene los precios corridos.
    if (valores.length === columnas.length) {
      yield Object.fromEntries(columnas.map((c, i) => [c, valores[i]]));
    }
    if (fin < 0) return;
    p = fin;
  }
}

const UNIDADES = {
  kg: ["g", 1000], kgm: ["g", 1000], kgr: ["g", 1000],
  g: ["g", 1], gr: ["g", 1], grs: ["g", 1], grm: ["g", 1],
  l: ["ml", 1000], lt: ["ml", 1000], lts: ["ml", 1000],
  ml: ["ml", 1], cc: ["ml", 1], cm3: ["ml", 1]
};

function medida(cantidad, unidad) {
  const conversion = UNIDADES[unidad.toLowerCase().replace(/[.\s]/g, "")];
  let valor = Number(String(cantidad).replace(",", "."));
  if (!conversion || !(valor > 0)) return null;

  valor *= conversion[1];
  // Jumbo informa "0.46 gr" para 460 g.
  if (valor < 1) valor *= 1000;
  return { valor: Math.round(valor * 100) / 100, unidad: conversion[0] };
}

export function medidaDeTexto(texto) {
  const partes = [...texto.matchAll(
    /(\d+(?:[.,]\d+)?)\s*(kgr|kg|grs|gr|g|lts|lt|l|ml|cc|cm3)(?![a-z0-9])/gi
  )];
  const ultima = partes.at(-1);
  return ultima ? medida(ultima[1], ultima[2]) : null;
}

export function medidaDeFila(fila, cadena) {
  // Carrefour pone "1 UNI" como presentación y el tamaño real como referencia.
  return cadena === "carrefour"
    ? medida(fila.productos_cantidad_referencia, fila.productos_unidad_medida_referencia)
    : medida(fila.productos_cantidad_presentacion, fila.productos_unidad_medida_presentacion);
}

// Gana el tamaño en el que coinciden más fuentes. Es dudoso si ninguna coincide.
export function elegirMedida(medidas) {
  const grupos = [];

  medidas.filter(Boolean).forEach(m => {
    const grupo = grupos.find(g =>
      g.unidad === m.unidad && Math.abs(g.valor - m.valor) <= g.valor * 0.03
    );
    if (grupo) grupo.votos++;
    else grupos.push({ ...m, votos: 1 });
  });

  if (!grupos.length) return null;
  const [mejor, segundo] = [...grupos].sort((a, b) => b.votos - a.votos);
  return {
    valor: mejor.valor,
    unidad: mejor.unidad,
    dudosa: Boolean(segundo) && segundo.votos === mejor.votos
  };
}

function fechaIso(texto) {
  if (/^\d{4}/.test(texto)) return texto;
  const [dia, mes, anio] = texto.split("/");
  return `${anio}-${mes}-${dia}`;
}

export function leerPromo(precio, leyenda, lista) {
  const valor = Number(precio);
  if (!(valor > 0) || valor >= lista) return null;

  const texto = leyenda.replace(/\s+/g, " ").trim();
  const fechas = texto.match(/\d{2}\/\d{2}\/\d{4}|\d{4}-\d{2}-\d{2}/g) || [];
  const minimo = texto.match(/llevando (\d+)/i);

  return {
    precio: valor,
    texto,
    desde: fechas.length > 1 ? fechaIso(fechas[0]) : null,
    hasta: fechas.length ? fechaIso(fechas.at(-1)) : null,
    minimo: minimo ? Number(minimo[1]) : 1
  };
}

export function leerComercio(datos, localidad) {
  const archivos = Object.fromEntries(
    leerZip(datos).map(e => [e.nombre.split("/").pop().toLowerCase(), e])
  );
  if (!archivos["comercio.csv"]) return null;

  const comercio = leerTabla(archivos["comercio.csv"].abrir());
  const cuit = comercio[0]?.comercio_cuit.replace(/\D/g, "");
  const cadena = CADENAS.find(c => c.cuit === cuit);
  if (!cadena) return null;

  const sucursales = leerTabla(archivos["sucursales.csv"].abrir())
    .filter(s => localidad.test(s.sucursales_localidad))
    .map(s => ({
      prefijo: `${s.id_comercio}|${s.id_bandera}|${s.id_sucursal}`,
      id: `${cadena.id}-${s.id_bandera}-${s.id_sucursal}`,
      cadena: cadena.id,
      nombre: s.sucursales_nombre.trim(),
      direccion: `${s.sucursales_calle} ${s.sucursales_numero}`.replace(/ 0$/, "").trim()
    }));

  const productos = archivos["productos.csv"].abrir();
  const columnas = productos
    .toString("utf8", 0, productos.indexOf(10))
    .replace(/^\uFEFF|\r$/g, "")
    .split("|");

  const filas = [];
  let sinCodigo = 0;

  for (const sucursal of sucursales) {
    for (const fila of filasDeSucursal(productos, columnas, sucursal.prefijo)) {
      const lista = Number(fila.productos_precio_lista);
      if (!(lista > 0)) continue;

      // Lo que se vende por peso usa un código propio de cada cadena: se guarda
      // con el nombre de la cadena adelante, para no mezclarlo con otra.
      const propio = fila.productos_ean !== "1";
      if (propio) sinCodigo++;
      else if (!/^\d{8,14}$/.test(fila.id_producto)) continue;

      filas.push({
        sucursal: sucursal.id,
        ean: propio
          ? `${cadena.id}-${fila.id_producto}`
          : fila.id_producto.replace(/^0+(?=\d{8})/, ""),
        nombre: fila.productos_descripcion.replace(/\s+/g, " ").trim(),
        marca: fila.productos_marca.trim(),
        medida: medidaDeFila(fila, cadena.id),
        lista,
        promos: [
          leerPromo(fila.productos_precio_unitario_promo1, fila.productos_leyenda_promo1, lista),
          leerPromo(fila.productos_precio_unitario_promo2, fila.productos_leyenda_promo2, lista)
        ].filter(Boolean)
      });
    }
  }

  return { cadena, sucursales, filas, sinCodigo };
}

// Un precio varias veces distinto al de otra cadena suele ser un error de carga.
const DIFERENCIA_MAXIMA = 4;

function preciosDudosos(precios) {
  const listas = Object.values(precios).map(([lista]) => lista);
  return Math.max(...listas) > Math.min(...listas) * DIFERENCIA_MAXIMA;
}

export function armarCatalogo(comercios) {
  const orden = CADENAS.map(c => c.id);
  const leyendas = [];
  const indiceLeyenda = new Map();
  const porEan = new Map();

  function guardarLeyenda({ texto, desde, hasta, minimo }) {
    if (!indiceLeyenda.has(texto)) {
      indiceLeyenda.set(texto, leyendas.length);
      leyendas.push({ texto, desde, hasta, minimo });
    }
    return indiceLeyenda.get(texto);
  }

  const ordenados = [...comercios].sort(
    (a, b) => orden.indexOf(a.cadena.id) - orden.indexOf(b.cadena.id)
  );

  for (const { cadena, filas } of ordenados) {
    for (const f of filas) {
      if (!porEan.has(f.ean)) porEan.set(f.ean, { fuentes: new Map(), precios: {} });
      const p = porEan.get(f.ean);
      if (!p.fuentes.has(cadena.id)) p.fuentes.set(cadena.id, f);
      p.precios[f.sucursal] = f.promos.length
        ? [f.lista, f.promos.map(x => [x.precio, guardarLeyenda(x)])]
        : [f.lista];
    }
  }

  const productos = [...porEan].map(([ean, { fuentes, precios }]) => {
    const filas = [...fuentes.values()];
    const medidaElegida = elegirMedida(
      filas.flatMap(f => [f.medida, medidaDeTexto(f.nombre)])
    );

    return {
      ean,
      nombre: filas[0].nombre,
      marca: filas.map(f => f.marca).find(m => m && !/^(sin marca|s\/m|sm)$/i.test(m)) || "",
      medida: medidaElegida && [medidaElegida.valor, medidaElegida.unidad],
      ...(medidaElegida?.dudosa && { medidaDudosa: true }),
      ...(preciosDudosos(precios) && { precioDudoso: true }),
      precios
    };
  });

  return {
    sucursales: ordenados.flatMap(c => c.sucursales.map(s => ({
      id: s.id, cadena: s.cadena, nombre: s.nombre, direccion: s.direccion
    }))),
    leyendas,
    productos
  };
}

// Versión para la app: junta las sucursales con el mismo precio y usa posiciones
// en lugar de nombres. La lee `src/services/hogar.js`.
// Cada producto: [ean, nombre, marca, medida, dudas, [[sucursales, lista, promos]]],
// con dudas = 1 si es dudosa la medida, más 2 si es dudoso el precio.
export function compactar({ fecha, avisos, sucursales, leyendas, productos }) {
  const posicion = new Map(sucursales.map((s, i) => [s.id, i]));

  return {
    fecha,
    avisos,
    sucursales: sucursales.map(({ id, cadena }) => ({ id, cadena })),
    leyendas,
    productos: productos.map(p => {
      const grupos = new Map();
      Object.entries(p.precios).forEach(([sucursal, precio]) => {
        const clave = JSON.stringify(precio);
        if (!grupos.has(clave)) grupos.set(clave, [[], ...precio]);
        grupos.get(clave)[0].push(posicion.get(sucursal));
      });
      const dudas = (p.medidaDudosa ? 1 : 0) + (p.precioDudoso ? 2 : 0);
      return [p.ean, p.nombre, p.marca, p.medida || 0, dudas, [...grupos.values()]];
    })
  };
}

function contarPorCadena({ sucursales, productos }) {
  const cantidades = {};
  productos.forEach(p => {
    const cadenas = new Set(p[5].flatMap(([donde]) => donde.map(i => sucursales[i].cadena)));
    cadenas.forEach(c => { cantidades[c] = (cantidades[c] || 0) + 1; });
  });
  return cantidades;
}

const DIAS_DE_ESPERA = 3;
const PROPORCION_MINIMA = 0.7;

// Compara dos versiones reducidas. Devuelve por qué conviene quedarse con la anterior,
// o null. Si a un supermercado le faltan precios se espera unos días a que los vuelva a
// informar; después se publica igual, para que los demás no queden viejos.
export function revisarCambio(nueva, anterior) {
  const dias = (new Date(nueva.fecha) - new Date(anterior.fecha)) / 86400000;
  if (dias < 0) return `los precios nuevos (${nueva.fecha}) son más viejos que los publicados (${anterior.fecha})`;
  if (dias > DIAS_DE_ESPERA) return null;

  const antes = contarPorCadena(anterior);
  const ahora = contarPorCadena(nueva);
  const incompletas = CADENAS.filter(({ id }) => (ahora[id] || 0) < (antes[id] || 0) * PROPORCION_MINIMA);
  if (!incompletas.length) return null;

  const detalle = incompletas.map(({ id, nombre }) => `${nombre} pasó de ${antes[id]} a ${ahora[id] || 0} productos`);
  return `${detalle.join("; ")}. Se conservan los del ${anterior.fecha}`;
}
