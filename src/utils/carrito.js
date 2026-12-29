import { describirCon } from "./bancos";
import { calcularCantidades } from "./buscador";
import { preciosPorSupermercado } from "./comparador";
import { describirOpcion } from "./marcas";
import { enKilos, fechaCorta, pesos } from "./formato";
import { EN_LOCAL, SUPERMERCADOS } from "./opciones";
import { sumarPlus } from "./plus";
import { buscarIgual } from "./similares";
import { programaUsado } from "./tenencias";

const MAXIMO_LUGARES = 3;

export const nombreDe = producto => describirOpcion({ ...producto, nombre: producto.nombreWeb || producto.nombre });

// Lo que cuesta cada producto del carrito en cada supermercado, por la cantidad que se lleva.
// `items`: [{ ean, cantidad, kilos }], con `kilos` si va por peso y ya se sabe cuánto se lleva. `datos`: los de `buscarPrecios()`, con `local` si se compra en la sucursal.
export function cotizar(items, datos) {
  const productos = items.map(i => datos.catalogo.porEan.get(i.ean)).filter(Boolean);
  const cantidades = Object.fromEntries(items.map(i => [i.ean, i.cantidad]));
  const kilosDe = Object.fromEntries(items.map(i => [i.ean, i.kilos]));
  const calcular = (local, piezas = []) => {
    const propios = { ...datos, local, unidades: 1 };
    const consultar = preciosPorSupermercado(propios);
    return calcularCantidades(productos.map((producto, i) => {
      const { precios, agotados } = consultar(producto, 1);
      return { producto, agotados, pieza: piezas[i], precios: sumarPlus(precios, producto, datos.plus, datos.hoy, datos.opciones, 1) };
    }), cantidades, propios);
  };
  const porWeb = calcular(false);
  // ✅ de a cuántos kilos se lleva lo que va por peso, solo lo informa la web
  const cotizados = datos.local ? calcular(true, porWeb.map(r => kilosDe[r.producto.ean] || r.pieza)) : porWeb;
  return cotizados.map(r => ({ ...r, cantidad: cantidades[r.producto.ean] }));
}

function combinaciones(lista, cuantos) {
  if (!cuantos) return [[]];
  return lista.flatMap((x, i) => combinaciones(lista.slice(i + 1), cuantos - 1).map(c => [x, ...c]));
}

// Reparte entre esos supermercados, cada producto donde `costo(r, cadena)` es menor. Nadie queda con menos de
// `minimo` productos, salvo que haya uno que valga la pena por sí solo. null: no se puede.
function repartir(renglones, cadenas, costo, minimo) {
  // ✅ también se prueba arrancar llevando a cada lugar uno de los que valen la pena
  const arranques = [null, ...renglones.filter(r => r.valeIr).flatMap(r => cadenas.filter(c => r.enCadena[c]).map(c => [r, c])).slice(0, 30)];
  const gasto = partes => partes.reduce((t, p) => t + p.renglones.reduce((s, r) => s + costo(r, p.cadena), 0), 0);
  return arranques.map(a => repartirDesde(a, renglones, cadenas, costo, minimo)).filter(Boolean)
    .sort((a, b) => gasto(a) - gasto(b))[0] || null;
}

function repartirDesde(arranque, renglones, cadenas, costo, minimo) {
  const destino = new Map();
  renglones.forEach(r => {
    const donde = cadenas.filter(c => r.enCadena[c]).sort((a, b) => costo(r, a) - costo(r, b));
    if (donde.length) destino.set(r, donde[0]);
  });
  if (arranque) destino.set(...arranque);
  const de = cadena => [...destino].filter(([, c]) => c === cadena).map(([r]) => r);
  const alcanza = cadena => de(cadena).length >= minimo || de(cadena).some(r => r.valeIr);

  for (const cadena of cadenas) {
    // ✅ para llegar al mínimo se pasa lo que menos encarece, sin dejar corto a otro
    while (!alcanza(cadena)) {
      const [mover] = [...destino]
        .filter(([r, c]) => c !== cadena && r.enCadena[cadena] && (de(c).length > minimo || de(c).some(o => o !== r && o.valeIr)))
        .sort(([a, x], [b, y]) => (costo(a, cadena) - costo(a, x)) - (costo(b, cadena) - costo(b, y)));
      if (!mover) return null;
      destino.set(mover[0], cadena);
    }
  }
  if (!cadenas.every(alcanza)) return null;

  // ✅ al completar el mínimo puede quedar algo mejor ubicado: se prueba mover uno o intercambiar dos
  const probar = cambios => {
    const antes = cambios.map(([r]) => [r, destino.get(r)]);
    cambios.forEach(([r, c]) => destino.set(r, c));
    if (cadenas.every(alcanza)) return true;
    antes.forEach(([r, c]) => destino.set(r, c));
    return false;
  };
  const mudanzas = [...destino.keys()].flatMap(r => cadenas.filter(c => r.enCadena[c]).map(c => [r, c]));
  const mejorar = () => {
    // ✅ lo que ahorra cada una se calcula una vez: con listas largas son miles de pares
    const ahorros = mudanzas.map(([r, c]) => costo(r, destino.get(r)) - costo(r, c));
    for (let a = 0; a < mudanzas.length; a++) {
      if (ahorros[a] > 0.5 && probar([mudanzas[a]])) return true;
      for (let b = a + 1; b < mudanzas.length; b++) {
        if (ahorros[a] + ahorros[b] > 0.5 && mudanzas[a][0] !== mudanzas[b][0] && probar([mudanzas[a], mudanzas[b]])) return true;
      }
    }
    return false;
  };
  while (mejorar());

  return cadenas.map(cadena => ({ cadena, renglones: de(cadena) }));
}

