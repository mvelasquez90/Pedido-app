import { tieneCarrefourBanco } from "./bancos";
import { buscarEquivalentes } from "./equivalentes";
import { limpiarMarcas, proponerMarcas } from "./marcas";
import { medidaComparable } from "./medidas";
import { buscarIgual, normalizarNombre } from "./similares";
import { buscarTipo, opcionesDeTipo } from "./tipos";
import { claveWeb } from "./web";
import { gastosWeb } from "./opciones";

// Comprar algo que solo está en otro supermercado vale un poco más que ahorrar.
const RECARGO_FALTANTE = 1.15;

// Si una web dice que no tiene nada de todo esto, es más probable que esté fallando.
const MINIMO_CONSULTADOS = 5;

// ---------- Lista ----------

// Con "zero" en el comentario va todo a esa variedad; si no, se reparte.
function repartir(cantidad, comentario, marcas, variedades) {
  // ✅ si ya se guardó cuántos de cada una, vale eso mientras coincida con la cantidad
  const guardadas = marcas.map(m =>
    variedades?.find(v => normalizarNombre(v.variedad) === normalizarNombre(m.variedad))?.cantidad || 0
  );
  if (marcas.length > 1 && guardadas.reduce((t, n) => t + n, 0) === cantidad) return guardadas;

  const comunes = marcas.filter(m => !m.soloOferta);
  const repartibles = comunes.length ? comunes : marcas;
  const texto = ` ${normalizarNombre(comentario)} `;
  const pedidas = marcas.filter(m =>
    m.variedad && texto.includes(` ${normalizarNombre(m.variedad)} `)
  );
  const destino = pedidas.length ? pedidas : repartibles;

  return marcas.map(m => {
    const i = destino.indexOf(m);
    if (i < 0) return 0;
    return Math.floor(cantidad / destino.length) + (i < cantidad % destino.length ? 1 : 0);
  });
}

// Pasa los ítems de una lista a renglones comparables, uno por variedad.
export function armarRenglones(items, productos, hogar, catalogo) {
  const renglones = [];
  const sinMarcas = [];

  items.forEach(item => {
    const producto = buscarIgual(item.producto, productos);
    const marcas = producto?.marcas
      ? limpiarMarcas(producto.marcas)
      : proponerMarcas(item.producto, hogar, productos)?.marcas;

    const tipo = marcas?.length || !catalogo ? null : buscarTipo(item.producto);
    if (tipo) {
      renglones.push({
        clave: `${normalizarNombre(item.producto)}|0`,
        producto: item.producto,
        comentario: item.comentario || "",
        variedad: "",
        variedades: 1,
        soloOferta: false,
        valeIr: false,
        confirmado: true,
        enCatalogo: Boolean(producto),
        tipo: tipo.nombre,
        porcion: tipo.porcion,
        opciones: opcionesDeTipo(tipo, catalogo),
        cantidad: Number(item.cantidad) || 1
      });
      return;
    }

    if (!marcas?.length) {
      sinMarcas.push({
        ...item,
        clave: `${normalizarNombre(item.producto)}|0`,
        cantidad: Number(item.cantidad) || 1,
        enCatalogo: Boolean(producto)
      });
      return;
    }

    const cantidades = repartir(Number(item.cantidad) || 1, item.comentario, marcas, item.variedades);
    marcas.forEach((m, i) => renglones.push({
      clave: `${normalizarNombre(item.producto)}|${i}`,
      producto: item.producto,
      comentario: item.comentario || "",
      variedad: m.variedad,
      variedades: marcas.length,
      soloOferta: m.soloOferta,
      valeIr: m.valeIr,
      confirmado: Boolean(producto?.marcas),
      enCatalogo: Boolean(producto),
      opciones: m.opciones,
      cantidad: cantidades[i]
    }));
  });

  return { renglones, sinMarcas };
}

// Cantidades cambiadas en el comparador, para guardarlas en la lista. Lo que se sacó
// de la compra no se incluye: sigue en la lista como estaba.
export function juntarCantidades(renglones, cantidades) {
  const porProducto = new Map();
  renglones.forEach(r => {
    const clave = normalizarNombre(r.producto);
    if (!porProducto.has(clave)) porProducto.set(clave, new Map());
    porProducto.get(clave).set(r.clave, r);
  });

  return [...porProducto.values()].flatMap(grupo => {
    const propios = [...grupo.values()];
    const final = r => cantidades[r.clave] ?? r.cantidad;
    const cantidad = propios.reduce((t, r) => t + final(r), 0);
    if (!cantidad || propios.every(r => final(r) === r.cantidad)) return [];

    return [{
      producto: propios[0].producto,
      claves: propios.map(r => r.clave),
      cantidad,
      variedades: propios.length > 1
        ? propios.map(r => ({ variedad: r.variedad, cantidad: final(r) }))
        : null
    }];
  });
}

// Pasa esas cantidades a los ítems de una lista, sin tocar los demás.
export function aplicarCantidades(items, cambios) {
  return items.map(item => {
    const cambio = cambios.find(c => normalizarNombre(c.producto) === normalizarNombre(item.producto));
    if (!cambio) return item;

    const nuevo = { ...item, cantidad: cambio.cantidad };
    delete nuevo.variedades;
    if (cambio.variedades) nuevo.variedades = cambio.variedades;
    return nuevo;
  });
}

