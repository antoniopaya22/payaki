import assert from "node:assert/strict";
import { after, test } from "node:test";
import { Consola } from "../src/practica/consola.ts";
import { prepara } from "../src/practica/laboratorio.ts";
import { temas } from "../src/practica/laboratorios/todos.ts";
import { acierta, comoLaboratorio, normaliza } from "../src/practica/reto.ts";
import { deTerminal, retos } from "../src/practica/retos/todos.ts";
import { binario } from "./openssl.ts";
import { torpezasEnRetos } from "./torpezas-en-retos.ts";

after(() => void (process.exitCode = undefined));

const abre = async (reto: (typeof retos)[number]) => {
  const consola = new Consola(await binario, { pregunta: async () => null, edita: async () => null });
  await prepara(consola, [], comoLaboratorio(reto));
  return consola;
};

test("cada tema acaba con algún reto y todos tienen pistas y explicación", () => {
  for (const { id } of temas) assert.ok(retos.some((r) => r.tema === id), id);
  assert.equal(new Set(retos.map(({ id }) => id)).size, retos.length);
  for (const { id, pistas, final, respuesta, comprueba, python } of retos) {
    assert.ok(pistas.length >= 3 && final.length >= 2, id);
    assert.equal([respuesta, comprueba, python].filter(Boolean).length, 1, `${id}: o se contesta o se arregla`);
  }
});

for (const reto of deTerminal) {
  test(`${reto.id}: la solución lo resuelve y al abrirlo no lo estaba`, async () => {
    const consola = await abre(reto);
    assert.ok(Object.keys(await consola.archivos()).length, "no hay archivos");
    if (reto.comprueba) assert.equal(await reto.comprueba(await consola.mesa("", "")), undefined, "ya dice algo antes de empezar");
    const { texto } = await consola.ejecuta(reto.solucion);
    if (reto.comprueba) assert.equal(await reto.comprueba(await consola.mesa(reto.solucion, texto)), true, texto);
    else assert.ok(reto.respuesta!.buenas.some((b) => normaliza(texto).includes(normaliza(b))), texto);
  });

  const torpezas = torpezasEnRetos[reto.id];
  if (reto.comprueba)
    test(`${reto.id}: los errores típicos se explican`, async () => {
      assert.ok(torpezas?.length, "faltan torpezas");
      for (const [orden, dice] of torpezas) {
        const consola = await abre(reto);
        const { texto } = await consola.ejecuta(orden);
        assert.match(String(await reto.comprueba!(await consola.mesa(orden, texto))), dice, `$ ${orden}\n${texto}`);
      }
    });
}

test("la respuesta se acepta con tildes, mayúsculas o comillas", () => {
  const mensaje = retos.find(({ id }) => id === "mensaje-interceptado")!;
  assert.ok(acierta(mensaje, "  Por la COCINA. "));
  assert.ok(!acierta(mensaje, "por la puerta principal"));
});
