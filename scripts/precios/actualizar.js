// Arma precios/comodoro.json con los precios oficiales del día.
//
//   node scripts/precios/actualizar.js                    baja el archivo más nuevo
//   node scripts/precios/actualizar.js --archivo x.zip    usa uno ya bajado
//
// Para la actualización diaria (.github/workflows/precios.yml):
//   --anterior a.json   lo ya publicado: si no hay nada nuevo termina, y si faltan
//                       precios da error
//   --salida b.json     escribe solo la versión de la app, en ese archivo
//   --esperar 300       hasta esa cantidad de minutos, espera los precios del día y
//                       reintenta cada media hora
//
// No usa claves ni toca Firestore.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import process from "node:process";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import { setTimeout as esperar } from "node:timers/promises";
import { estaAlDia, proximaBusqueda, tocaBuscar } from "./horario.js";
import { armarCatalogo, CADENAS, compactar, leerComercio, leerZip, revisarCambio } from "./sepa.js";

const FICHA = "https://datos.produccion.gob.ar/api/3/action/package_show?id=sepa-precios";
const LOCALIDAD = /comodoro rivadavia/i;
const DIAS_MAXIMOS = 3;
const MINIMO_PRODUCTOS = 1000;
const INTENTOS_DESCARGA = 3;
// Un archivo que bajó entero y vino mal se vuelve a bajar una vez; después se espera otro.
const DESCARGAS_POR_ARCHIVO = 2;
const SALIDA = path.join("precios", "comodoro.json");
// Versión reducida que publica la app.
const SALIDA_APP = path.join("public", "datos", "comodoro.json");

async function buscarUltimo() {
  const ficha = await fetch(FICHA, { signal: AbortSignal.timeout(30000) });
  if (!ficha.ok) throw new Error(`no se pudo consultar Precios Claros (HTTP ${ficha.status})`);

  const { result } = await ficha.json();
  const [ultimo] = result.resources
    .filter(r => /sepa_\w+\.zip$/.test(r.url))
    .sort((a, b) => String(b.last_modified).localeCompare(String(a.last_modified)));
  if (!ultimo) throw new Error("Precios Claros no tiene archivos publicados");

  return ultimo;
}

// Si se corta, vuelve a empezar.
async function bajar(ultimo, destino) {
  for (let intento = 1; ; intento++) {
    try {
      return await bajarUnaVez(ultimo, destino);
    } catch (error) {
      if (intento === INTENTOS_DESCARGA) throw error;
      console.warn(`Se cortó la descarga (${error.message}). Se intenta de nuevo.`);
      await esperar(60000);
    }
  }
}

async function bajarUnaVez(ultimo, destino) {
  console.log(`Bajando ${path.basename(ultimo.url)}. Pesa más de 300 MB y puede tardar varios minutos.`);
  const respuesta = await fetch(ultimo.url, { signal: AbortSignal.timeout(15 * 60000) });
  if (!respuesta.ok) throw new Error(`no se pudo bajar el archivo (HTTP ${respuesta.status})`);
  await pipeline(Readable.fromWeb(respuesta.body), fs.createWriteStream(destino));

  const total = Number(respuesta.headers.get("content-length"));
  const bajado = fs.statSync(destino).size;
  if (total && bajado !== total) throw new Error(`llegaron ${bajado} de ${total} bytes`);
}

function procesar(archivo) {
  const comercios = [];
  const avisos = [];
  let fecha = null;

  for (const entrada of leerZip(fs.readFileSync(archivo))) {
    if (!entrada.nombre.endsWith(".zip")) continue;
    fecha ??= entrada.nombre.match(/\d{4}-\d{2}-\d{2}/)?.[0];

    // Algunos comercios publican archivos vacíos o dañados: no frenan al resto.
    try {
      const comercio = leerComercio(entrada.abrir(), LOCALIDAD);
      if (comercio) comercios.push(comercio);
    } catch (error) {
      console.warn(`Se omitió ${path.basename(entrada.nombre)}: ${error.message}`);
    }
  }

  if (!fecha) throw new Error("el archivo no indica la fecha de los precios");
  const dias = Math.floor((Date.now() - new Date(`${fecha}T00:00:00-03:00`)) / 86400000);
  if (dias > DIAS_MAXIMOS) throw new Error(`los precios son del ${fecha}, de hace ${dias} días`);

  const confiables = comercios.filter(c => {
    const cantidad = new Set(c.filas.map(f => f.ean)).size;
    console.log(`${c.cadena.nombre}: ${c.sucursales.length} sucursales, ${cantidad} productos (${c.sinCodigo} precios sin código común)`);
    return cantidad >= MINIMO_PRODUCTOS;
  });

  CADENAS.forEach(({ id, nombre }) => {
    if (!confiables.some(c => c.cadena.id === id)) {
      avisos.push(`Sin precios confiables de ${nombre} el ${fecha}`);
    }
  });
  if (!confiables.length) throw new Error("ninguna cadena tiene precios confiables");

  return { fecha, generado: new Date().toISOString(), avisos, ...armarCatalogo(confiables) };
}