// ---------- Precios ----------

function promoVigente({ desde, hasta }, hoy) {
  return (!desde || desde <= hoy) && (!hasta || hoy <= hasta);
}

// Lo que se paga por `cantidad` unidades, con la mejor oferta que se cumpla.
export function calcularPrecio({ lista, promos = [] }, cantidad, hoy) {
  let mejor = { total: lista * cantidad, promo: null };
  let conMas = null;

  promos.filter(p => promoVigente(p, hoy)).forEach(p => {
    const stock = p.texto.match(/stock de (\d+) unidad/i);
    if (stock && cantidad > Number(stock[1])) return;

    // ✅ "llevando 2": las que no completan el par van a precio de lista
    const conPromo = cantidad - (cantidad % p.minimo);
    const total = conPromo * p.precio + (cantidad - conPromo) * lista;
    if (total < mejor.total) mejor = { total, promo: p };
    if (cantidad < p.minimo && (!conMas || p.precio < conMas.precio)) conMas = p;
  });

  return { ...mejor, conMas: conMas && conMas.precio * cantidad < mejor.total ? conMas : null };
}

// Un fiambre a menos de un tercio del precio habitual suele ser un error de carga.
// Se mira el precio de lista, para no descartar ofertas reales.
function sinErrores(ofrecidas) {
  const porKilo = ofrecidas.map(o => o.listaPorGramo).sort((a, b) => a - b);
  const habitual = porKilo[Math.floor(porKilo.length / 2)];
  return ofrecidas.filter(o => o.listaPorGramo > habitual / 3);
}

// El precio web, si se conoce para esa cantidad, trae las ofertas que solo hay ahí.
// `socio`: si se tiene el programa del supermercado; si no, se paga sin esos descuentos.
// `banco`: si se paga con Carrefour Banco, que tiene ofertas propias.
function aplicarWeb(calculo, dato, lista, cantidad, { socio, banco }) {
  if (!dato?.disponible) return calculo;
  const descuento = dato.descuentoSocio || 0;
  const sinBanco = dato.total + (socio ? 0 : descuento);
  const conBanco = banco && dato.conBanco
    ? dato.conBanco.total + (socio ? 0 : dato.conBanco.descuentoSocio)
    : Infinity;
  const deBanco = conBanco < sinBanco * 0.99;
  const total = deBanco ? conBanco : sinBanco;
  const enOferta = total < lista * cantidad * 0.99;
  const ofertas = (dato.ofertas || [])
    .filter(o => (socio || !o.socio) && (banco || !o.banco) && o.minimo > cantidad && o.precio * cantidad < total)
    .sort((a, b) => a.precio - b.precio);
  const [conMas] = ofertas;
  return {
    total,
    promo: enOferta ? { precio: total / cantidad, texto: "" } : null,
    conMas: conMas || null,
    // ✅ también la que sirve con cualquier medio de pago
    conMasComun: conMas?.banco ? ofertas.find(o => !o.banco) : undefined,
    ...(deBanco && { deBanco, sinBanco }),
    web: true,
    ...(dato.pieza && { pieza: dato.pieza }),
    deSocio: socio && (deBanco ? dato.conBanco.descuentoSocio : descuento) > 0,
    totalSocio: !socio && !deBanco && descuento > 0 ? dato.total : null
  };
}

// Comprando en la sucursal: el precio de la web sin las ofertas que son solo de ahí. Si no está
// en la web, o el oficial informa una oferta mejor, vale el oficial.
function aplicarLocal(oficial, dato, lista, cantidad, medios) {
  if (!dato?.disponible) return oficial;
  const { conBanco } = dato;
  const enWeb = aplicarWeb(oficial, {
    ...dato,
    total: dato.total + (dato.descuentoExclusivo || 0),
    conBanco: conBanco && { ...conBanco, total: conBanco.total + (conBanco.descuentoExclusivo || 0) },
    ofertas: dato.ofertas?.filter(o => !o.exclusiva)
  }, lista, cantidad, medios);
  return oficial.promo && oficial.total < enWeb.total ? oficial : { ...enWeb, web: false, segunWeb: true };
}

