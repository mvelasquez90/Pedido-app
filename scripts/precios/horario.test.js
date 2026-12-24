// node --test scripts/precios/horario.test.js
import assert from "node:assert/strict";
import { test } from "node:test";
import { estaAlDia, fechaArgentina, proximaBusqueda, tocaBuscar } from "./horario.js";

const a = hora => Date.parse(`${hora}:00-03:00`);

test("la fecha es la de Argentina, no la del servidor", () => {
  assert.equal(fechaArgentina(a("2026-12-24T22:30")), "2026-12-24");
  assert.equal(fechaArgentina(a("2026-12-25T00:10")), "2026-12-25");
  assert.equal(fechaArgentina(a("2027-01-01T10:00"), -1), "2026-12-31");
});

test("a la mañana espera, si ya están los de ayer", () => {
  assert.equal(tocaBuscar("2026-12-23", a("2026-12-24T10:00")), false);
  assert.equal(tocaBuscar("2026-12-22", a("2026-12-24T10:00")), true);
  assert.equal(tocaBuscar(null, a("2026-12-24T10:00")), true);
});

test("desde las 12:30 busca hasta tener los del día", () => {
  assert.equal(tocaBuscar("2026-12-23", a("2026-12-24T12:29")), false);
  assert.equal(tocaBuscar("2026-12-23", a("2026-12-24T12:30")), true);
  assert.equal(tocaBuscar("2026-12-24", a("2026-12-24T12:30")), false);
  assert.equal(estaAlDia("2026-12-24", a("2026-12-24T23:59")), true);
});

test("reintenta a la media hora y no se pasa de las 12:30", () => {
  assert.equal(proximaBusqueda(a("2026-12-24T12:10")), a("2026-12-24T12:30"));
  assert.equal(proximaBusqueda(a("2026-12-24T14:00")), a("2026-12-24T14:30"));
});
