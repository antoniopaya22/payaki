import assert from "node:assert/strict";
import { readdir, readFile } from "node:fs/promises";
import { test } from "node:test";
import { estadoDe, marca, siguiente, type Parada } from "../src/practica/avance.ts";
import { barajas } from "../src/practica/barajas.ts";
import { laboratorios } from "../src/practica/laboratorios/todos.ts";
import { retos } from "../src/practica/retos/todos.ts";
import { escaparate } from "../src/lib/escaparate.ts";

const con =
  (guardado: Record<string, unknown>) =>
  <T>(nombre: string) =>
    guardado[nombre] as T | undefined;

test("el estado sale de lo guardado", () => {
  assert.equal(estadoDe("laboratorio:x", 3, con({})), undefined);
  assert.equal(estadoDe("laboratorio:x", 3, con({ "laboratorio:x": [0, 1] })), "medias");
  assert.equal(estadoDe("laboratorio:x", 3, con({ "laboratorio:x": [0, 1, 2] })), "hecho");
  assert.equal(estadoDe("laboratorio:x", 3, con({ "archivos:x": { a: "" } })), undefined);
  assert.equal(estadoDe("laboratorio:reto-x", 1, con({ "archivos:reto-x": { a: "" } })), "medias");
  assert.equal(estadoDe("leido:x", 1, con({ "leido:x": true })), "hecho");
  assert.equal(estadoDe("baraja:x", 10, con({ "baraja:x": 0 })), "hecho");
});

test("se sigue por donde se iba, y al acabar se vuelve a lo que quedó atrás", () => {
  const paradas = ["a", "b", "c", "d"].map((id) => ({ id, clave: `leido:${id}`, total: 1 }) as Parada);
  const toca = (guardado: Record<string, unknown>) => siguiente(paradas, con(guardado))?.id;
  assert.equal(toca({}), "a");
  assert.equal(toca({ "leido:b": true, ultimo: "b" }), "c");
  assert.equal(toca({ ultimo: "c" }), "c");
  assert.equal(toca({ "leido:c": true, "leido:d": true, ultimo: "d" }), "a");
  assert.equal(toca({ "leido:a": true, "leido:b": true, "leido:c": true, "leido:d": true, ultimo: "b" }), undefined);
});

test("cada ficha se apunta con una marca distinta", () => {
  for (const { id, fichas } of barajas) assert.equal(new Set(fichas.map(([texto]) => marca(texto))).size, fichas.length, id);
});

test("en el recorrido, un laboratorio va detrás del que le deja los archivos", async () => {
  const carpeta = new URL("../src/content/apartados/", import.meta.url);
  const textos = await Promise.all((await readdir(carpeta)).map((archivo) => readFile(new URL(archivo, carpeta), "utf8")));
  const dato = (texto: string, cual: string) => new RegExp(`^${cual}: \\[?(.*?)\\]?$`, "m").exec(texto)?.[1] ?? "";
  const orden = textos.sort((a, b) => Number(dato(a, "orden")) - Number(dato(b, "orden"))).flatMap((t) => dato(t, "practicas").split(", "));
  for (const { id, viene } of laboratorios) if (viene) assert.ok(orden.indexOf(viene) < orden.indexOf(id), `${id} va antes que ${viene}`);
});

test("los retos que se enseñan en grande existen", () => {
  for (const id of Object.keys(escaparate)) assert.ok(retos.some((r) => r.id === id), id);
});
