import assert from "node:assert/strict";
import { test } from "node:test";
import { glosario } from "../src/data/glosario.ts";
import { busca, llana, type Hallazgo } from "../src/practica/busca.ts";
import { retos } from "../src/practica/retos/todos.ts";
import { laboratorios } from "../src/practica/laboratorios/todos.ts";

const todo: Hallazgo[] = [
  ...glosario.map(({ id, nombre, definicion }) => ({ tipo: "Glosario", titulo: nombre, texto: definicion, destino: `glosario/#${id}` })),
  ...laboratorios.map(({ id, titulo, resumen }) => ({ tipo: "Laboratorio", titulo, texto: resumen, destino: `practicar/${id}/` })),
  ...retos.map(({ id, titulo, gancho }) => ({ tipo: "Reto", titulo, texto: gancho, destino: `retos/${id}/` })),
];
const primero = (pregunta: string) => busca(todo, pregunta)[0]?.titulo ?? "nada";

test("da igual escribir con tildes, mayúsculas o signos", () => {
  assert.equal(llana("  ¿Contraseña de Mou? "), "contrasena de mou");
  for (const pregunta of ["la contraseña de mou", "LA CONTRASENA DE MOU", "mou contraseña"]) assert.equal(primero(pregunta), "La contraseña de Mou");
});

test("una sigla lleva a su término del glosario", () => {
  for (const { nombre } of glosario) {
    const sigla = nombre.replace(/ \(.*/, "");
    assert.ok(primero(sigla).startsWith(sigla), `${sigla} → ${primero(sigla)}`);
  }
});

test("tienen que estar todas las palabras", () => {
  for (const { titulo, texto, tipo } of busca(todo, "clave ssh")) assert.match(llana(`${titulo} ${texto} ${tipo}`), /clave/);
  assert.deepEqual(busca(todo, "clave xyzzy"), []);
  assert.deepEqual(busca(todo, "  "), []);
});

test("encuentra aunque se pregunte en inglés o con otra palabra", () => {
  assert.ok(busca(todo, "password").length > 0);
  for (const pregunta of ["revocar", "revocado", "anular"]) assert.ok(busca(todo, pregunta).length > 0, pregunta);
});
