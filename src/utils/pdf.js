import { compararPorProducto, formatearItem } from "./items";

const MARGEN = 10;
const ALTO_LINEA = 6;
const ANCHO_COLUMNA = 90;
const SEPARACION = 4;

function limiteInferior(doc) {
  return doc.internal.pageSize.getHeight() - MARGEN;
}

// Texto corrido: agrega páginas y corta los renglones que no entran a lo ancho.
export function escribirTexto(doc, texto) {
  const ancho = doc.internal.pageSize.getWidth() - MARGEN * 2;
  let y = MARGEN;

  texto.split("\n").forEach(renglon => {
    doc.splitTextToSize(renglon, ancho).forEach(linea => {
      if (y > limiteInferior(doc)) {
        doc.addPage();
        y = MARGEN;
      }
      doc.text(linea, MARGEN, y);
      y += ALTO_LINEA;
    });
  });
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