// Lo que ofrece una sucursal para un renglón.
function buscarOfrecidas(renglon, cantidad, sucursal, catalogo, hoy) {
  const ofrecidas = renglon.opciones.flatMap(o => {
    const p = o.ean && catalogo.porEan.get(o.ean);
    const precio = p && catalogo.precioEn(p, sucursal);
    if (!precio) return [];

    // ✅ el precio web de lo que se vende por peso, solo en Buscar
    const enWeb = (!p.porPeso || renglon.conPeso) && catalogo.webDe?.(sucursal, o.ean, cantidad);
    // ✅ se compra por la web: si ahí no está, no sirve que lo tenga la sucursal
    // Lo que se vende por peso puede estar solo en el local: ahí vale el oficial.
    if (enWeb && !enWeb.disponible && !p.porPeso && !catalogo.local) return [];

    const calculo = (catalogo.local ? aplicarLocal : aplicarWeb)(
      calcularPrecio(precio, cantidad, hoy),
      enWeb,
      precio.lista,
      cantidad,
      { socio: catalogo.esSocio(sucursal), banco: catalogo.conBanco }
    );
    // ✅ por peso: el precio es de 1 kilo y se lleva una porción
    const porcion = p.porPeso && renglon.porcion;
    if (porcion) calculo.total *= porcion / p.medida[0];
    return [{
      opcion: o,
      medida: porcion ? [porcion, "g"] : medidaComparable(p),
      porcion: porcion || null,
      dudoso: p.precioDudoso,
      soloWeb: Boolean(precio.soloWeb),
      deHoy: Boolean(precio.deHoy),
      listaPorGramo: p.medida ? precio.lista / p.medida[0] : null,
      ...calculo
    }];
  });
  return renglon.tipo && ofrecidas.length ? sinErrores(ofrecidas) : ofrecidas;
}

// Mejor opción de un renglón en una sucursal.
function elegirOpcion(renglon, cantidad, sucursal, catalogo, ahorroMinimo, hoy) {
  return elegirEntre(renglon, buscarOfrecidas(renglon, cantidad, sucursal, catalogo, hoy), cantidad, ahorroMinimo);
}

function elegirEntre(renglon, ofrecidas, cantidad, ahorroMinimo) {
  if (!ofrecidas.length) return null;

  // ✅ sin la misma unidad de medida, solo se puede comparar el precio
  const unidad = ofrecidas[0].medida?.[1];
  const porMedida = Boolean(unidad) && ofrecidas.every(o => o.medida?.[1] === unidad);
  ofrecidas.forEach(o => {
    o.valor = porMedida ? o.total / o.medida[0] : o.total;
  });

  const menor = Math.min(...ofrecidas.map(o => o.valor));
  // ✅ el tamaño grande tiene que ahorrar en serio: si no, gana el que cuesta menos
  const elegida = ofrecidas
    .filter(o => o.valor <= menor * (1 + ahorroMinimo / 100))
    .sort((a, b) => a.total - b.total)[0];

  // ✅ entre fiambres de distinta marca, el tamaño no explica la diferencia
  const otroTamano = porMedida && !renglon.tipo && ofrecidas
    .filter(o => o.medida[0] !== elegida.medida[0])
    .map(o => ({ medida: o.medida, ahorro: Math.round((1 - elegida.valor / o.valor) * 100) }))
    .filter(o => o.ahorro >= ahorroMinimo)
    .sort((a, b) => b.ahorro - a.ahorro)[0];

  return {
    ...elegida,
    unidad: porMedida ? unidad : null,
    precioPorMedida: precioPorMedida(elegida, cantidad),
    otroTamano: otroTamano || null
  };
}

// Precio por kilo, litro o metro; null si no se conoce la medida.
export function precioPorMedida({ total, medida }, cantidad) {
  if (!medida) return null;
  const base = medida[1] === "g" || medida[1] === "ml" ? 1000 : 1;
  return { valor: total / cantidad / medida[0] * base, unidad: medida[1] };
}

// Lo que se puede elegir para un renglón, con dónde se vende cada cosa.
// `sucursales` viene con las que se visitan primero: su precio es el que vale.
function sugerirOpciones(renglon, sucursales, visitadas, cadenaDe, catalogo, hoy) {
  const mejores = new Map();

  sucursales.forEach(id => {
    const cadena = cadenaDe(id);
    buscarOfrecidas(renglon, renglon.cantidad, id, catalogo, hoy).forEach(o => {
      const clave = `${cadena}|${o.opcion.ean}`;
      const previa = mejores.get(clave);
      if (!previa || (!visitadas.includes(previa.sucursal) && o.total < previa.total)) {
        mejores.set(clave, {
          ...o, cadena, sucursal: id, precioPorMedida: precioPorMedida(o, renglon.cantidad)
        });
      }
    });
  });

  const lista = [...mejores.values()].map(o => ({ ...o, visitada: visitadas.includes(o.sucursal) }));
  const comparables = mismaMedida(lista);
  lista.sort((a, b) => valorDe(a, comparables) - valorDe(b, comparables));
  if (!renglon.tipo) return lista;

  // ✅ de un fiambre hay muchas: hasta tres por supermercado, para que se vean todos
  const porCadena = {};
  return lista.filter(o => (porCadena[o.cadena] = (porCadena[o.cadena] || 0) + 1) <= 3);
}

function mismaMedida(lista) {
  const unidad = lista[0]?.precioPorMedida?.unidad;
  return Boolean(unidad) && lista.every(o => o.precioPorMedida?.unidad === unidad);
}

function valorDe(o, comparables) {
  return comparables ? o.precioPorMedida.valor : o.total;
}

