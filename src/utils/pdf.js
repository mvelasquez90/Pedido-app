import { fechaCorta, pesos } from "./formato";
import { compararPorProducto, formatearItem } from "./items";
import { EN_LOCAL, SUPERMERCADOS } from "./opciones";
import { cuantoLleva, describirPago, MODOS_COMPRA } from "./carrito";

const MARGEN = 10;
const ALTO_LINEA = 6;
const ANCHO_COLUMNA = 90;
const SEPARACION = 4;

function limiteInferior(doc) {
  return doc.internal.pageSize.getHeight() - MARGEN;
}

// Cada categoría va en dos columnas y sigue en otra página si no entra.
export function escribirCategorias(doc, categorias) {
  let y = MARGEN;

  const lineasLibres = () => Math.floor((limiteInferior(doc) - y) / ALTO_LINEA) + 1;
  const contar = bloques => bloques.reduce((total, b) => total + b.length, 0);

  function nuevaPagina() {
    doc.addPage();
    y = MARGEN;
  }

  function escribirColumna(bloques, x) {
    bloques.flat().forEach((linea, i) => doc.text(linea, x, y + i * ALTO_LINEA));
  }

  categorias.forEach(({ titulo, items }) => {
    if (!items.length) return;

    doc.setFont("helvetica", "normal");
    let pendientes = [...items]
      .sort(compararPorProducto)
      .map(i => doc.splitTextToSize(formatearItem(i), ANCHO_COLUMNA - SEPARACION));

    // El título no queda solo al final de una página.
    if (lineasLibres() < 1 + pendientes[0].length) nuevaPagina();

    doc.setFont("helvetica", "bold");
    doc.text(titulo, MARGEN, y);
    doc.setFont("helvetica", "normal");
    y += ALTO_LINEA;

    while (pendientes.length) {
      const libres = lineasLibres();
      let cantidad = pendientes.length;
      let mitad = Math.ceil(cantidad / 2);

      while (
        cantidad > 0 &&
        (contar(pendientes.slice(0, mitad)) > libres ||
          contar(pendientes.slice(mitad, cantidad)) > libres)
      ) {
        cantidad--;
        mitad = Math.ceil(cantidad / 2);
      }

      if (cantidad === 0) {
        if (y > MARGEN) {
          nuevaPagina();
          continue;
        }
        cantidad = mitad = 1; // un solo producto más alto que la página
      }

      const columna1 = pendientes.slice(0, mitad);
      const columna2 = pendientes.slice(mitad, cantidad);
      escribirColumna(columna1, MARGEN);
      escribirColumna(columna2, MARGEN + ANCHO_COLUMNA);

      y += Math.max(contar(columna1), contar(columna2)) * ALTO_LINEA;
      pendientes = pendientes.slice(cantidad);
      if (pendientes.length) nuevaPagina();
    }

    y += ALTO_LINEA * 2;
  });
}

// La compra de un carrito, en columnas: producto, cantidad y precio, por supermercado, y cómo pagar.
export function escribirCompra(doc, { modo, items, total, pagos = [], fechaPromos }) {
  const tiendas = modo === "presencial" ? EN_LOCAL : SUPERMERCADOS;
  const derecha = doc.internal.pageSize.getWidth() - MARGEN;
  const ancho = derecha - MARGEN;
  const cantidadX = derecha - 35;
  let y = MARGEN;

  const lugarPara = lineas => {
    if (y + (lineas - 1) * ALTO_LINEA <= limiteInferior(doc)) return;
    doc.addPage();
    y = MARGEN;
  };
  const letra = estilo => doc.setFont("helvetica", estilo);
  const escribir = (texto, estilo = "normal") => {
    letra(estilo);
    doc.splitTextToSize(texto, ancho).forEach(linea => {
      lugarPara(1);
      doc.text(linea, MARGEN, y);
      y += ALTO_LINEA;
    });
  };

  doc.setFontSize(12);
  escribir(MODOS_COMPRA[modo], "bold");
  y += SEPARACION;

  [...new Set(items.map(i => i.cadena || ""))].forEach(cadena => {
    // ✅ el título no queda solo al final de una página
    lugarPara(3);
    letra("bold");
    doc.text(cadena ? tiendas[cadena] : "Sin precio", MARGEN, y);
    doc.text("Cant.", cantidadX, y, { align: "right" });
    doc.text("Precio", derecha, y, { align: "right" });
    doc.line(MARGEN, y + 1.5, derecha, y + 1.5);
    y += ALTO_LINEA + 1;
    letra("normal");
    items.filter(i => (i.cadena || "") === cadena).forEach(i => {
      const lineas = doc.splitTextToSize(i.comentario || i.producto, cantidadX - MARGEN - 15);
      lugarPara(lineas.length);
      doc.text(cuantoLleva(i), cantidadX, y, { align: "right" });
      if (i.precio) doc.text(pesos(i.precio), derecha, y, { align: "right" });
      lineas.forEach(linea => {
        doc.text(linea, MARGEN, y);
        y += ALTO_LINEA;
      });
    });
    y += SEPARACION;
  });

  if (pagos.length) {
    lugarPara(2);
    escribir(`Cómo pagar${pagos.some(p => p.con) ? `, con las promos del ${fechaCorta(fechaPromos)}` : ""}`, "bold");
    pagos.forEach(p => escribir(describirPago(p, tiendas)));
    y += SEPARACION;
  }
  escribir(`Total a pagar, estimado: ${pesos(total)}`, "bold");
}