function parametro(nombre) {
  const i = process.argv.indexOf(nombre);
  return i > 0 ? process.argv[i + 1] : null;
}

function leerAnterior(archivo) {
  return archivo && fs.existsSync(archivo) ? JSON.parse(fs.readFileSync(archivo, "utf8")) : null;
}

const descargas = new Map();

// Devuelve true si escribió precios nuevos.
async function actualizar({ propio, salida, anterior }) {
  const ultimo = propio ? null : await buscarUltimo();
  const fuente = ultimo?.last_modified || null;
  if (fuente && anterior?.fuente === fuente) {
    console.log(`No hay precios nuevos: ya están publicados los del ${anterior.fecha}`);
    return false;
  }
  if (descargas.get(fuente) >= DESCARGAS_POR_ARCHIVO) {
    throw new Error("el archivo oficial sigue siendo el que vino incompleto");
  }

  const carpeta = propio ? null : fs.mkdtempSync(path.join(os.tmpdir(), "sepa-"));
  const archivo = propio || path.join(carpeta, "sepa.zip");

  try {
    if (!propio) {
      await bajar(ultimo, archivo);
      descargas.set(fuente, (descargas.get(fuente) || 0) + 1);
    }
    const catalogo = procesar(archivo);
    const reducido = { ...compactar(catalogo), generado: catalogo.generado, fuente };
    if (anterior) {
      const problema = revisarCambio(reducido, anterior);
      if (problema) throw new Error(problema);
    }

    // Se escribe aparte y se renombra: si algo falla, queda el archivo anterior.
    const archivos = salida ? [[salida, reducido]] : [[SALIDA, catalogo], [SALIDA_APP, reducido]];
    for (const [destino, datos] of archivos) {
      fs.mkdirSync(path.dirname(destino), { recursive: true });
      fs.writeFileSync(`${destino}.tmp`, JSON.stringify(datos));
      fs.renameSync(`${destino}.tmp`, destino);
    }

    catalogo.avisos.forEach(a => console.warn(`AVISO: ${a}`));
    const mb = (fs.statSync(archivos[0][0]).size / 1e6).toFixed(1);
    console.log(`Listo: ${archivos[0][0]}, ${catalogo.productos.length} productos, ${mb} MB, precios del ${catalogo.fecha}`);
    return true;
  } finally {
    if (!propio) {
      fs.rmSync(archivo, { force: true });
      fs.rmdirSync(carpeta);
    }
  }
}

async function main() {
  const opciones = {
    propio: parametro("--archivo"),
    salida: parametro("--salida"),
    anterior: leerAnterior(parametro("--anterior"))
  };
  const minutos = Number(parametro("--esperar") || 0);
  if (!minutos) return actualizar(opciones);

  const limite = Date.now() + minutos * 60000;
  const publicada = opciones.anterior?.fecha;
  let fallo = null;

  while (!estaAlDia(publicada, Date.now())) {
    if (tocaBuscar(publicada, Date.now())) {
      try {
        fallo = null;
        if (await actualizar(opciones)) return;
      } catch (error) {
        fallo = error;
        console.warn(`No se pudo: ${error.message}`);
      }
    }

    const proxima = proximaBusqueda(Date.now());
    if (proxima > limite) break;
    console.log(`Próximo intento: ${new Date(proxima).toLocaleTimeString("es-AR", { timeZone: "America/Argentina/Buenos_Aires", hourCycle: "h23" })}`);
    await esperar(proxima - Date.now());
  }

  if (fallo) throw fallo;
  console.log(`Quedan publicados los precios del ${publicada}`);
}

main().catch(error => {
  console.error(`No se actualizaron los precios: ${error.message}`);
  process.exitCode = 1;
});
