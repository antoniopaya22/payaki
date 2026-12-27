import assert from "node:assert/strict";
import { after, test } from "node:test";
import { Consola } from "../src/practica/consola.ts";
import { esPregunta, prepara, type Laboratorio } from "../src/practica/laboratorio.ts";
import { laboratorios } from "../src/practica/laboratorios/todos.ts";
import { binario } from "./openssl.ts";
import { torpezas } from "./torpezas.ts";

// OpenSSL deja su código de salida en el proceso, y eso haría fallar la prueba entera.
after(() => void (process.exitCode = undefined));

const abre = async (laboratorio: Laboratorio) => {
  const consola = new Consola(await binario, { pregunta: async () => null, edita: async () => null });
  await prepara(consola, laboratorios, laboratorio);
  return consola;
};

for (const laboratorio of laboratorios) {
  const { id, pasos } = laboratorio;

  test(`${id}: la solución de cada paso se acepta, y antes de hacerla no`, async () => {
    const consola = await abre(laboratorio);
    let anterior = await consola.mesa("", "");
    for (const paso of pasos) {
      if (esPregunta(paso)) continue;
      assert.notEqual(await paso.comprueba(anterior), true, `«${paso.titulo}» ya estaba hecho`);
      const { texto, incompleta } = await consola.ejecuta(paso.orden);
      assert.ok(!incompleta, `«${paso.titulo}»: orden sin terminar`);
      anterior = await consola.mesa(paso.orden, texto);
      assert.equal(await paso.comprueba(anterior), true, `«${paso.titulo}»\n${texto}`);
    }
    for (const nombre of laboratorio.deja ?? []) assert.ok((await consola.archivos())[nombre], `falta ${nombre}`);
  });

  test(`${id}: los errores típicos se explican`, async () => {
    for (const [titulo, ordenes] of Object.entries(torpezas[id] ?? {})) {
      const numero = pasos.findIndex((p) => p.titulo === titulo);
      assert.ok(numero >= 0, `No hay ningún paso «${titulo}»`);
      for (const [orden, dice] of ordenes) {
        const consola = await abre(laboratorio);
        for (const paso of pasos.slice(0, numero)) if (!esPregunta(paso)) await consola.ejecuta(paso.orden);
        const { texto } = await consola.ejecuta(orden);
        const paso = pasos[numero];
        const veredicto = !esPregunta(paso) && (await paso.comprueba(await consola.mesa(orden, texto)));
        assert.match(String(veredicto), dice, `${titulo}\n$ ${orden}\n${texto}`);
      }
    }
  });

  test(`${id}: las preguntas tienen una sola respuesta buena y todas se explican`, () => {
    for (const paso of pasos.filter(esPregunta)) {
      assert.equal(paso.opciones.filter((o) => o.bien).length, 1, paso.titulo);
      assert.ok(paso.opciones.every((o) => o.porque.length > 30), paso.titulo);
    }
  });
}

test("cada laboratorio hereda solo archivos que el anterior deja", () => {
  for (const { id, viene } of laboratorios) {
    if (viene) assert.ok(laboratorios.find((l) => l.id === viene)?.deja?.length, id);
  }
});
