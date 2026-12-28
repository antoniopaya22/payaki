import assert from "node:assert/strict";
import { test } from "node:test";
import { ataques, conclusion, conecta, exposicion, recorre, tiempo, type Equipo, type Pieza, type Proteccion } from "../src/practica/figuras.ts";

const protecciones: Proteccion[] = ["cifrado", "huella", "codigo", "firma"];
const combinaciones = Array.from({ length: 16 }, (_, n) => new Set(protecciones.filter((_, i) => n & (1 << i))));
const detiene = (puestas: Set<Proteccion>) => Object.values(ataques(puestas)).filter(({ evitado }) => evitado).length;

test("solo el cifrado y la firma, juntos, detienen los cuatro ataques", () => {
  for (const puestas of combinaciones) assert.equal(detiene(puestas) === 4, puestas.has("cifrado") && puestas.has("firma"), [...puestas].join());
  assert.equal(detiene(new Set()), 0);
});

test("una huella sin nada más no detiene a un atacante", () => {
  assert.equal(detiene(new Set(["huella"])), 0);
  for (const puestas of combinaciones) assert.equal(detiene(new Set([...puestas, "huella"])), detiene(puestas));
});

test("con una clave compartida, Ana puede negar lo que envió", () => {
  const { negar, modificar, suplantar } = ataques(new Set(["codigo"]));
  assert.deepEqual([negar.evitado, modificar.evitado, suplantar.evitado], [false, true, true]);
});

test("la cadena se acepta si el servidor envía la intermedia y el equipo tiene la raíz", () => {
  const piezas: Pieza[] = ["intermedia", "raiz", "otra-raiz"];
  const grupos = Array.from({ length: 8 }, (_, n) => new Set(piezas.filter((_, i) => n & (1 << i))));
  for (const envia of grupos)
    for (const almacen of grupos) {
      const { acepta } = conclusion(envia, almacen);
      assert.equal(acepta, envia.has("intermedia") && almacen.has("raiz"));
      assert.equal(recorre(envia, almacen).at(-1)!.bien, acepta);
    }
});

test("sin la intermedia, una web pública funciona solo en los navegadores", () => {
  const equipos: Equipo[] = ["chrome", "firefox", "java", "movil", "contenedor"];
  const van = (ca: "publica" | "empresa", enviaIntermedia: boolean, instalada = false) => equipos.filter((e) => conecta(e, { ca, enviaIntermedia }, instalada).bien);
  assert.deepEqual(van("publica", true), ["chrome", "firefox", "java"]);
  assert.deepEqual(van("publica", false), ["chrome", "firefox"]);
  assert.deepEqual(van("publica", true, true), equipos);
  assert.deepEqual(van("empresa", true), []);
  assert.deepEqual(van("empresa", true, true), equipos);
  assert.deepEqual(van("empresa", false, true), []);
});

test("bloquear la lista solo sirve contra quien acepta la conexión sin ella", () => {
  const caso = { revoca: 24, publica: 48, caduca: 90 * 24, bloqueada: false };
  assert.deepEqual([exposicion("exige", caso).horas, exposicion("permisivo", caso).horas, exposicion("nunca", caso).horas], [72, 72, 2160]);
  const con = { ...caso, bloqueada: true };
  assert.deepEqual([exposicion("exige", con).horas, exposicion("permisivo", con).horas], [72, 2160]);
  assert.equal(exposicion("exige", { ...caso, caduca: 48 }).horas, 48);
});

test("los plazos se escriben en días y horas", () => {
  assert.deepEqual([1, 24, 25, 76, 0].map(tiempo), ["1 hora", "1 día", "1 día y 1 hora", "3 días y 4 horas", "0 horas"]);
});
