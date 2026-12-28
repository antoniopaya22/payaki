import assert from "node:assert/strict";
import { test } from "node:test";
import { glosario } from "../src/data/glosario.ts";
import { parte } from "../src/lib/terminos.ts";

const ids = (texto: string, vistos = new Set<string>()) => parte(texto, vistos).flatMap((trozo) => (typeof trozo === "string" ? [] : [trozo.id]));

test("cada término se enlaza una sola vez y el texto no cambia", () => {
  const texto = "Una CA raíz firma a la CA intermedia, y otra CA raíz a otra CA.";
  const trozos = parte(texto, new Set());
  assert.deepEqual(ids(texto), ["ca-raiz", "ca-intermedia", "ca"]);
  assert.equal(trozos.map((trozo) => (typeof trozo === "string" ? trozo : trozo.texto)).join(""), texto);
});

test("no se reconocen términos dentro de otras palabras", () => {
  assert.deepEqual(ids("mTLS"), ["mtls"]);
  assert.deepEqual(ids("RSA-PSS, CPU, ACME2, SANTO y la salida"), []);
  assert.deepEqual(ids("Con una sal distinta"), ["sal"]);
  assert.deepEqual(ids("Las CA emiten; la CPS explica cómo."), ["ca", "cps"]);
});

test("los que ya se han visto no se repiten", () => assert.deepEqual(ids("El KDC entrega un TGT", new Set(["kdc"])), ["tgt"]));

test("los identificadores del glosario no se repiten", () => assert.equal(new Set(glosario.map(({ id }) => id)).size, glosario.length));