function armarPlan(renglones, partes, descontar) {
  const lugares = partes.map(({ cadena, renglones: propios }) => {
    const compras = propios.map(r => ({ ...r.enCadena[cadena], ean: r.producto.ean, producto: r.producto, cantidad: r.cantidad, ...(r.pieza && { pieza: r.pieza }) }));
    const subtotal = compras.reduce((t, c) => t + c.total, 0);
    const promo = descontar(cadena, compras);
    return { cadena, compras, subtotal, promo, total: promo ? promo.total : subtotal };
  });
  const total = lugares.reduce((t, l) => t + l.total, 0);
  const puestos = new Set(lugares.flatMap(l => l.compras.map(c => c.ean)));
  return {
    lugares,
    total,
    // ✅ para comparar: como si en todos se llevara el mismo tamaño
    comparable: total + lugares.reduce((t, l) => t + l.compras.reduce((s, c) => s + c.total * ((c.factor ?? 1) - 1), 0), 0),
    faltan: renglones.filter(r => !puestos.has(r.producto.ean))
  };
}

// Primero lo que resuelve más productos y después lo más barato.
const compararPlanes = (a, b) => a.faltan.length - b.faltan.length || a.comparable - b.comparable;

// Dónde comprar todo el carrito: { uno: [un plan por supermercado], varios: [el mejor de 2, el mejor de 3] }.
// En `varios` va solo lo que mejora a los que tienen menos paradas.
// `cotizados`: lo que devuelve `cotizar()`, con `valeIr`. Un precio puede traer `factor`, si es de otro tamaño. `unitario(cadena, precio, producto)`: con su promo.
// `descontar(cadena, compras)`: la promo sobre toda la compra, como `estimarCompra()`.
export function armarPlanes(cotizados, { minimo, unitario, descontar }) {
  const renglones = cotizados.map(r => {
    const enCadena = Object.fromEntries(r.precios.map(p => [p.cadena, p]));
    const conPromo = Object.fromEntries(r.precios.map(p => [p.cadena, unitario(p.cadena, p, r.producto) * (p.factor ?? 1)]));
    return { ...r, enCadena, conPromo };
  });
  const cadenas = [...new Set(renglones.flatMap(r => Object.keys(r.enCadena)))];

  const uno = cadenas.map(cadena =>
    armarPlan(renglones, [{ cadena, renglones: renglones.filter(r => r.enCadena[cadena]) }], descontar)
  ).sort(compararPlanes);

  const varios = [];
  let mejor = uno[0];
  for (let n = 2; n <= Math.min(MAXIMO_LUGARES, cadenas.length); n++) {
    const [plan] = combinaciones(cadenas, n).flatMap(grupo =>
      // ✅ la promo puede tener tope: también se prueba repartiendo por el precio sin ella
      [(r, c) => r.conPromo[c], (r, c) => r.enCadena[c].total * (r.enCadena[c].factor ?? 1)].flatMap(costo => {
        const partes = repartir(renglones, grupo, costo, minimo);
        return partes ? [armarPlan(renglones, partes, descontar)] : [];
      })
    ).sort(compararPlanes);
    // ✅ una parada más por monedas no vale la pena
    if (plan && (plan.faltan.length < mejor.faltan.length || (plan.faltan.length === mejor.faltan.length && plan.comparable < mejor.comparable * 0.99))) {
      varios.push(plan);
      mejor = plan;
    }
  }
  return { uno, varios };
}

// El carrito como lo armó la persona. Lo que no está donde lo eligió, va donde salga menos.
export function armarElegido(cotizados, cadenaDe, descontar) {
  const renglones = cotizados.map(r => ({ ...r, enCadena: Object.fromEntries(r.precios.map(p => [p.cadena, p])) }));
  const donde = r => (r.enCadena[cadenaDe(r.producto.ean)] ? cadenaDe(r.producto.ean) : r.precios[0]?.cadena);
  const cadenas = [...new Set(renglones.map(donde).filter(Boolean))];
  return armarPlan(renglones, cadenas.map(cadena => ({ cadena, renglones: renglones.filter(r => donde(r) === cadena) })), descontar);
}

