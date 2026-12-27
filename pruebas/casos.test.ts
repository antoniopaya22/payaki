import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { after, test } from "node:test";
import { codigoAlAzar, creaCaso, leeCodigo, motivos, variantes, type Caso, type Respuesta } from "../src/practica/caso.ts";
import { motor } from "../src/practica/motor.ts";
import { errorEsperado, verifica } from "../src/practica/openssl.ts";
import { revisa } from "../src/practica/revisa.ts";

// OpenSSL deja su código de salida en el proceso, y eso haría fallar la prueba entera.
after(() => void (process.exitCode = undefined));

const muchos = Array.from({ length: 20_000 }, codigoAlAzar);

/** Busca `cuantos` casos de una variante. */
function busca(respuesta: Respuesta, variante: string, cuantos: number) {
  const casos: Caso[] = [];
  for (const codigo of muchos) {
    const caso = creaCaso(codigo);
    if (caso.respuesta === respuesta && caso.variante === variante) casos.push(caso);
    if (casos.length === cuantos) return casos;
  }
  throw new Error(`No hay bastantes casos de ${respuesta}/${variante}`);
}

test("las ocho comprobaciones encuentran el fallo de cada caso, y ninguno más", () => {
  for (const codigo of muchos) {
    const caso = creaCaso(codigo);
    const fallan = Object.entries(revisa(caso)).filter(([, { tipo }]) => tipo === "invalido").map(([motivo]) => motivo);
    assert.deepEqual(fallan, caso.respuesta === "valido" ? [] : [caso.respuesta], codigo);
    if (caso.respuesta === "valido") {
      assert.ok(Object.values(revisa(caso)).every(({ tipo }) => tipo === "valido"), codigo);
    }
  }
});

test("ningún texto lleva datos sin rellenar", () => {
  for (const codigo of muchos.slice(0, 5000)) {
    for (const { texto } of Object.values(revisa(creaCaso(codigo)))) {
      assert.doesNotMatch(texto, /undefined|null|NaN|Invalid|\[object|«»|\s\s|\.\./, codigo);
    }
  }
});

test("un código da siempre el mismo caso", () => {
  const [a, b] = [creaCaso("K7F2"), creaCaso("K7F2")];
  assert.deepEqual(a, b);
  // Si esto falla, han cambiado los casos de los códigos que ya se han compartido.
  assert.equal(`${a.respuesta}/${a.variante} ${a.sitio} ${a.hoy.toISOString()} ${a.web.serie}`, "valido/normal entradas.example 2027-08-26T12:00:00.000Z 22:E5:7B:36:71:65:58:E0");
});

test("los códigos se leen como los escriba quien los dicta", () => {
  assert.equal(leeCodigo(" k7f2 "), "K7F2");
  for (const malo of [null, "", "K7F", "K7F22", "K7O2", "K7F!"]) assert.equal(leeCodigo(malo), undefined);
});

test("salen todos los motivos, y más o menos uno de cada cinco es válido", () => {
  const cuenta = Map.groupBy(muchos, (c) => creaCaso(c).respuesta);
  assert.equal(cuenta.size, Object.keys(motivos).length + 1);
  const validos = cuenta.get("valido")!.length / muchos.length;
  assert.ok(validos > 0.17 && validos < 0.23, `${validos}`);
});

test("OpenSSL da el mismo veredicto y por el mismo motivo", async (t) => {
  const ruta = new URL(import.meta.resolve("openssl-wasm/bin/openssl-3.5.10/openssl.wasm"));
  const ejecuta = motor(await WebAssembly.compile(await readFile(ruta)));
  for (const [respuesta, formas] of Object.entries(variantes) as [Respuesta, readonly string[]][]) {
    for (const variante of formas) {
      await t.test(`${respuesta}/${variante}`, async () => {
        for (const caso of busca(respuesta, variante, respuesta === "valido" ? 24 : 6)) {
          const { error, salida } = await verifica(caso, ejecuta);
          assert.equal(error, errorEsperado(caso), `${caso.codigo}\n${salida}`);
        }
      });
    }
  }
});
