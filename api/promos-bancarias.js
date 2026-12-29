// Promociones bancarias que publica cada supermercado en su web. Solo consulta datos
// públicos: no usa claves ni cuentas. La Anónima bloquea las consultas automáticas.
//
//   /api/promos-bancarias?cadena=carrefour&dia=2026-12-23
//
// `dia` no filtra: hace que Vercel no responda con lo que guardó el día anterior.
//
// Cada promoción: { id, porcentaje, cuotas, titulo, detalle, medio, dias, desde, hasta, lugar }
//   `medio`: texto donde se busca el banco o la billetera (src/utils/bancos.js)
//   `dias`: de 1 (lunes) a 7. `lugar`: "web", "local", o null si no lo aclara.
//   `presencial`: si vale comprando en la sucursal.
//   `cuenta`: en las de Banco Patagonia, para qué cuenta es: { tipo, sueldo }.
//   `banco`: en las de MODO, si la letra chica dice que son solo de un banco: "banco nacion".
//   `programa`: "MasClub", si es para sus socios. `excluye`: lo que queda afuera, en texto.
//   `locales`: solo en la Coope, los números de sucursal donde vale.
const DIAS = ["monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "sunday"];

async function pedir(direccion) {
  const respuesta = await fetch(direccion, { signal: AbortSignal.timeout(9000) });
  if (!respuesta.ok) throw new Error(`HTTP ${respuesta.status}`);
  return respuesta.json();
}

// Sin espacios de más ni los códigos que remiten a la letra chica: "(MP)*".
function limpiar(texto) {
  return String(texto ?? "")
    .replace(/\(+[A-Z0-9-]{1,7}\)\*?/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

const sinTildes = texto => String(texto ?? "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/\s+/g, " ");

// "tarjetas Mastercard del Banco Nación", "emitida por Banco Hipotecario". No es "bancos adheridos".
export function leerBancoDeModo({ title, sub_title: sub, img_card: imagen, legal }) {
  if (!/modo/.test(sinTildes(`${title} ${sub} ${imagen}`))) return null;
  return sinTildes(legal).match(/(?:emitid\w+ por(?: el)?|\bdel?) (banco (?:de la |del |de )?(?!emisor|central|adherid|que |para )[a-z]+)/)?.[1] || null;
}

// Banco Patagonia da un descuento distinto por cuenta: "clasica", "plus" o "singular". `sueldo`: si es
// para quien cobra ahí (true), para quien no (false) o para los dos (null). Las condiciones lo dicen con
// todas las letras, pero a veces juntan varias promos: ahí vale el título. Si no está claro, no se informa.
export function leerCuentaPatagonia({ title, sub_title: sub, img_card: imagen, legal }) {
  const plano = sinTildes;
  if (!/patagonia/.test(plano(imagen))) return null;
  const tipoDe = palabra => (palabra.startsWith("clasic") ? "clasica" : palabra);

  const enLegal = [...plano(legal).matchAll(/exclusivo para clientes con (plan sueldo )?cartera (?:general )?patagonia (clasic[oa]|plus|singular)/g)];
  const nombradas = [...plano(legal).matchAll(/exclusivo para clientes con plan sueldo\./g)].length + enLegal.length;
  if (nombradas === 1 && enLegal.length) return { tipo: tipoDe(enLegal[0][2]), sueldo: Boolean(enLegal[0][1]) };

  const texto = plano(`${title} ${sub}`);
  const conSueldo = texto.match(/plan sueldo( plus| singular)?/);
  if (conSueldo) return { tipo: conSueldo[1]?.trim() || "clasica", sueldo: true };
  const [, tipo] = texto.match(/con (clasica|plus|singular) credito/) || [];
  return tipo ? { tipo, sueldo: null } : null;
}

// Carrefour y MasOnline usan los mismos campos; Carrefour los manda todos como texto.
function leerComun(x) {
  const si = campo => x[campo] === true || x[campo] === "true";
  const numero = campo => Number(x[campo]) || null;
  const texto = campo => (x[campo] === "null" ? "" : limpiar(x[campo]));
  const cuenta = leerCuentaPatagonia(x);
  const banco = leerBancoDeModo(x);
  return {
    id: x.id,
    ...(cuenta && { cuenta }),
    ...(banco && { banco }),
    porcentaje: numero("discount_percentage"),
    cuotas: numero("discount_percentage") ? null : numero("discounts_amount_installments"),
    titulo: texto("title"),
    detalle: texto("sub_title"),
    medio: [x.title, x.sub_title, x.img_card, x.img_card_2].filter(t => t && t !== "null").join(" "),
    dias: DIAS.flatMap((d, i) => (si(d) ? [i + 1] : [])),
    desde: x.active_from.slice(0, 10),
    // ✅ termina a las 0 del día siguiente
    hasta: new Date(new Date(x.active_to) - 1000).toISOString().slice(0, 10)
  };
}

// Lo que queda afuera, de las condiciones completas. Puede estar en más de un lugar.
function leerExclusiones(legal) {
  const partes = limpiar(legal).split(/(?:quedan )?exclu[ií]d[oa]s?|se excluyen|excluyen|no incluye/i).slice(1);
  return partes
    .map(p => p.split(/para m[aá]s info|(?:no )?acumulable|no v[aá]lid|otorga|m[ií]nimo de|no aplica|la promoci[oó]n/i)[0])
    .map(p => p.replace(/^ de (la promoci[oó]n|los descuentos)|^ del descuento/i, "").replace(/^[\s:,.*]+|[\s:,.*]+$/g, ""))
    .filter(Boolean).join("; ").toLowerCase().slice(0, 1500);
}

async function leerCarrefour() {
  const extensiones = {
    persistedQuery: {
      version: 1,
      sha256Hash: "a0d4b1a173de19eaa40b6dc09774b09b05873b4a9a4f25bc7714130ae3207526",
      sender: "valtech.carrefourar-bank-promotions@0.x",
      provider: "valtech.carrefourar-bank-promotions@0.x"
    }
  };
  const parametros = new URLSearchParams({
    operationName: "GetPromotions", variables: "{}", extensions: JSON.stringify(extensiones)
  });
  const { data } = await pedir(`https://www.carrefour.com.ar/_v/public/graphql/v1?${parametros}`);

  return data.bankPromotions
    .map(p => Object.fromEntries(p.fields.map(f => [f.key, f.value])))
    // ✅ las que son solo de Maxi Carrefour no valen en los demás
    .filter(x => [x.ecommerce, x.hyper, x.market, x.express].includes("true"))
    .map(x => ({
      ...leerComun(x),
      excluye: leerExclusiones(x.legal),
      lugar: x.ecommerce === "true" ? "web" : "local",
      presencial: [x.hyper, x.market, x.express].includes("true")
    }));
}

function esMasClub(x) {
  return x.isMasClub === true || /mas ?club/i.test(`${x.title} ${x.sub_title} ${x.img_card}`.replace(/_/g, " "));
}

// Lo que queda afuera y el último día salen de las condiciones: la fecha del sistema
// corta un día antes ("hasta el 31/12/2026 inclusive" figura como 31 a las 0).
function leerMasClub(x) {
  const legal = limpiar(x.legal);
  const [, lista = ""] = legal.match(/exclu[ií]dos\b[^:]*:\s*(.*)/i) || [];
  const [, dia, mes, anio] = legal.match(/(?:hasta el|al) (\d{2})\/(\d{2})\/(\d{4})/i) || [];
  const segunLegal = dia ? `${anio}-${mes}-${dia}` : "";
  const { hasta } = leerComun(x);
  return {
    programa: "MasClub",
    excluye: lista.replace(/^-?\s*no incluye:?\s*/i, "").slice(0, 1500),
    hasta: segunLegal === x.active_to.slice(0, 10) ? segunLegal : hasta
  };
}

async function leerMasOnline() {
  const campos = [
    "id", "title", "sub_title", "discount_percentage", "discounts_amount_installments",
    "img_card", "active_from", "active_to", "ecommerce", "isMasClub", "validText", "legal", ...DIAS
  ];
  const promos = await pedir(
    "https://www.masonline.com.ar/_v/private/gdn-services/content/banks-promotions"
    + `?_fields=${campos}&_from=0&_to=999&_where=${encodeURIComponent("active=true")}`
  );
  return promos
    // ✅ MasGo es otra cadena, sin sucursal en Comodoro. "MasClub_MasGo" también es de ellos.
    .filter(x => !/mas ?go(?![a-z])/i.test(`${x.title} ${x.sub_title} ${x.img_card} ${x.validText}`.replace(/_/g, " ")))
    .map(x => ({
      ...leerComun(x),
      ...(esMasClub(x) && leerMasClub(x)),
      lugar: x.ecommerce ? "web" : /exclusivo en sucursales/i.test(x.sub_title) ? "local" : null,
      // ✅ acá `ecommerce` es solo online
      presencial: !x.ecommerce
    }));
}

// Lo aclara solo en el texto: "compras presenciales", "venta no presencial", "programando tu entrega".
function valeEnLocal(texto) {
  if (/no presencial|exclusiv\w+ (para )?(compras? )?(online|en (el|la) (sitio )?web)/i.test(texto)) return false;
  if (/presencial|tiendas? f[ií]sica|\blocal(es)?\b/i.test(texto)) return true;
  return !/online|\bweb\b|jumbo\.com|programa(r|ndo)/i.test(texto);
}

async function leerJumbo() {
  const { value } = await pedir(
    "https://www.jumbo.com.ar/api/dataentities/JN/documents/bankDiscount?_fields=value,id&an=jumboargentina"
  );
  const fecha = segundos => new Date((segundos - 3 * 3600) * 1000).toISOString().slice(0, 10);
  // ✅ la misma lista trae Disco, Vea, otras ciudades y las promociones de electrodomésticos
  return JSON.parse(value).flatMap((x, i) => {
    const titulo = limpiar(`${x.discountText || ""} ${x.installmentsText || ""}`.replace("undefined", ""));
    const propia = x.websites?.some(w => w.startsWith("jumbo"))
      && (!x.stores?.length || x.stores.some(s => /comodoro/i.test(s.name)));
    const deElectro = /electro/i.test(titulo)
      || /(cuotas sin inter[eé]s|\d{4}) en (productos seleccionados de |toda la compra de )?electro/i.test(x.info)
      || /televisores|en productos seleccionados de electro/i.test(x.info);
    if (!propia || deElectro || !x.days?.length || !x.banks?.length) return [];

    const valor = Math.round(Number(x.discount)) || null;
    // ✅ "25 % y 3 cuotas" es un porcentaje
    const enCuotas = /^[^%]*cuotas/i.test(x.discountText)
      && !new RegExp(`\\b${valor} ?%`).test(x.info);
    const enPlata = /\$/.test(x.discountText);
    return [{
      id: `jumbo-${i}`,
      porcentaje: enCuotas || enPlata ? null : valor,
      cuotas: enCuotas ? valor : null,
      titulo: enPlata ? `${valor} ${titulo}` : titulo.replace(/^%\s*/, ""),
      detalle: limpiar(x.info),
      medio: x.banks.map(b => b.name).join(" "),
      dias: x.days.map(d => Number(d) || 7),
      desde: fecha(x.dateStart),
      hasta: fecha(x.dateEnd),
      lugar: /online|\bweb\b|jumbo\.com/i.test(`${titulo} ${x.info}`)
        ? "web"
        : /exclusivo para compras presenciales|v[aá]lido para compras presenciales/i.test(x.info) ? "local" : null,
      presencial: valeEnLocal(`${titulo} ${x.info}`)
    }];
  });
}

async function leerCoope() {
  const { datos } = await pedir("https://api.lacoopeencasa.coop/api/contenido/promociones_bancarias");
  // El porcentaje y el tope están solo en la imagen.
  return datos.map(x => ({
    id: x.id_promocion_bancaria,
    porcentaje: null,
    cuotas: null,
    titulo: limpiar(x.descripcion).replace(/\bCSI\b/, "cuotas sin interés"),
    detalle: "",
    medio: `${x.descripcion} ${x.descripcion_banco}`,
    dias: x.dias.split(",").map(Number),
    desde: x.fecha_desde,
    hasta: x.fecha_hasta,
    lugar: "web",
    presencial: true,
    locales: x.id_local.split(","),
    imagen: x.imagen_detalle?.url
  }));
}

const LECTORES = { carrefour: leerCarrefour, masonline: leerMasOnline, jumbo: leerJumbo, cooperativa: leerCoope };

export async function consultarPromos(cadena) {
  const hoy = new Date(Date.now() - 3 * 3600000).toISOString().slice(0, 10);
  return (await LECTORES[cadena]()).filter(p => p.hasta >= hoy);
}

export default async function handler(req, res) {
  const cadena = String(req.query.cadena);
  if (!Object.hasOwn(LECTORES, cadena)) return res.status(400).json({ error: "Pedido inválido" });

  try {
    const promos = await consultarPromos(cadena);
    res.setHeader("Cache-Control", "public, max-age=1800, s-maxage=10800");
    res.status(200).json(promos);
  } catch (error) {
    console.error(cadena, error.message);
    res.status(502).json({ error: "No se pudieron consultar las promociones" });
  }
}