// Los que en Marcas dicen que vale la pena ir solo por ellos.
export function valenIr(productos) {
  return new Set(productos.flatMap(p => (p.marcas || []).filter(m => m.valeIr).flatMap(m => (m.opciones || []).map(o => o.ean))).filter(Boolean));
}

// Con qué nombre lo conoce el hogar, para que sume a sus estadísticas; si no, el del producto.
export function nombreEnHogar(producto, productos, hogar) {
  const propio = productos.find(p => p.marcas?.some(m => m.opciones?.some(o => o.ean === producto.ean)));
  if (propio) return propio.nombre;
  const comprado = hogar?.compras?.find(c => c.ean === producto.ean)?.producto;
  return (comprado && buscarIgual(comprado, productos)?.nombre) || nombreDe(producto);
}

// Cuánto y cómo se paga en un supermercado, para guardarlo y mandarlo. `programas`: utils/tenencias.js. Firestore no acepta `undefined`.
function pagoDe({ cadena, compras, promo, total }, programas) {
  const con = promo?.con || (compras.some(c => c.deBanco) ? programas.banco : "");
  return {
    cadena,
    total: Math.round(total),
    con,
    ahorro: Math.round(promo?.ahorro || 0),
    despues: Boolean(promo?.despues),
    porCuenta: Boolean(promo?.porCuenta),
    programa: programaUsado(compras, programas)
  };
}

// Lista para el historial. `fecha`: el día de las promos, "2026-12-26". `modo`: "presencial" o "web". El detalle va como comentario: así sirve igual para el PDF.
export function listaDelCarrito({ lugares, faltan, total }, modo, nombrar, fecha, programas) {
  const item = ({ producto, cantidad, pieza }, extra) => ({
    producto: nombrar(producto),
    cantidad,
    comentario: nombrar(producto) === nombreDe(producto) ? "" : nombreDe(producto),
    ean: producto.ean,
    ...(producto.porPeso && pieza && { kilos: pieza }),
    ...extra
  });
  return {
    modo,
    total: Math.round(total),
    supermercados: lugares.map(l => l.cadena),
    pagos: lugares.map(l => pagoDe(l, programas)),
    fechaPromos: fecha,
    items: [
      ...lugares.flatMap(l => l.compras.map(c => item(c, { cadena: l.cadena, precio: Math.round(c.total) }))),
      ...faltan.map(r => item(r))
    ]
  };
}

// Cuánto se lleva: "2", o "0,2 kg" si va por peso.
export const cuantoLleva = ({ cantidad, kilos }) => (kilos ? enKilos(cantidad * kilos) : String(cantidad));

export const MODOS_COMPRA = { presencial: "Compra presencial", web: "Compra web" };

export function describirPago({ cadena, total, con, ahorro, despues, porCuenta, programa }, tiendas) {
  const como = !con ? "sin promo" : despues
    ? `${describirCon(con)}: pagás ${pesos(total + ahorro)} y después te devuelven ${pesos(ahorro)}`
    : `${describirCon(con)}${ahorro ? `, ${pesos(ahorro)} menos` : ""}`;
  return `- ${tiendas[cadena]}: ${pesos(total)}, ${como}${porCuenta ? " (depende de tu cuenta: confirmalo)" : ""}${programa ? `. Precios con ${programa}` : ""}`;
}

// Para WhatsApp: qué comprar en cada supermercado, cuánto se paga y con qué. Las guardadas antes no tienen `pagos`.
export function textoDelCarrito({ modo, items, total, pagos = [], fechaPromos }) {
  const tiendas = modo === "presencial" ? EN_LOCAL : SUPERMERCADOS;
  const linea = i => `- ${i.ean ? i.comentario || i.producto : `${i.producto}${i.comentario ? ` (${i.comentario})` : ""}`} x${cuantoLleva(i)}${i.precio ? ` · ${pesos(i.precio)}` : ""}`;
  const cadenas = [...new Set(items.map(i => i.cadena || ""))];
  return [
    MODOS_COMPRA[modo],
    ...cadenas.map(c => `${c ? tiendas[c] : "Sin precio"}:\n${items.filter(i => (i.cadena || "") === c).map(linea).join("\n")}`),
    ...(pagos.length ? [`Cómo pagar${pagos.some(p => p.con) ? `, con las promos del ${fechaCorta(fechaPromos)}` : ""}:\n${pagos.map(p => describirPago(p, tiendas)).join("\n")}`] : []),
    `Total a pagar, estimado: ${pesos(total)}`
  ].join("\n\n");
}
