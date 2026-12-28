import assert from "node:assert/strict";
import { test } from "node:test";
import { ataques, conclusion, conecta, defiende, duplica, exposicion, expuesto, firmaEnElTiempo, nivelDeFirma, potencia, primo, recomienda, recorre, relevo, rsa, tiempo, type Amenaza, type Equipo, type Medida, type Pieza, type Proteccion } from "../src/practica/figuras.ts";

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

test("robar una clave de cifrado expone el pasado; robar una de firma, el futuro", () => {
  const caso = { renueva: 7, robo: 4, cual: "anterior", destruida: false } as const;
  assert.deepEqual(relevo({ ...caso, uso: "cifrar" }).meses, [1, 2, 3, 4]);
  assert.deepEqual(relevo({ ...caso, uso: "firmar" }).meses, [4, 5, 6, 7, 8, 9, 10, 11, 12]);
  assert.deepEqual(relevo({ ...caso, uso: "cifrar", robo: 10 }).meses, [1, 2, 3, 4, 5, 6]);
  assert.deepEqual(relevo({ ...caso, uso: "cifrar", robo: 10, cual: "nueva" }).meses, [7, 8, 9, 10]);
  for (const uso of ["cifrar", "firmar"] as const) {
    assert.deepEqual(relevo({ ...caso, uso, robo: 10, destruida: true }).meses, []);
    assert.deepEqual(relevo({ ...caso, uso, cual: "nueva" }).meses, []);
  }
});

test("cada ataque a una CA se detiene con sus medidas, y el acuerdo entre dos solo se detecta", () => {
  const medidas: Medida[] = ["sin-red", "hsm", "dos", "separa", "registro"];
  const solas = (amenaza: Amenaza) => medidas.filter((m) => defiende(amenaza, new Set([m])).queda === "detenido");
  assert.deepEqual(solas("red"), ["sin-red"]);
  assert.deepEqual(solas("copia"), ["hsm"]);
  assert.deepEqual(solas("empleado"), ["dos", "separa"]);
  assert.deepEqual(solas("rastro"), ["registro"]);
  assert.equal(defiende("acuerdo", new Set(medidas)).queda, "a-medias");
  assert.equal(defiende("red", new Set(["hsm"])).queda, "a-medias");
  assert.equal(defiende("red", new Set(["hsm", "dos"])).queda, "detenido");
  for (const amenaza of ["red", "copia", "empleado", "acuerdo", "rastro"] as const) assert.equal(defiende(amenaza, new Set()).queda, "posible");
});

test("un sello anterior a la revocación salva la firma; uno posterior, no", () => {
  const acepta = (caso: Parameters<typeof firmaEnElTiempo>[0]) => firmaEnElTiempo(caso).acepta;
  assert.equal(acepta({ comprueba: 6 }), true);
  assert.equal(acepta({ comprueba: 14 }), false);
  assert.equal(acepta({ revoca: 5, comprueba: 6 }), false);
  assert.equal(acepta({ revoca: 8, comprueba: 6 }), true);
  assert.equal(acepta({ sello: 2, revoca: 5, comprueba: 18 }), true);
  assert.equal(acepta({ sello: 6, revoca: 5, comprueba: 18 }), false);
  assert.equal(acepta({ sello: 13, comprueba: 18 }), false);
});

test("un secreto queda expuesto si dura más de lo que tarda en llegar la máquina", () => {
  assert.equal(expuesto({ dura: 1, migra: 5, maquina: 12 }), 0);
  assert.equal(expuesto({ dura: 30, migra: 5, maquina: 12 }), 23);
});

test("RSA descifra lo que cifra con cualquier pareja de primos de la figura", () => {
  const primos = [11, 13, 17, 19, 23, 29, 31, 37, 41, 43, 47, 53, 59, 61];
  for (const p of primos)
    for (const q of primos) {
      if (p === q) continue;
      const { n, e, d } = rsa(p, q);
      for (const m of [0, 2, 42, n - 1]) assert.equal(potencia(potencia(m, e, n), d, n), m, `${p} · ${q}`);
    }
});

test("los primos tienen el tamaño pedido", () => {
  for (const bits of [8, 16, 20, 26]) {
    const [p, q] = [primo(bits, Math.random), primo(bits, Math.random)];
    assert.equal((p * q).toString(2).length, 2 * bits);
  }
});

test("duplicando se llega a cualquier punto con pocas operaciones", () => {
  for (let k = 1; k <= 1023; k++) {
    const { usadas, operaciones } = duplica(k);
    assert.equal(usadas.reduce((a, b) => a + b), k);
    assert.ok(operaciones <= 18);
  }
  assert.deepEqual(duplica(13), { potencias: [1, 2, 4, 8], usadas: [1, 4, 8], operaciones: 5, unaAUna: 12 });
});

test("hay una recomendación para cada necesidad, y ninguna es de las que la web desaconseja", () => {
  for (const uso of ["cifrar", "firmar", "acordar", "contrasenas", "huella"] as const)
    for (const largo of [true, false])
      for (const donde of ["web", "propio", "antiguo"] as const) {
        const { algoritmo, porque, evita } = recomienda({ uso, largo, donde });
        assert.ok(porque && evita);
        assert.doesNotMatch(algoritmo, /MD5|SHA-1\b|DES|RC4|ECB|DSA de/);
      }
  assert.match(recomienda({ uso: "acordar", largo: true, donde: "antiguo" }).ojo!, /2035/);
});

test("solo es cualificada con las tres condiciones", () => {
  const nivel = (vincula: boolean, prestador: boolean, dispositivo: boolean) => nivelDeFirma({ vincula, prestador, dispositivo }).nivel;
  assert.equal(nivel(true, true, true), "cualificada");
  for (const [a, b] of [[true, false], [false, true], [false, false]]) assert.equal(nivel(true, a, b), "avanzada");
  assert.equal(nivel(false, true, true), "simple");
});
