import assert from "node:assert/strict";
import { test } from "node:test";
import { acierta, cuentas, mcd, potencia, suma, type Azar } from "../src/practica/cuentas.ts";

/** Azar que se repite, para que un fallo se pueda volver a ver */
const azarDe = (semilla: number): Azar => (tope) => {
  semilla = (semilla * 1103515245 + 12345) % 2147483648;
  return Math.floor((semilla / 2147483648) * tope);
};
const numeros = (texto: string) => texto.match(/\d+/g)!.map(Number);

for (const cuenta of cuentas) {
  test(`${cuenta.id}: las soluciones son correctas en 300 casos`, () => {
    for (let i = 0; i < 300; i++) {
      const { planteamiento, apartados } = cuenta.inventa(azarDe(i * 7919 + 1));
      const r = apartados.map((a) => a.respuesta);
      const n = numeros(planteamiento);
      for (const a of apartados) {
        assert.ok(acierta(a, a.respuesta) && !acierta(a, "") && !acierta(a, "0"), `${planteamiento} ${a.pregunta}`);
        assert.doesNotMatch(a.como + a.pregunta, /NaN|undefined|null|Infinity/, planteamiento);
      }
      if (cuenta.id === "rsa") {
        const [p, q, e] = n;
        const [modulo, , d, c, m] = r.map(Number);
        assert.equal(modulo, p * q);
        assert.equal(mcd(e, (p - 1) * (q - 1)), 1);
        assert.equal(potencia(c, d, modulo), m, planteamiento);
        assert.notEqual(c, m);
      } else if (cuenta.id === "diffie-hellman") {
        const [p, , a, b] = n;
        assert.equal(potencia(Number(r[1]), a, p), potencia(Number(r[0]), b, p));
        assert.equal(r[2], r[3]);
      } else if (cuenta.id === "elgamal") {
        const [p, , x, m] = n;
        const mascara = potencia(Number(r[1]), x, p);
        assert.equal((m * mascara) % p, Number(r[2]), planteamiento);
        const [, segundo] = apartados[3].pregunta.match(/c₂ = (\d+)/)!;
        assert.equal((Number(r[3]) * mascara) % p, Number(segundo), planteamiento);
        assert.notEqual(r[3], String(m));
      } else if (cuenta.id === "curva") {
        const [, a = "1", b, p] = planteamiento.match(/x³ \+ (\d+)?x \+ (\d+) módulo (\d+)/)!;
        const G = numeros(planteamiento.split("G = ")[1]) as [number, number];
        for (const punto of [G, numeros(r[1]), numeros(r[2])]) {
          assert.equal((punto[0] ** 3 + Number(a) * punto[0] + Number(b)) % Number(p), punto[1] ** 2 % Number(p), planteamiento);
        }
        let Q: [number, number] | null = null;
        for (let k = 0; k < Number(r[3]); k++) Q = suma(Q, G, Number(a), Number(p));
        assert.deepEqual(Q, numeros(apartados[3].pregunta).slice(0, 2), planteamiento);
      } else if (cuenta.id === "numero-repetido") {
        const [orden, r1, s1, h1, r2, s2, h2] = n;
        const [, k, d] = r.map(Number);
        assert.equal(r1, r2);
        assert.equal((s1 * k) % orden, (h1 + r1 * d) % orden, planteamiento);
        assert.equal((s2 * k) % orden, (h2 + r2 * d) % orden, planteamiento);
      } else {
        const [n1, n2] = numeros(planteamiento.replace(/[₁₂]/g, ""));
        assert.equal(Number(r[0]) * Number(r[1]), n1);
        assert.equal(Number(r[0]) * Number(r[2]), n2);
      }
    }
  });
}
