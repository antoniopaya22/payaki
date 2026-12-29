import assert from "node:assert/strict";
import { test } from "node:test";
import { abreGamal, altura, anosProbando, ataques, cifraGamal, claveDeDos, conclusion, conecta, deduceGamal, defiende, despliegue, desplaza, duplica, entra, ESPANOL, exposicion, expuesto, factores, firmaEnElTiempo, GAMAL, nivelDeFirma, ORDEN, parecido, potencia, primo, recomienda, recorre, relevo, respuestaSchnorr, resumen19, rotacion, rsa, sumaPuntos, tiempo, type Amenaza, type Equipo, type Intento, type Medida, type Metodo, type Nodo, type Pieza, type Proteccion, type Punto } from "../src/practica/figuras.ts";
import { suma } from "../src/practica/cuentas.ts";

type Punto19 = ReturnType<typeof suma>;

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

test("robar una clave de cifrado expone todo lo que cifró; robar una de firma, el futuro", () => {
  const caso = { renueva: 7, robo: 4, cual: "anterior", destruida: false } as const;
  assert.deepEqual(relevo({ ...caso, uso: "cifrar" }).meses, [1, 2, 3, 4, 5, 6]);
  assert.deepEqual(relevo({ ...caso, uso: "firmar" }).meses, [4, 5, 6, 7, 8, 9, 10, 11, 12]);
  assert.deepEqual(relevo({ ...caso, uso: "cifrar", robo: 10 }).meses, [1, 2, 3, 4, 5, 6]);
  assert.deepEqual(relevo({ ...caso, uso: "cifrar", robo: 10, cual: "nueva" }).meses, [7, 8, 9, 10, 11, 12]);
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

test("ElGamal: se descifra, es maleable y repetir el exponente descubre el otro mensaje", () => {
  const { p, g } = GAMAL;
  for (const privada of [3, 127, 400]) {
    const publica = potencia(g, privada, p);
    for (const k of [5, 88, 311])
      for (const m of [1, 40, 200]) {
        const [a, b] = cifraGamal(m, publica, k);
        assert.equal(abreGamal([a, b], privada), m);
        assert.equal(abreGamal([a, (b * 2) % p], privada), 2 * m);
        assert.equal(deduceGamal(m, [a, b], cifraGamal(75, publica, k)), 75);
        assert.notEqual(deduceGamal(m, [a, b], cifraGamal(75, publica, k + 1)), 75);
      }
  }
});

test("los factores se cuentan por categorías, no por métodos", () => {
  const cuantos = (...m: Metodo[]) => factores(new Set(m)).cuantos;
  assert.equal(cuantos(), 0);
  assert.equal(cuantos("contrasena", "pregunta"), 1);
  assert.equal(cuantos("sms", "codigo"), 1);
  assert.equal(cuantos("contrasena", "sms"), 2);
  assert.equal(cuantos("passkey"), 2);
  assert.equal(cuantos("contrasena", "passkey"), 3);
});

test("solo la passkey detiene una web falsa, y nada evita el robo de la sesión", () => {
  const metodos: Metodo[] = ["contrasena", "pregunta", "sms", "codigo", "passkey"];
  for (let n = 1; n < 32; n++) {
    const puestos = new Set(metodos.filter((_, i) => n & (1 << i)));
    const pasa = (intento: Intento) => entra(puestos, intento).entra;
    assert.equal(pasa("web"), !puestos.has("passkey"));
    assert.equal(pasa("sesion"), true);
    assert.equal(pasa("filtracion"), !["sms", "codigo", "passkey"].some((m) => puestos.has(m as Metodo)));
    if (pasa("filtracion")) assert.ok(pasa("sim"));
  }
  assert.equal(entra(new Set(["sms", "codigo"]), "filtracion").porque, "Le falta el código del SMS y el código de la aplicación.");
});

test("los años de probar claves salen en su orden de magnitud", () => {
  assert.equal(anosProbando(256, 1e5), 64);
  assert.equal(anosProbando(56, 1e5), 4);
});

test("la suma de dos puntos cae en la curva y no depende del orden", () => {
  const enCurva = ([x, y]: Punto) => Math.abs(y * y - altura(x) ** 2) < 1e-6 * Math.max(1, x ** 3);
  const puntos: Punto[] = [-2, -0.5, 0, 1, 2.5].flatMap((x): Punto[] => [[x, altura(x)], [x, -altura(x)]]);
  for (const P of puntos)
    for (const Q of puntos) {
      const suma = sumaPuntos(P, Q)?.suma;
      assert.equal(suma === undefined, P[0] === Q[0] && P[1] === -Q[1]);
      if (!suma) continue;
      assert.ok(enCurva(suma), `${P} + ${Q}`);
      const alReves = sumaPuntos(Q, P)!.suma;
      assert.ok(Math.abs(suma[0] - alReves[0]) < 1e-9 && Math.abs(suma[1] - alReves[1]) < 1e-9);
    }
  // (P + Q) − Q vuelve a P
  const [P, Q] = [puntos[2], puntos[7]];
  const vuelve = sumaPuntos(sumaPuntos(P, Q)!.suma, [Q[0], -Q[1]])!.suma;
  assert.ok(Math.abs(vuelve[0] - P[0]) < 1e-6 && Math.abs(vuelve[1] - P[1]) < 1e-6);
});

test("el mensaje cifrado se parece al español solo con su clave", () => {
  const claro = "LA REUNION SERA EL LUNES A LAS OCHO EN LA SALA DEL FONDO Y NADIE DEBE SABER QUE EL ACUERDO ESTA CERRADO DESDE EL MES PASADO";
  const cifrado = desplaza(claro, 11);
  const notas = Array.from({ length: 26 }, (_, clave) => parecido(desplaza(cifrado, -clave)));
  assert.equal(desplaza(cifrado, -11), claro);
  assert.equal(notas.indexOf(Math.max(...notas)), 11);
  assert.ok(notas[11] > Math.max(...notas.filter((_, i) => i !== 11)) + 15, notas.join());
  assert.ok(Math.abs(ESPANOL.reduce((a, b) => a + b) - 100) < 1.5);
});

test("renovar termina cuando los dos nodos sirven el certificado nuevo", () => {
  const [viejo, copiado, listo] = [{ disco: 1, memoria: 1 }, { disco: 2, memoria: 1 }, { disco: 2, memoria: 2 }] as Nodo[];
  assert.equal(despliegue(true, [listo, listo], true).titulo, "Renovación terminada");
  assert.equal(despliegue(true, [listo, viejo], true).titulo, "La web falla a la mitad de los usuarios");
  assert.equal(despliegue(true, [copiado, copiado], true).titulo, "La web falla a todos los usuarios");
  assert.equal(despliegue(true, [copiado, viejo], false).titulo, "Falta recargar un servicio");
  assert.equal(despliegue(true, [viejo, viejo], false).titulo, "Emitido, pero sin desplegar");
  assert.equal(despliegue(true, [listo, viejo], false).titulo, "Falta un nodo");
});

test("una firma de Schnorr se comprueba sin la clave, y dos con el mismo número la revelan", () => {
  const punto = (n: number) => {
    let P: Punto19 = null;
    for (let i = 0; i < n % ORDEN; i++) P = suma(P, [5, 1], 2, 17);
    return P;
  };
  for (let x = 2; x < ORDEN; x++)
    for (let k = 2; k < ORDEN; k++) {
      const [P, R] = [punto(x)!, punto(k)!];
      const [e1, e2] = ["Pagar 200 €", "Pagar 300 €"].map((m) => resumen19(R, P, m));
      const [s1, s2] = [e1, e2].map((e) => respuestaSchnorr(k, e, x));
      assert.deepEqual(punto(s1), suma(R, punto(e1 * x), 2, 17), `x=${x} k=${k}`);
      if (e1 !== e2) assert.equal(claveDeDos([e1, s1], [e2, s2]), x);
      assert.ok(["Pagar 300 €", "Pagar 400 €", "Pagar 500 €"].some((m) => resumen19(R, P, m) !== e1));
    }
});

test("K1 se retira cuando ya no pueden llegar mensajes firmados con ella", () => {
  assert.equal(rotacion({ entra: 5, retira: 8, tarda: 0 }).tipo, "bien");
  assert.equal(rotacion({ entra: 5, retira: 7, tarda: 0 }).tipo, "corte");
  assert.equal(rotacion({ entra: 5, retira: 3, tarda: 0 }).titulo, "El servicio se interrumpe");
  assert.match(rotacion({ entra: 5, retira: 9, tarda: 0 }).titulo, /un día más/);
  assert.match(rotacion({ entra: 5, retira: 8, tarda: 4 }).titulo, /4 días más/);
});