// Una oferta de lo mismo que se compra siempre, pero de otra marca o tamaño, si ahorra
// lo suficiente. Una sola: mejor donde ya se va a ir.
function elegirNovedad(otras, habituales, ahorroMinimo, fijada) {
  const elegidaAMano = otras.find(o => o.cadena === fijada?.cadena && o.opcion.ean === fijada?.ean);
  if (elegidaAMano) return elegidaAMano;
  if (!habituales.length || !mismaMedida([...habituales, ...otras])) return null;

  const menor = Math.min(...habituales.map(o => o.precioPorMedida.valor));
  const mejores = otras
    .filter(o => o.promo)
    .map(o => ({ ...o, ahorro: Math.round((1 - o.precioPorMedida.valor / menor) * 100) }))
    // ✅ a menos de un tercio del precio, suele ser un error de carga
    .filter(o => o.ahorro >= ahorroMinimo && o.precioPorMedida.valor > menor / 3);
  return mejores.find(o => o.visitada) || mejores[0] || null;
}

// Webs que están respondiendo mal: no se les cree que no tengan nada.
// `informa(cadena, ean)`: lo que no figura en sus precios oficiales es normal que no esté.
function buscarWebsDudosas(web, informa) {
  const porCadena = {};
  Object.entries(web).forEach(([clave, dato]) => {
    const [cadena, ean] = clave.split("|");
    porCadena[cadena] ??= { consultados: 0, disponibles: 0 };
    if (informa(cadena, ean)) porCadena[cadena].consultados += 1;
    if (dato.disponible) porCadena[cadena].disponibles += 1;
  });
  return Object.keys(porCadena).filter(c =>
    !porCadena[c].disponibles && porCadena[c].consultados >= MINIMO_CONSULTADOS
  );
}

// ---------- Reparto entre supermercados ----------

// Lo que se paga por pedir ahí, además de los productos: armado y envío.
function costoPedido(opciones, cadena) {
  const { armado, envio } = gastosWeb(opciones, cadena);
  return armado + envio;
}

function combinar(grupos) {
  return grupos.reduce(
    (listas, grupo) => listas.flatMap(l => grupo.map(x => (x ? [...l, x] : l))),
    [[]]
  );
}

// Lleva todos los precios de un renglón al mismo tamaño, para poder compararlos.
function igualarTamano(ofertas) {
  const unidad = ofertas[0]?.unidad;
  if (!unidad || !ofertas.every(o => o.unidad === unidad)) return ofertas.map(o => o.total);
  const referencia = ofertas.reduce((a, b) => (b.valor < a.valor ? b : a)).medida[0];
  return ofertas.map(o => o.valor * referencia);
}

// Cuánto saldría comprar todo en un solo supermercado. Es informativo: no cambia el reparto.
function compararCompletas({ renglones, libres, cadenas, repartidas, gastos, opciones }) {
  const conPrecio = renglones.flatMap((_, i) => (Object.keys(libres[i]).length ? [i] : []));

  const completas = cadenas.map(({ cadena, sucursales }) => sucursales
    .map(id => {
      const propias = conPrecio.filter(i => libres[i][id]);
      return {
        cadena,
        sucursal: id,
        cantidad: propias.length,
        total: propias.reduce((t, i) => t + libres[i][id].total, costoPedido(opciones, cadena)),
        faltan: conPrecio.filter(i => !libres[i][id]).map(i => renglones[i])
      };
    })
    .sort((a, b) => b.cantidad - a.cantidad || a.total - b.total)[0]
  ).filter(c => c.cantidad);

  // ✅ a cada uno le faltan productos distintos: solo es justo comparar los que tienen todos
  const comunes = conPrecio.filter(i => repartidas[i] && completas.every(c => libres[i][c.sucursal]));
  const totales = completas.map(c => costoPedido(opciones, c.cadena));
  let repartida = gastos;
  comunes.forEach(i => {
    const costos = igualarTamano([repartidas[i], ...completas.map(c => libres[i][c.sucursal])]);
    repartida += costos[0];
    completas.forEach((_, n) => { totales[n] += costos[n + 1]; });
  });

  return {
    comunes: comunes.length,
    repartida,
    cadenas: completas
      .map((c, n) => ({ ...c, totalComunes: totales[n] }))
      .sort((a, b) => a.totalComunes - b.totalComunes || b.cantidad - a.cantidad)
  };
}

