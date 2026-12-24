import { preciosPorSupermercado, programaDe } from "./comparador";
import { raiz, separarPalabras } from "./marcas";
import { sumarPlus } from "./plus";
import { normalizarNombre } from "./similares";

const MINIMO_LETRAS = 3;

export function sePuedeBuscar(texto) {
  return normalizarNombre(texto).length >= MINIMO_LETRAS && separarPalabras(texto).length > 0;
}

// Suma el nombre de la web al oficial, que suele venir abreviado: "CHECK LOMO ACEI 170G".
// `nombres`: { [ean]: nombre } o { [ean]: [nombre, palabras que solo usan otras webs] }.
// Es solo para el buscador: marcas, tipos y reparto usan siempre el oficial.
export function sumarNombresWeb(catalogo, nombres) {
  const productos = catalogo.productos.map(p => {
    if (!Object.hasOwn(nombres, p.ean)) return p;
    const [nombreWeb, palabras = ""] = [nombres[p.ean]].flat();
    return { ...p, nombreWeb, texto: `${p.texto} ${normalizarNombre(`${nombreWeb} ${palabras}`)}` };
  });
  return { ...catalogo, productos, porEan: new Map(productos.map(p => [p.ean, p])) };
}

// Productos que tienen todas las palabras escritas.
function buscarEnCatalogo(texto, catalogo) {
  const palabras = separarPalabras(texto).map(raiz);
  return catalogo.productos.filter(p => {
    const junto = p.texto.replaceAll(" ", "");
    return palabras.every(b =>
      p.texto.includes(` ${b}`)
      // ✅ "mccain" también es "MC CAIN"
      || (b.length > 4 && junto.includes(b))
    );
  });
}

// Del más barato al más caro por kilo, litro o metro. Lo que se mide distinto que lo
// más vendido no se puede comparar así, y va después.
export function ordenarPorPrecio(resultados) {
  // ✅ pesa más lo que está en más supermercados: con "leche", la común y no la de polvo
  const cantidades = {};
  const hayEmpieza = resultados.some(r => r.empieza);
  const unidadDe = r => r.precios[0]?.precioPorMedida?.unidad;
  resultados.filter(r => r.empieza || !hayEmpieza).forEach(r => {
    if (unidadDe(r)) cantidades[unidadDe(r)] = (cantidades[unidadDe(r)] || 0) + r.precios.length;
  });
  const principal = Object.keys(cantidades).sort((a, b) => cantidades[b] - cantidades[a])[0];
  const grupo = r => {
    if (!r.precios.length) return 3;
    if (!principal || unidadDe(r) !== principal) return 2;
    return 1;
  };

  return [...resultados].sort((a, b) =>
    b.empieza - a.empieza
    || grupo(a) - grupo(b)
    || (grupo(a) === 1
      ? a.precios[0].precioPorMedida.valor - b.precios[0].precioPorMedida.valor
      : (a.precios[0]?.total || 0) - (b.precios[0]?.total || 0))
  );
}

// Si sale menos en la sucursal o en la web. `enLocal` y `enWeb`: [{ cadena, costo }].
export function compararLugares(enLocal, enWeb) {
  const menor = lista => lista.reduce((a, b) => (!a || b.costo < a.costo ? b : a), null);
  const [local, web] = [menor(enLocal), menor(enWeb)];
  if (!local || !web) return null;
  // ✅ una diferencia de centavos no decide nada
  const iguales = Math.abs(local.costo - web.costo) <= Math.max(local.costo, web.costo) * 0.005;
  return { local, web, gana: iguales ? null : local.costo < web.costo ? "local" : "web" };
}

// La mejor oferta por llevar más unidades, si cada una sale bastante menos que el mejor
// precio que se consigue con `cantidad`.
export function ofertaPorCantidad(precios, ahorroMinimo, cantidad = 1) {
  const ofertas = precios.flatMap(p => [
    p.conMas && { cadena: p.cadena, cantidad: p.conMas.minimo, precio: p.conMas.precio, programa: programaDe(p.conMas) },
    p.plus?.verificado && p.plus.minimo > cantidad
      && { cadena: p.cadena, cantidad: p.plus.minimo, precio: p.plus.precio, programa: "PLUS" }
  ].filter(Boolean));
  if (!ofertas.length) return null;

  const mejor = ofertas.reduce((a, b) => (b.precio < a.precio ? b : a));
  const menor = Math.min(...precios.map(p => p.total)) / cantidad;
  return mejor.precio <= menor * (1 - ahorroMinimo / 100) ? mejor : null;
}

// Lo que se vende por peso, de precio por kilo a precio por las piezas que se llevan.
function porPiezas(precio, pieza) {
  const llevar = oferta => oferta && { ...oferta, precio: oferta.precio * pieza };
  return {
    ...precio,
    total: precio.total * pieza,
    sinBanco: precio.sinBanco && precio.sinBanco * pieza,
    totalSocio: precio.totalSocio && precio.totalSocio * pieza,
    conMas: llevar(precio.conMas),
    conMasComun: llevar(precio.conMasComun)
  };
}

// Los mismos resultados, en el mismo orden, con lo que cuesta llevar varios: `cantidades`, { [ean]: cantidad }.
// Por peso, la cantidad es de piezas: `pieza` son los kilos de cada una en la web. Para comprar en
// la sucursal ya viene en el resultado, así se compara lo mismo.
export function calcularCantidades(resultados, cantidades, { catalogo, web, opciones, plus, hoy }) {
  const consultar = preciosPorSupermercado({ catalogo, web, opciones, hoy });
  return resultados.map(r => {
    const cantidad = cantidades[r.producto.ean] || 1;
    // ✅ lo que se vende por peso tiene un código de cada cadena: está en una sola
    const pieza = (r.producto.porPeso && (r.pieza || r.precios[0]?.pieza)) || null;
    const { precios, agotados } = cantidad === 1 ? r : consultar(r.producto, cantidad);
    const finales = cantidad === 1 ? precios : sumarPlus(precios, r.producto, plus, hoy, cantidad);
    return { ...r, pieza, agotados, precios: pieza ? finales.map(p => porPiezas(p, pieza)) : finales };
  });
}

// Lo encontrado, con su precio en cada supermercado que se usa.
export function buscarPrecios(texto, { catalogo, web, opciones, plus, hoy }) {
  if (!sePuedeBuscar(texto)) return [];

  const palabras = separarPalabras(texto).map(raiz);
  const halladas = buscarEnCatalogo(texto, catalogo);
  const consultar = preciosPorSupermercado({ catalogo, web, opciones, hoy });
  return ordenarPorPrecio(halladas
    .map(producto => {
      const { precios, agotados } = consultar(producto);
      return { producto, precios: sumarPlus(precios, producto, plus, hoy), agotados };
    })
    .map(resultado => ({
      ...resultado,
      // ✅ con "leche", primero las leches y después el dulce de leche
      empieza: palabras.length === 1 && [resultado.producto.nombre, resultado.producto.nombreWeb || ""]
        .some(n => raiz(separarPalabras(n)[0] || "") === palabras[0])
    }))
    .filter(r => r.precios.length || r.agotados.length));
}
