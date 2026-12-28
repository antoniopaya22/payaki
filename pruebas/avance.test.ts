import assert from "node:assert/strict";
import { readdir, readFile } from "node:fs/promises";
import { test } from "node:test";
import { cuando, estadoDe, fallos, hoy, marca, pendientes, siguiente, trasContestar, type Parada } from "../src/practica/avance.ts";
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

test("una ficha fallada vuelve cada vez más tarde, y a la cuarta se retira", () => {
  let queda = trasContestar(undefined, false, 100);
  const dias = [];
  while (queda) {
    dias.push(queda[1]);
    queda = trasContestar(queda, true, queda[1]);
  }
  assert.equal(queda, null);
  assert.deepEqual(dias, [101, 104, 111, 132]);
  assert.deepEqual(trasContestar([3, 100], false, 100), [0, 101]);
});

test("acertarla antes de tiempo, o sin haberla fallado, no cambia nada", () => {
  assert.equal(trasContestar([1, 105], true, 104), undefined);
  assert.equal(trasContestar(undefined, true, 104), undefined);
});

test("se cuenta lo que toca hoy y cuándo vuelve lo demás", () => {
  const todos = { a: { x: [0, 10], y: [1, 14] }, b: { z: [2, 12] } } as ReturnType<typeof fallos>;
  assert.deepEqual(pendientes(todos, 12), { porMazo: [{ id: "a", cuantas: 1 }, { id: "b", cuantas: 1 }], hoy: 2, guardadas: 3, proxima: 0 });
  assert.equal(pendientes(todos, 9).proxima, 1);
  assert.equal(pendientes({}, 9).proxima, undefined);
  assert.deepEqual([0, 1, 5].map(cuando), ["hoy", "mañana", "dentro de 5 días"]);
});

test("lo guardado con el formato anterior toca ya", () => {
  assert.deepEqual(fallos(con({ fallos: { a: ["x"] } }) as Parameters<typeof fallos>[0]), { a: { x: [0, 0] } });
});

test("el día cambia a medianoche, en la hora local", () => {
  assert.equal(hoy(new Date(2027, 0, 4, 23, 59)) + 1, hoy(new Date(2027, 0, 5, 0, 1)));
});