// `costos[i][sucursal]`: gasto del renglón, llevado al mismo tamaño para comparar.
function buscarMejorReparto({ renglones, ofertas, costos, minimos, cadenas, opciones, forzados, soloFijadas }) {
  const grupos = cadenas.map(({ cadena, sucursales }) => {
    const ids = sucursales.map(id => ({ cadena, id }));
    return forzados[cadena] ? ids : [null, ...ids];
  });

  let mejor = null;

  combinar(grupos).forEach(visitas => {
    if (!visitas.length) return;

    const asignadas = renglones.map((_, i) => {
      let elegida = null;
      visitas.forEach(v => {
        const costo = costos[i][v.id];
        if (costo !== undefined && (!elegida || costo < costos[i][elegida.id])) elegida = v;
      });
      return elegida;
    });

    // ✅ pasar un producto a otro supermercado no deja afuera al resto de la compra
    const principales = visitas.filter(v => !soloFijadas.has(v.cadena));

    const seJustifican = visitas.every(v => {
      if (forzados[v.cadena]) return true;
      const propias = renglones.flatMap((_, i) => (asignadas[i] === v ? [i] : []));
      if (!propias.length) return false;
      // ✅ a alguno hay que ir, aunque la compra sea chica
      if (principales.length === 1) return true;

      const monto = propias.reduce((t, i) => t + ofertas[i][v.id].total, 0);
      if (monto >= opciones.minimoPedido) return true;

      return propias.some(i => {
        if (!renglones[i].valeIr) return false;
        const otros = visitas.filter(o => o !== v).map(o => costos[i][o.id]).filter(c => c !== undefined);
        // ✅ si solo está ahí, se avisa para que lo decida quien compra
        if (!otros.length) return false;
        if (ofertas[i][v.id].promo) return true;
        return costos[i][v.id] <= Math.min(...otros) * (1 - opciones.diferenciaExcepcion / 100);
      });
    });
    if (!seJustifican) return;

    const gasto = renglones.reduce((t, _, i) =>
      t + (asignadas[i] ? costos[i][asignadas[i].id] : (minimos[i] || 0) * RECARGO_FALTANTE
        // ✅ lo elegido a mano tiene que estar en la sucursal que se visite
        + (renglones[i].fijada ? 1e9 : 0)), 0);
    const agregados = visitas.filter(v =>
      !forzados[v.cadena] && opciones.supermercados[v.cadena].uso === "siConviene"
    ).length;
    const gastos = visitas.reduce((t, v) => t + costoPedido(opciones, v.cadena), 0);
    // ✅ a igual gasto, menos supermercados
    const puntaje = gasto + gastos + agregados * opciones.ahorroExtra + visitas.length * 0.01;

    if (!mejor || puntaje < mejor.puntaje) mejor = { puntaje, visitas, asignadas, gastos };
  });

  return mejor;
}

// Programa de socios o medio de pago de una oferta, si lo pide.
export function programaDe(promo) {
  if (promo?.plus) return "PLUS";
  if (promo?.banco) return "Carrefour Banco";
  return promo?.socio ? "Mi Carrefour" : null;
}

// Lo que costaría un renglón llevando más. Si la web todavía no se consultó para esa
// cantidad, se calcula con las ofertas que informó para la actual.
function preverCantidad(renglon, cantidad, sucursal, catalogo, hoy) {
  return buscarOfrecidas(renglon, renglon.cantidad, sucursal, catalogo, hoy).flatMap(o => {
    const alcanza = o.conMas?.minimo <= cantidad;
    const [prevista] = buscarOfrecidas({ ...renglon, opciones: [o.opcion] }, cantidad, sucursal, catalogo, hoy);
    if (o.web && !prevista?.web) {
      // ✅ consultada y sin stock para esa cantidad
      if (!prevista) return [];
      const unidad = Math.min(o.total / renglon.cantidad, alcanza ? o.conMas.precio : Infinity);
      return [{
        ...o,
        total: unidad * cantidad,
        promo: alcanza ? o.conMas : o.promo,
        porCantidad: alcanza,
        programa: programaDe(o.conMas)
      }];
    }
    if (!prevista) return [];
    return [{
      ...prevista,
      // ✅ algunas webs no avisan la oferta: se ve recién al consultar esa cantidad
      porCantidad: alcanza || prevista.total / cantidad < o.total / renglon.cantidad * 0.99,
      programa: prevista.deBanco ? "Carrefour Banco" : prevista.deSocio ? "Mi Carrefour" : programaDe(prevista.promo)
    }];
  });
}

// Si llevando más unidades un renglón baja lo suficiente por una oferta por cantidad en
// alguna de esas sucursales: cuántas agregar y dónde quedaría.
// `quedaria(cantidad, previstas)`: supermercado donde lo pondría el reparto; se consulta al final.
function sugerirCantidad(renglon, actual, visitas, catalogo, opciones, hoy, quedaria) {
  if (renglon.fijada || renglon.tipo) return null;

  const minimos = new Set(visitas.flatMap(v =>
    buscarOfrecidas(renglon, renglon.cantidad, v.id, catalogo, hoy)
      .flatMap(o => (o.conMas?.minimo > renglon.cantidad ? [o.conMas.minimo] : []))
  ));

  for (const cantidad of [...minimos].sort((a, b) => a - b)) {
    const previstas = visitas.flatMap(v => {
      const elegida = elegirEntre(renglon, preverCantidad(renglon, cantidad, v.id, catalogo, hoy), cantidad, opciones.ahorroMinimo);
      return elegida ? [{ ...elegida, cadena: v.cadena, sucursal: v.id }] : [];
    });
    const veces = cantidad / renglon.cantidad;
    const [hoySale, ...costos] = igualarTamano([
      { ...actual, total: actual.total * veces, valor: actual.valor * veces },
      ...previstas
    ]);
    const menor = Math.min(...costos);
    const mejor = previstas[costos.indexOf(menor)];
    if (
      mejor?.porCantidad && menor <= hoySale * (1 - opciones.ahorroMinimo / 100)
      && (!quedaria || quedaria(cantidad, previstas) === mejor.cadena)
    ) {
      return {
        cadena: mejor.cadena,
        cantidad,
        agregar: cantidad - renglon.cantidad,
        precio: mejor.total / cantidad,
        total: mejor.total,
        opcion: mejor.opcion,
        programa: mejor.programa
      };
    }
  }
  return null;
}

