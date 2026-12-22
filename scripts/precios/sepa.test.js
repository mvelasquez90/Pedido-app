// node --test scripts/precios/sepa.test.js
import assert from "node:assert/strict";
import { test } from "node:test";
import { armarCatalogo, CADENAS, compactar, elegirMedida, leerPromo, medidaDeFila, medidaDeTexto, revisarCambio } from "./sepa.js";

const fila = (cantidad, unidad, cantidadRef = "", unidadRef = "") => ({
  productos_cantidad_presentacion: cantidad,
  productos_unidad_medida_presentacion: unidad,
  productos_cantidad_referencia: cantidadRef,
  productos_unidad_medida_referencia: unidadRef
});

test("tamaño según cómo lo informa cada cadena", () => {
  assert.deepEqual(medidaDeFila(fila("0.46", "KG"), "masonline"), { valor: 460, unidad: "g" });
  assert.deepEqual(medidaDeFila(fila("1", "UNI", "1500", "CM3"), "carrefour"), { valor: 1500, unidad: "ml" });
  assert.deepEqual(medidaDeFila(fila(".46", "gr."), "jumbo"), { valor: 460, unidad: "g" });
  assert.deepEqual(medidaDeFila(fila("1.50", "lt."), "jumbo"), { valor: 1500, unidad: "ml" });
  assert.equal(medidaDeFila(fila("1", "EA"), "masonline"), null);
});

test("tamaño escrito en el nombre", () => {
  assert.deepEqual(medidaDeTexto("CANUELAS ACEITE DE GIRASOL 1.5L"), { valor: 1500, unidad: "ml" });
  assert.deepEqual(medidaDeTexto("Salchichas x12 460 gr E/V-460-gr."), { valor: 460, unidad: "g" });
  assert.equal(medidaDeTexto("SALCH X12 VIENISSIMA"), null);
});

test("gana el tamaño en el que más fuentes coinciden", () => {
  const g = valor => ({ valor, unidad: "g" });
  assert.deepEqual(elegirMedida([g(500), g(1), g(500)]), { ...g(500), dudosa: false });
  assert.equal(elegirMedida([g(500), g(900)]).dudosa, true);
  assert.equal(elegirMedida([null]), null);
});

test("promociones con vigencia y cantidad mínima", () => {
  const p = leerPromo("5000", "Llevando 2 unidades - Vigencia: Desde el 17/12/2026 Hasta el 31/12/2026", 8000);
  assert.deepEqual([p.precio, p.desde, p.hasta, p.minimo], [5000, "2026-12-17", "2026-12-31", 2]);
  assert.equal(leerPromo("10", "Vigente hasta el 2027-01-05 hasta agotar Stock", 20).hasta, "2027-01-05");
  assert.equal(leerPromo("", "", 8000), null);
  assert.equal(leerPromo("9000", "x", 8000), null);
});

test("une el mismo código entre cadenas", () => {
  const comercio = (id, nombre, marca, lista) => ({
    cadena: CADENAS.find(c => c.id === id),
    sucursales: [{ id: `${id}-1`, cadena: id, nombre: "", direccion: "" }],
    filas: [{ sucursal: `${id}-1`, ean: "7790000000001", nombre, marca, medida: null, lista, promos: [] }]
  });
  const { productos } = armarCatalogo([
    comercio("masonline", "YERBA 500G", "MARCA", 100),
    comercio("anonima", "Yerba, 500 gr", "SIN MARCA", 90)
  ]);
  assert.equal(productos.length, 1);
  assert.equal(productos[0].nombre, "Yerba, 500 gr");
  assert.equal(productos[0].marca, "MARCA");
  assert.deepEqual(productos[0].medida, [500, "g"]);
  assert.equal(productos[0].precioDudoso, undefined);
  assert.deepEqual(productos[0].precios, { "anonima-1": [90], "masonline-1": [100] });
});

test("marca precios muy distintos entre cadenas", () => {
  const con = (id, lista) => ({
    cadena: CADENAS.find(c => c.id === id),
    sucursales: [],
    filas: [{ sucursal: id, ean: "7790000000002", nombre: "Ricota", marca: "", medida: null, lista, promos: [] }]
  });
  assert.equal(armarCatalogo([con("anonima", 5950), con("masonline", 462)]).productos[0].precioDudoso, true);
});

test("la versión de la app junta sucursales con el mismo precio", () => {
  const { sucursales, productos } = compactar({
    fecha: "2026-12-21",
    avisos: [],
    sucursales: [
      { id: "a-1", cadena: "a", nombre: "Uno", direccion: "" },
      { id: "a-2", cadena: "a", nombre: "Dos", direccion: "" },
      { id: "b-1", cadena: "b", nombre: "Tres", direccion: "" }
    ],
    leyendas: [],
    productos: [{
      ean: "7790000000001",
      nombre: "Yerba",
      marca: "M",
      medida: null,
      precioDudoso: true,
      precios: { "a-1": [90], "a-2": [90], "b-1": [100, [[80, 0]]] }
    }]
  });
  assert.deepEqual(sucursales[2], { id: "b-1", cadena: "b" });
  assert.deepEqual(productos[0], ["7790000000001", "Yerba", "M", 0, 2, [[[0, 1], 90], [[2], 100, [[80, 0]]]]]);
});

test("se conservan los precios anteriores si a un supermercado le faltan", () => {
  const version = (fecha, anonima, jumbo) => ({
    fecha,
    sucursales: [{ id: "a-1", cadena: "anonima" }, { id: "j-1", cadena: "jumbo" }],
    productos: [[0, anonima], [1, jumbo]].flatMap(([sucursal, cantidad]) =>
      Array.from({ length: cantidad }, () => ["", "", "", 0, 0, [[[sucursal], 100]]])
    )
  });
  const anterior = version("2026-12-21", 100, 100);

  assert.equal(revisarCambio(version("2026-12-22", 95, 70), anterior), null);
  assert.match(revisarCambio(version("2026-12-22", 100, 69), anterior), /Jumbo pasó de 100 a 69/);
  assert.match(revisarCambio(version("2026-12-24", 0, 100), anterior), /La Anónima pasó de 100 a 0/);
  // Pasada la espera se publica igual, y nunca se vuelve atrás.
  assert.equal(revisarCambio(version("2026-12-25", 0, 100), anterior), null);
  assert.match(revisarCambio(version("2026-12-20", 100, 100), anterior), /más viejos/);
  // Un supermercado que se suma no es un problema.
  assert.equal(revisarCambio(version("2026-12-22", 100, 100), version("2026-12-21", 100, 0)), null);
});
