import assert from "node:assert/strict";
import { after, test } from "node:test";
import { Consola } from "../src/practica/consola.ts";
import { esPregunta, prepara, type Laboratorio } from "../src/practica/laboratorio.ts";
import { laboratorios } from "../src/practica/laboratorios/todos.ts";
import { binario } from "./openssl.ts";
import { torpezas } from "./torpezas.ts";

// OpenSSL deja su código de salida en el proceso, y eso haría fallar la prueba entera.
after(() => void (process.exitCode = undefined));

const nueva = async () => new Consola(await binario, { pregunta: async () => null, edita: async () => null });
const abre = async (laboratorio: Laboratorio) => {
  const consola = await nueva();
  await prepara(consola, laboratorios, laboratorio);
  return consola;
};
const copia = async (consola: Consola) => {
  const otra = await nueva();
  for (const [nombre, contenido] of Object.entries(await consola.archivos())) await otra.escribe(nombre, contenido);
  return otra;
};

/** Comprueba los laboratorios de una parte. Se reparten en varios archivos para que se prueben a la vez. */
export const prueba = (parte: number, partes: number) => {
  for (const laboratorio of laboratorios.filter((_, i) => i % partes === parte)) {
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
      const suyas = torpezas[id] ?? {};
      for (const titulo of Object.keys(suyas)) assert.ok(pasos.some((p) => p.titulo === titulo), `No hay ningún paso «${titulo}»`);
      const consola = await abre(laboratorio);
      for (const paso of pasos) {
        if (esPregunta(paso)) continue;
        for (const [orden, dice] of suyas[paso.titulo] ?? []) {
          const aparte = await copia(consola);
          const { texto } = await aparte.ejecuta(orden);
          assert.match(String(await paso.comprueba(await aparte.mesa(orden, texto))), dice, `${paso.titulo}\n$ ${orden}\n${texto}`);
        }
        await consola.ejecuta(paso.orden);
      }
    });

    test(`${id}: las preguntas tienen una sola respuesta buena y todas se explican`, () => {
      for (const paso of pasos.filter(esPregunta)) {
        assert.equal(paso.opciones.filter((o) => o.bien).length, 1, paso.titulo);
        assert.ok(paso.opciones.every((o) => o.porque.length > 30), paso.titulo);
      }
    });
  }
};
