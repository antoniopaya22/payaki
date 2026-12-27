import assert from "node:assert/strict";
import { test } from "node:test";
import { laboratorios } from "../src/practica/laboratorios/todos.ts";

test("cada laboratorio tiene un nombre propio y su título acaba en el remate", () => {
  assert.equal(new Set(laboratorios.map(({ id }) => id)).size, laboratorios.length);
  for (const { id, titulo, remate } of laboratorios) assert.ok(titulo.endsWith(remate), id);
});

test("cada laboratorio hereda solo archivos que el anterior deja", () => {
  for (const { id, viene } of laboratorios) {
    if (viene) assert.ok(laboratorios.find((l) => l.id === viene)?.deja?.length, id);
  }
});
