import assert from "node:assert/strict";
import { readdir, readFile } from "node:fs/promises";
import { test } from "node:test";
import { temas } from "../src/practica/laboratorios/todos.ts";
import { preguntas } from "../src/practica/preguntas.ts";
import { CUANTAS, corrige, empieza, flojo, idDe, sortea, tiempo, type Hecho } from "../src/practica/simulacro.ts";

const carpeta = new URL("../src/content/apartados/", import.meta.url);
const temaDelApartado = new Map<string, string>();
for (const archivo of await readdir(carpeta)) temaDelApartado.set(archivo.replace(".mdx", ""), /^tema: (.*)$/m.exec(await readFile(new URL(archivo, carpeta), "utf8"))![1]);
const papeletas = preguntas.map(({ texto, apartado }) => ({ id: idDe(texto), tema: temaDelApartado.get(apartado)! }));
const temaDe = (id: string) => papeletas.find((p) => p.id === id)!.tema;

test("cada pregunta tiene cuatro respuestas distintas, su porqué y un apartado donde leerlo", () => {
  assert.equal(new Set(papeletas.map(({ id }) => id)).size, preguntas.length);
  for (const { texto, respuestas, porque, apartado } of preguntas) {
    assert.equal(new Set(respuestas).size, 4, texto);
    assert.ok(porque.length > 30, texto);
    assert.ok(temaDelApartado.has(apartado), apartado);
    assert.equal((texto + respuestas.join("") + porque).split("`").length % 2, 1, texto);
  }
});

test("todos los apartados y todos los temas tienen preguntas de sobra", () => {
  for (const apartado of temaDelApartado.keys()) assert.ok(preguntas.some((p) => p.apartado === apartado), apartado);
  for (const { id } of temas) assert.ok(papeletas.filter(({ tema }) => tema === id).length >= 8, id);
});

test("la respuesta buena no se adivina por ser la más larga", () => {
  const largas = preguntas.filter(({ respuestas: [buena, ...malas] }) => malas.every((m) => m.length < buena.length));
  assert.ok(largas.length / preguntas.length < 0.33, `${largas.length} de ${preguntas.length}`);
});

test("en cada simulacro sale al menos una de cada tema, sin repetir", () => {
  for (let i = 0; i < 50; i++) {
    const ids = sortea(papeletas);
    assert.equal(new Set(ids).size, CUANTAS);
    assert.equal(new Set(ids.map(temaDe)).size, temas.length);
  }
});

test("no se repite ninguna mientras queden sin salir en su tema", () => {
  const vistas: string[] = [];
  for (let i = 0; i < 5; i++) {
    const ids = sortea(papeletas, vistas);
    assert.ok(ids.every((id) => !vistas.includes(id)), `simulacro ${i + 1}`);
    vistas.push(...ids);
  }
});

test("lo que se deja en blanco cuenta como fallo", () => {
  const ids = sortea(papeletas);
  const marcha = empieza(ids, 0);
  assert.equal(marcha.acaba, 30 * 60_000);
  for (const orden of marcha.orden) assert.deepEqual([...orden].sort(), [0, 1, 2, 3]);
  marcha.elegidas = ids.map((_, i) => (i < 6 ? 0 : i < 8 ? 2 : null));
  const { bien, de, flojos } = corrige(marcha, temaDe, 5);
  assert.deepEqual([bien, de], [6, 10]);
  assert.equal(Object.values(flojos).reduce((a, b) => a + b), 4);
});

test("el tema flojo sale cuando se repite, no con un solo fallo", () => {
  const con = (...lista: Record<string, number>[]) => flojo(lista.map((flojos) => ({ cuando: 0, bien: 0, de: 10, flojos }) satisfies Hecho));
  assert.equal(con(), undefined);
  assert.equal(con({ claves: 1 }), undefined);
  assert.equal(con({ claves: 1, politicas: 1 }, { claves: 1 }), "claves");
  assert.equal(con({ claves: 2, politicas: 2 }), undefined);
  assert.equal(con({ claves: 9 }, {}, {}, {}, {}, { politicas: 2 }), "politicas");
});

test("el tiempo se dice en minutos y, al final, en segundos", () => {
  assert.equal(tiempo(30 * 60_000), "30 min");
  assert.equal(tiempo(61_000), "2 min");
  assert.equal(tiempo(60_000), "60 s");
  assert.equal(tiempo(-5), "0 s");
});