// El catálogo oficial, más lo que se sabe de la web de cada supermercado. `local`: se compra en la sucursal.
function sumarWeb(oficial, web, opciones, local = false) {
  const cadenas = new Map(oficial.sucursales.map(s => [s.id, s.cadena]));
  const sucursales = {};
  cadenas.forEach((cadena, id) => (sucursales[cadena] ||= []).push(id));
  const informa = (cadena, ean) => {
    const producto = oficial.porEan.get(ean);
    return Boolean(producto) && sucursales[cadena]?.some(id => oficial.precioEn(producto, id));
  };
  const dudosas = buscarWebsDudosas(web, informa);

  // Lo que un supermercado no informa, pero su web tiene con el mismo código de barras.
  const soloWeb = new Map();
  Object.entries(web).forEach(([clave, dato]) => {
    const [cadena, ean, cantidad] = clave.split("|");
    const producto = dato.disponible && oficial.porEan.get(ean);
    // ✅ en la sucursal, lo que no informa puede no estar
    if (local || !producto || producto.porPeso || informa(cadena, ean)) return;
    const lista = dato.lista || dato.total / cantidad;
    // ✅ un precio muy lejos de los demás puede ser un código mal cargado
    const otros = producto.precios.map(([, precio]) => precio);
    if (lista >= Math.min(...otros) / 2 && lista <= Math.max(...otros) * 2) soloWeb.set(`${cadena}|${ean}`, lista);
  });

  return {
    ...oficial,
    local,
    precioEn(producto, sucursal) {
      const precio = oficial.precioEn(producto, sucursal);
      const lista = !precio && soloWeb.get(`${cadenas.get(sucursal)}|${producto.ean}`);
      return lista ? { lista, promos: [], soloWeb: true } : precio;
    },
    esSocio: sucursal => Boolean(opciones.supermercados[cadenas.get(sucursal)].socio),
    conBanco: tieneCarrefourBanco(opciones),
    webDe: (sucursal, ean, cantidad) => {
      const cadena = cadenas.get(sucursal);
      return dudosas.includes(cadena) ? undefined : web[claveWeb(cadena, ean, cantidad)];
    }
  };
}

// Supermercados que se usan, con las sucursales elegidas.
function buscarEnUso(opciones, catalogo) {
  return Object.entries(opciones.supermercados)
    .filter(([, s]) => s.uso !== "no")
    .map(([cadena, s]) => {
      const propias = catalogo.sucursales.filter(x => x.cadena === cadena).map(x => x.id);
      const elegidas = propias.filter(id => s.sucursales.includes(id));
      return { cadena, sucursales: elegidas.length ? elegidas : propias };
    })
    .filter(c => c.sucursales.length);
}

// Para buscar un producto suelto: devuelve una función que da lo que cuesta llevar esa
// cantidad en cada supermercado, del más barato al más caro, y dónde no está disponible.
export function preciosPorSupermercado({ catalogo: oficial, web = {}, opciones, hoy, local }) {
  const catalogo = sumarWeb(oficial, web, opciones, local);
  const enUso = buscarEnUso(opciones, catalogo);

  return (producto, cantidad = 1) => {
    const precios = [];
    const agotados = [];
    enUso.forEach(({ cadena, sucursales }) => {
      const halladas = sucursales.flatMap(id =>
        buscarOfrecidas({ opciones: [producto], conPeso: true }, cantidad, id, catalogo, hoy).map(o => ({ ...o, cadena, sucursal: id }))
      ).sort((a, b) => a.total - b.total);
      if (halladas.length) {
        precios.push({
          ...halladas[0],
          precioPorMedida: precioPorMedida(halladas[0], cantidad),
          varia: halladas.some(o => o.total !== halladas[0].total),
          // ✅ las demás sucursales que se usan no lo informan
          soloAhi: halladas.length === 1 && sucursales.length > 1
        });
      } else if (sucursales.some(id => catalogo.precioEn(producto, id))) {
        agotados.push(cadena);
      }
    });
    return { precios: precios.sort((a, b) => a.total - b.total), agotados };
  };
}

// Para armar un carrito desde una lista: devuelve una función que da, para un renglón, la mejor opción
// de cada supermercado: [{ cadena, sucursal, opcion, total, ... }]. `local`: comprando en la sucursal.
export function ofertasPorSupermercado({ catalogo: oficial, web = {}, opciones, hoy, local }) {
  const catalogo = sumarWeb(oficial, web, opciones, local);
  const enUso = buscarEnUso(opciones, catalogo);
  return renglon => enUso.flatMap(({ cadena, sucursales }) => sucursales.flatMap(id => {
    const elegida = elegirOpcion(renglon, renglon.cantidad, id, catalogo, opciones.ahorroMinimo, hoy);
    return elegida ? [{ ...elegida, cadena, sucursal: id }] : [];
  }).sort((a, b) => a.total - b.total).slice(0, 1));
}

