import assert from "node:assert/strict";
import { readdir, readFile } from "node:fs/promises";
import { test } from "node:test";
import { barajas } from "../src/practica/barajas.ts";
import { cuentas } from "../src/practica/cuentas.ts";
import { laboratorios, temas } from "../src/practica/laboratorios/todos.ts";

test("cada ficha tiene una respuesta de la lista y la explica", () => {
  for (const { id, opciones, fichas } of barajas) {
    assert.equal(new Set(fichas.map(([texto]) => texto)).size, fichas.length, id);
    for (const [texto, buena, porque] of fichas) {
      assert.ok(opciones.includes(buena), `${id}: ${texto}`);
      assert.ok(porque.length > 30, `${id}: ${texto}`);
    }
    for (const opcion of opciones) assert.ok(fichas.some(([, buena]) => buena === opcion), `${id}: nadie responde «${opcion}»`);
  }
});

test("fichas, cuentas y laboratorios tienen nombres distintos, un tema y un título que acaba en el remate", () => {
  const practicas = [...laboratorios, ...barajas, ...cuentas];
  assert.equal(new Set(practicas.map(({ id }) => id)).size, practicas.length);
  for (const { id, titulo, remate } of practicas) assert.ok(titulo.endsWith(remate), id);
  for (const { id, tema } of [...barajas, ...cuentas]) assert.ok(temas.some((t) => t.id === tema), id);
});

test("a cada práctica se llega desde un solo apartado", async () => {
  const carpeta = new URL("../src/content/apartados/", import.meta.url);
  const enlazadas: string[] = [];
  for (const archivo of await readdir(carpeta)) {
    const [, lista = ""] = (await readFile(new URL(archivo, carpeta), "utf8")).match(/^practicas: \[(.*)\]$/m) ?? [];
    enlazadas.push(...lista.split(", ").filter(Boolean));
  }
  const practicas = [...laboratorios, ...barajas, ...cuentas].map(({ id }) => id);
  assert.deepEqual(enlazadas.sort(), practicas.sort());
});