// `forzados`: { [cadena]: true para ir igual, false para no ir }.
// `fijada`, en un renglón: { cadena, ean, opcion } elegidos a mano; se respetan aunque haya algo más barato.
// `web`: precios de la web de cada supermercado, por `claveWeb()`. Lo que no esté disponible ahí no se ofrece.
export function comparar({ renglones: todos, catalogo: oficial, web = {}, opciones, forzados: pedidos = {}, hoy }) {
  const cadenaDe = id => oficial.sucursales.find(s => s.id === id).cadena;
  const catalogo = sumarWeb(oficial, web, opciones);
  const enUso = buscarEnUso(opciones, catalogo);
  const cadenas = enUso.filter(c => pedidos[c.cadena] !== false);
  const sucursales = cadenas.flatMap(c => c.sucursales);

  const renglones = todos.filter(r => r.cantidad > 0).map(r => {
    const destino = r.fijada
      && catalogo.porEan.has(r.fijada.ean)
      && cadenas.find(c => c.cadena === r.fijada.cadena);
    if (!destino) return { ...r, fijada: null };

    // ✅ lo elegido a mano puede no estar en la web, o no en esa cantidad
    const hay = destino.sucursales.some(id =>
      buscarOfrecidas({ ...r, opciones: [r.fijada.opcion] }, r.cantidad, id, catalogo, hoy).length
    );
    return hay ? r : { ...r, fijada: null, fijadaSinStock: r.fijada };
  });
  const forzados = { ...pedidos };
  const soloFijadas = new Set();
  renglones.forEach(({ fijada }) => {
    if (!fijada) return;
    forzados[fijada.cadena] = true;
    if (!pedidos[fijada.cadena]) soloFijadas.add(fijada.cadena);
  });


  const preciosDe = (r, cantidad) => Object.fromEntries(
    enUso.flatMap(c => c.sucursales)
      .map(id => [id, elegirOpcion(r, cantidad, id, catalogo, opciones.ahorroMinimo, hoy)])
      .filter(([, o]) => o)
  );

  const libres = renglones.map(r => preciosDe(r, r.cantidad));
  // ✅ supermercados con precio oficial, pero sin ninguna de las opciones en su web
  const sinStock = renglones.map((r, i) => enUso.flatMap(({ cadena, sucursales: propias }) => {
    if (propias.some(id => libres[i][id])) return [];
    const totales = propias.flatMap(id => r.opciones.flatMap(o => {
      const p = catalogo.porEan.get(o.ean);
      const precio = p && catalogo.precioEn(p, id);
      return precio ? [calcularPrecio(precio, r.cantidad, hoy).total] : [];
    }));
    return totales.length ? [{ cadena, total: Math.min(...totales) }] : [];
  }));
  const ofertas = renglones.map((r, i) => {
    const propias = r.fijada
      ? preciosDe({ ...r, opciones: [r.fijada.opcion] }, r.cantidad)
      : libres[i];
    return Object.fromEntries(Object.entries(propias).filter(([id]) => sucursales.includes(id)));
  });
  const equivalentes = ofertas.map(porSucursal => {
    const ids = Object.keys(porSucursal);
    const valores = igualarTamano(Object.values(porSucursal));
    return Object.fromEntries(ids.map((id, n) => [id, valores[n]]));
  });
  const costos = equivalentes.map((porSucursal, i) => {
    const { fijada } = renglones[i];
    return fijada
      ? Object.fromEntries(Object.entries(porSucursal).filter(([id]) => cadenaDe(id) === fijada.cadena))
      : porSucursal;
  });
  const minimos = costos.map(c => (Object.keys(c).length ? Math.min(...Object.values(c)) : null));

  const datos = { renglones, ofertas, costos, minimos, cadenas, opciones, soloFijadas };
  const mejor = buscarMejorReparto({ ...datos, forzados });
  const visitas = mejor?.visitas || [];
  const idsVisitados = visitas.map(v => v.id);
  const asignadas = mejor?.asignadas || renglones.map(() => null);

  // ✅ un supermercado que no está en el recorrido se ofrece solo si, con esa cantidad, el
  // reparto pasaría el producto ahí: así se respeta la compra mínima
  const todas = cadenas.flatMap(c => c.sucursales.map(id => ({ cadena: c.cadena, id })));
  const quedaria = i => (cantidad, previstas) => {
    const valores = igualarTamano(previstas);
    const cambiar = (filas, fila) => filas.map((f, n) => (n === i ? fila : f));
    const nuevo = buscarMejorReparto({
      ...datos,
      renglones: cambiar(renglones, { ...renglones[i], cantidad }),
      ofertas: cambiar(ofertas, Object.fromEntries(previstas.map(p => [p.sucursal, p]))),
      costos: cambiar(costos, Object.fromEntries(previstas.map((p, n) => [p.sucursal, valores[n]]))),
      minimos: cambiar(minimos, Math.min(...valores)),
      forzados
    });
    return nuevo?.asignadas[i]?.cadena;
  };

  const supermercados = visitas.map(v => {
    const compras = renglones.flatMap((r, i) => {
      if (asignadas[i] !== v) return [];

      // ✅ el mejor precio de cada uno de los otros supermercados
      const otros = {};
      Object.entries(ofertas[i]).forEach(([id, o]) => {
        const cadena = cadenaDe(id);
        if (cadena === v.cadena) return;
        if (!otros[cadena] || equivalentes[i][id] < otros[cadena].costo) {
          otros[cadena] = {
            cadena,
            costo: equivalentes[i][id],
            total: o.total,
            precioPorMedida: o.precioPorMedida,
            mismo: o.opcion.ean === ofertas[i][v.id].opcion.ean
          };
        }
      });

      return [{
        ...r,
        ...ofertas[i][v.id],
        // ✅ solo donde habría salido menos: explica por qué no se compra ahí
        sinStock: sinStock[i].filter(s => s.total < ofertas[i][v.id].total).map(s => s.cadena),
        otros: Object.values(otros).sort((a, b) => a.costo - b.costo),
        buscarSugeridas: () => {
          const ordenadas = [...sucursales]
            .sort((a, b) => idsVisitados.includes(b) - idsVisitados.includes(a));
          const sugerir = opcionesDe =>
            sugerirOpciones({ ...r, opciones: opcionesDe }, ordenadas, idsVisitados, cadenaDe, catalogo, hoy);
          const habituales = sugerir(r.opciones);
          return {
            habituales,
            novedad: elegirNovedad(
              sugerir(buscarEquivalentes(r, oficial)), habituales, opciones.ahorroMinimo, r.fijada
            )
          };
        },
        masCantidad: sugerirCantidad(r, ofertas[i][v.id], visitas, catalogo, opciones, hoy)
          || sugerirCantidad(r, ofertas[i][v.id], todas, catalogo, opciones, hoy, quedaria(i)),
        sinComparar: r.opciones.filter(o => !o.ean || !catalogo.porEan.has(o.ean))
      }];
    });

    const total = compras.reduce((t, c) => t + c.total, 0);
    return {
      cadena: v.cadena,
      sucursal: v.id,
      compras,
      total,
      ...gastosWeb(opciones, v.cadena),
      forzado: Boolean(pedidos[v.cadena]),
      bajoMinimo: visitas.length > 1 && total < opciones.minimoPedido && compras.some(c => c.fijada)
    };
  }).sort((a, b) => b.total - a.total);

  // ✅ qué se gana yendo también a cada uno de los que quedaron afuera
  const descartados = cadenas
    .filter(c => !visitas.some(v => v.cadena === c.cadena))
    .map(({ cadena }) => {
      const con = buscarMejorReparto({ ...datos, forzados: { ...forzados, [cadena]: true } });
      const suyas = renglones.flatMap((r, i) =>
        (con?.asignadas[i]?.cadena === cadena && asignadas[i] ? [i] : []));
      const ahorro = renglones.reduce((t, _, i) =>
        t + (asignadas[i] && con?.asignadas[i]
          ? costos[i][asignadas[i].id] - costos[i][con.asignadas[i].id]
          : 0), 0);
      const neto = ahorro - ((con?.gastos || 0) - (mejor?.gastos || 0));
      // ✅ a igual precio no hay motivo para ofrecerlo
      return neto < 1
        ? { cadena, cantidad: 0, ahorro: 0, porGastos: ahorro >= 1 }
        : { cadena, cantidad: suyas.length, ahorro: neto };
    });

  const pendientes = renglones.flatMap((r, i) => {
    if (asignadas[i]) return [];
    const donde = Object.keys(ofertas[i]);
    return [{
      ...r,
      sinStock: sinStock[i].map(s => s.cadena),
      sucursales: donde,
      cadenas: [...new Set(donde.map(cadenaDe))]
    }];
  });

  // ✅ lo que se compra solo en oferta y hoy la tiene, donde ya se va a ir
  const oportunidades = Object.fromEntries(todos.filter(r => r.soloOferta).map(r => {
    const enOferta = visitas.flatMap(v => {
      const o = elegirOpcion(r, Math.max(1, r.cantidad), v.id, catalogo, opciones.ahorroMinimo, hoy);
      return o?.promo ? [{ cadena: v.cadena, precio: o.promo.precio, opcion: o.opcion }] : [];
    }).sort((a, b) => a.precio - b.precio);
    return [r.clave, enOferta[0] || null];
  }));

  const sinOferta = pendientes.filter(p => !p.cadenas.length);
  const gastos = mejor?.gastos || 0;

  return {
    supermercados,
    descartados,
    soloAfuera: pendientes.filter(p => p.cadenas.length),
    sinPrecio: sinOferta.filter(p => !p.sinStock.length),
    agotados: sinOferta.filter(p => p.sinStock.length),
    oportunidades,
    completas: compararCompletas({
      renglones,
      libres,
      cadenas: enUso,
      gastos,
      opciones,
      repartidas: renglones.map((_, i) => asignadas[i] && ofertas[i][asignadas[i].id])
    }),
    armado: supermercados.reduce((t, s) => t + s.armado, 0),
    envio: supermercados.reduce((t, s) => t + s.envio, 0),
    total: supermercados.reduce((t, s) => t + s.total, gastos)
  };
}
