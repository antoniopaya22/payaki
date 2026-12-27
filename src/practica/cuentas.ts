// Cuentas con números pequeños: cada caso se inventa en el momento, con su solución explicada.

export interface Apartado {
  pregunta: string;
  respuesta: string;
  /** Cómo se llega, con los números del caso */
  como: string;
  /** Otras respuestas que también valen */
  acepta?(valor: string): boolean;
}
export interface Caso {
  planteamiento: string;
  apartados: Apartado[];
}
/** Devuelve un entero al azar entre 0 y `tope`, sin llegar a `tope`. */
export type Azar = (tope: number) => number;

export interface Cuenta {
  id: string;
  tema: string;
  titulo: string;
  remate: string;
  resumen: string;
  /** Lo que se aprende al terminar */
  moraleja: string;
  inventa(azar: Azar): Caso;
}

const resto = (a: number, m: number) => ((a % m) + m) % m;
export const mcd = (a: number, b: number): number => (b ? mcd(b, a % b) : a);
export const potencia = (base: number, exponente: number, m: number) => {
  let r = 1;
  for (let b = resto(base, m), e = exponente; e; e >>= 1, b = (b * b) % m) if (e & 1) r = (r * b) % m;
  return r;
};
export const inverso = (a: number, m: number) => {
  for (let x = 1; x < m; x++) if (resto(a * x, m) === 1) return x;
  throw new Error(`${a} no tiene inverso módulo ${m}`);
};
const alto = (n: number) => [...String(n)].map((c) => "⁰¹²³⁴⁵⁶⁷⁸⁹"[Number(c)]).join("");
const uno = <T,>(lista: T[], azar: Azar) => lista[azar(lista.length)];
const entre = (desde: number, hasta: number, azar: Azar) => desde + azar(hasta - desde + 1);
const primos = (desde: number, hasta: number) => {
  const lista: number[] = [];
  for (let n = desde; n <= hasta; n++) if (n > 1 && ![2, 3, 5, 7].some((p) => p < n && n % p === 0)) lista.push(n);
  return lista;
};

/** Potencia por cuadrados repetidos, contada paso a paso. */
function cuadrados(base: number, exponente: number, m: number) {
  const pasos: string[] = [];
  const usados: number[] = [];
  let b = resto(base, m);
  for (let i = 1; i <= exponente; i *= 2) {
    pasos.push(`${base}${i > 1 ? alto(i) : ""} → ${b}`);
    if (exponente & i) usados.push(b);
    b = (b * b) % m;
  }
  const r = potencia(base, exponente, m);
  const final = usados.length > 1 ? ` Multiplica los que suman ${exponente}: ${usados.join(" · ")} deja resto ${r}.` : "";
  return `Eleva al cuadrado y quédate con el resto al dividir entre ${m}: ${pasos.join(", ")}.${final}`;
}
const cuentaDelInverso = (a: number, m: number, x: number) => `${a} · ${x} = ${a * x} = ${(a * x - 1) / m} · ${m} + 1`;

const rsa: Cuenta = {
  id: "rsa",
  tema: "algoritmos",
  titulo: "RSA con números pequeños",
  remate: "con números pequeños",
  resumen: "Crea una pareja de claves a partir de dos primos, cifra un número y descífralo.",
  moraleja: "Has calculado la clave privada porque conocías los dos primos. Con primos de 1536 bits no se conoce ningún método viable para obtenerlos a partir del módulo, y en eso se basa la seguridad de RSA.",
  inventa(azar) {
    const p = uno(primos(5, 19), azar);
    const q = uno(primos(7, 23).filter((x) => x !== p), azar);
    const n = p * q;
    const fi = (p - 1) * (q - 1);
    const lambda = fi / mcd(p - 1, q - 1);
    // Con estos se vería mal qué hace cada clave: e y d iguales, o un mensaje que cifrado se queda como estaba.
    const buenos = [3, 5, 7, 11, 13, 17].filter((x) => mcd(x, fi) === 1 && x % lambda !== inverso(x, lambda) && x < fi);
    if (!buenos.length) return rsa.inventa(azar);
    const e = uno(buenos, azar);
    const d = inverso(e, fi);
    const mensajes = Array.from({ length: n - 3 }, (_, i) => i + 2).filter((x) => potencia(x, e, n) !== x);
    const m = uno(mensajes, azar);
    const c = potencia(m, e, n);
    return {
      planteamiento: `Los primos secretos son p = ${p} y q = ${q}. El exponente público es e = ${e}.`,
      apartados: [
        { pregunta: "Calcula el módulo n", respuesta: `${n}`, como: `n = p · q = ${p} · ${q} = ${n}. Se publica junto con e.` },
        { pregunta: "Calcula φ(n)", respuesta: `${fi}`, como: `φ(n) = (p − 1) · (q − 1) = ${p - 1} · ${q - 1} = ${fi}. Es secreto, igual que p y q.` },
        {
          pregunta: `Encuentra d, el inverso de ${e} módulo ${fi}`,
          respuesta: `${d}`,
          como: `Busca un d tal que e · d deje resto 1 al dividir entre ${fi}: ${cuentaDelInverso(e, fi, d)}. Ese d es la clave privada.`,
          acepta: (v) => /^\d+$/.test(v) && Number(v) > 1 && (e * Number(v)) % lambda === 1,
        },
        { pregunta: `Cifra el mensaje ${m}`, respuesta: `${c}`, como: `c = ${m}${alto(e)} mod ${n}. ${cuadrados(m, e, n)}` },
        { pregunta: `Descifra el valor ${c}`, respuesta: `${m}`, como: `m = ${c}${alto(d)} mod ${n} = ${m}. Es el mensaje original: d revierte la operación realizada con e.` },
      ],
    };
  },
};

/** Primos con un generador de todo el grupo */
const grupos: [p: number, g: number][] = [[23, 5], [29, 2], [31, 3], [37, 2], [41, 6], [43, 3], [47, 5]];

const diffieHellman: Cuenta = {
  id: "diffie-hellman",
  tema: "algoritmos",
  titulo: "Un acuerdo Diffie-Hellman",
  remate: "Diffie-Hellman",
  resumen: "Calcula los valores que intercambian las dos partes y comprueba que obtienen el mismo secreto.",
  moraleja: "Por el canal solo se han transmitido p, g y los dos valores públicos. Con números tan pequeños se podría probar cada exponente; con los tamaños reales no es viable.",
  inventa(azar) {
    const [p, g] = uno(grupos, azar);
    const a = entre(3, p - 3, azar);
    let b = entre(3, p - 3, azar);
    if (b === a) b = a === 3 ? 4 : a - 1;
    const [A, B] = [potencia(g, a, p), potencia(g, b, p)];
    const z = potencia(B, a, p);
    return {
      planteamiento: `Los valores públicos son p = ${p} y g = ${g}. Ana elige en secreto a = ${a} y Bruno, b = ${b}.`,
      apartados: [
        { pregunta: "¿Qué número envía Ana?", respuesta: `${A}`, como: `A = ${g}${alto(a)} mod ${p}. ${cuadrados(g, a, p)}` },
        { pregunta: "¿Qué número envía Bruno?", respuesta: `${B}`, como: `B = ${g}${alto(b)} mod ${p}. ${cuadrados(g, b, p)}` },
        { pregunta: `Ana recibe ${B}. ¿Qué secreto calcula?`, respuesta: `${z}`, como: `${B}${alto(a)} mod ${p}. ${cuadrados(B, a, p)}` },
        { pregunta: `Bruno recibe ${A}. ¿Qué secreto calcula?`, respuesta: `${z}`, como: `${A}${alto(b)} mod ${p} = ${z}. El resultado coincide porque los dos calculan ${g} elevado a ${a} · ${b}.` },
      ],
    };
  },
};

const elgamal: Cuenta = {
  id: "elgamal",
  tema: "algoritmos",
  titulo: "Cifra con ElGamal",
  remate: "ElGamal",
  resumen: "Cifra con la clave pública de otra persona y comprueba el efecto de repetir el número aleatorio.",
  moraleja: "La máscara que oculta el mensaje depende de k. Si k se repite, también se repite la máscara, y basta con conocer un mensaje para obtener el otro.",
  inventa(azar) {
    const [p, g] = uno(grupos, azar);
    const x = entre(3, p - 3, azar);
    const k = entre(3, p - 3, azar);
    const m = entre(2, p - 2, azar);
    const m2 = resto(m + entre(1, p - 4, azar) - 1, p - 2) + 1 === m ? m - 1 : resto(m + entre(1, p - 4, azar) - 1, p - 2) + 1;
    const y = potencia(g, x, p);
    const c1 = potencia(g, k, p);
    const s = potencia(y, k, p);
    const c2 = (m * s) % p;
    const otro = (m2 * s) % p;
    const inv = inverso(c2, p);
    return {
      planteamiento: `Se conocen p = ${p} y g = ${g}. La clave privada de Bruno es x = ${x}. Ana quiere enviarle m = ${m} y elige de forma aleatoria k = ${k}.`,
      apartados: [
        { pregunta: "¿Cuál es la clave pública de Bruno?", respuesta: `${y}`, como: `y = ${g}${alto(x)} mod ${p}. ${cuadrados(g, x, p)}` },
        { pregunta: "Primera parte del cifrado, c₁", respuesta: `${c1}`, como: `c₁ = ${g}${alto(k)} mod ${p}. ${cuadrados(g, k, p)}` },
        { pregunta: "Segunda parte del cifrado, c₂", respuesta: `${c2}`, como: `La máscara es y elevado a k: ${y}${alto(k)} mod ${p} = ${s}. Después, c₂ = ${m} · ${s} mod ${p} = ${c2}.` },
        {
          pregunta: `Ana repite k con otro mensaje y obtiene c₂ = ${otro}. Si el primero era ${m}, ¿cuál es el segundo?`,
          respuesta: `${m2}`,
          como: `La máscara es la misma, así que se elimina al dividir. El inverso de ${c2} módulo ${p} es ${inv}, y ${otro} · ${inv} · ${m} deja resto ${m2}. No se ha necesitado ninguna clave.`,
        },
      ],
    };
  },
};

type Punto = [x: number, y: number] | null;
/** Suma de puntos en y² = x³ + ax + b módulo p. `null` es el punto del infinito. */
export function suma(P: Punto, Q: Punto, a: number, p: number): Punto {
  if (!P) return Q;
  if (!Q) return P;
  if (P[0] === Q[0] && resto(P[1] + Q[1], p) === 0) return null;
  const l = pendiente(P, Q, a, p);
  const x = resto(l * l - P[0] - Q[0], p);
  return [x, resto(l * (P[0] - x) - P[1], p)];
}
const pendiente = (P: [number, number], Q: [number, number], a: number, p: number) =>
  P[0] === Q[0] ? resto((3 * P[0] ** 2 + a) * inverso(resto(2 * P[1], p), p), p) : resto((Q[1] - P[1]) * inverso(resto(Q[0] - P[0], p), p), p);
const escribe = (P: Punto) => (P ? `(${P[0]}, ${P[1]})` : "infinito");

const curva: Cuenta = {
  id: "curva",
  tema: "algoritmos",
  titulo: "Suma puntos en una curva",
  remate: "en una curva",
  resumen: "Duplica un punto, súmale otro y busca una clave privada por tanteo.",
  moraleja: "Multiplicar un punto consiste en sumarlo varias veces. El cálculo directo es rápido incluso con números muy grandes; el inverso obliga a probar.",
  inventa(azar) {
    for (;;) {
      const p = uno([17, 19, 23], azar);
      const a = entre(1, 6, azar);
      const b = entre(1, 9, azar);
      if (resto(4 * a ** 3 + 27 * b ** 2, p) === 0) continue;
      const x = azar(p);
      const y = Array.from({ length: p }, (_, i) => i).find((i) => i && resto(i * i - x ** 3 - a * x - b, p) === 0);
      if (!y) continue;
      const G: [number, number] = [x, y];
      const multiplos: Punto[] = [null, G];
      while (multiplos.length < 9) multiplos.push(suma(multiplos.at(-1)!, G, a, p));
      if (multiplos.slice(1).some((P) => !P)) continue;
      const dos = multiplos[2]!;
      const tres = multiplos[3]!;
      const d = entre(4, 7, azar);
      const l = pendiente(G, G, a, p);
      if (!l) continue;
      const l2 = pendiente(dos, G, a, p);
      return {
        planteamiento: `La curva es y² = x³ + ${a > 1 ? a : ""}x + ${b} módulo ${p} y el punto de partida es G = ${escribe(G)}.`,
        apartados: [
          {
            pregunta: "Pendiente para duplicar G",
            respuesta: `${l}`,
            como: `λ = (3x² + a) / (2y) = ${3 * x * x + a} / ${2 * y}. Dividir es multiplicar por el inverso, y el de ${resto(2 * y, p)} módulo ${p} es ${inverso(resto(2 * y, p), p)}. El resto es ${l}.`,
          },
          { pregunta: "Calcula 2·G, con la forma (x, y)", respuesta: escribe(dos), como: `x = λ² − 2 · ${x} = ${l * l - 2 * x}, que deja resto ${dos[0]}. Después, y = λ · (${x} − ${dos[0]}) − ${y} = ${l * (x - dos[0]) - y}, que deja resto ${dos[1]}.` },
          {
            pregunta: "Calcula 3·G",
            respuesta: escribe(tres),
            como: `Es 2·G + G. Ahora λ = (y₂ − y₁) / (x₂ − x₁), que da ${l2}. Entonces x = λ² − ${dos[0]} − ${x} deja resto ${tres[0]}, e y = λ · (${dos[0]} − ${tres[0]}) − ${dos[1]} deja resto ${tres[1]}.`,
          },
          {
            pregunta: `Una clave pública es ${escribe(multiplos[d])}. ¿Cuál es la clave privada?`,
            respuesta: `${d}`,
            como: `Hay que sumar G hasta obtener ese punto: ${multiplos.slice(1, d + 1).map((P, i) => `${i ? i + 1 : ""}G = ${escribe(P)}`).join(", ")}.`,
          },
        ],
      };
    }
  },
};

const numeroRepetido: Cuenta = {
  id: "numero-repetido",
  tema: "algoritmos",
  titulo: "Obtén la clave a partir de dos firmas",
  remate: "de dos firmas",
  resumen: "Dos firmas ECDSA utilizan el mismo número aleatorio. Calcula la clave privada a partir de ellas.",
  moraleja: "La curva no se ha roto: ha fallado la generación del número aleatorio. Por eso muchos programas calculan k a partir de la clave y del mensaje, y Ed25519 lo hace siempre.",
  inventa(azar) {
    const n = uno([53, 59, 61, 67, 71, 73, 79], azar);
    for (;;) {
      const [d, k, r, h1, h2] = Array.from({ length: 5 }, () => entre(2, n - 2, azar));
      const s1 = resto(inverso(k, n) * (h1 + r * d), n);
      const s2 = resto(inverso(k, n) * (h2 + r * d), n);
      if (h1 === h2 || !s1 || !s2 || s1 === s2) continue;
      const arriba = resto(h1 - h2, n);
      const abajo = resto(s1 - s2, n);
      return {
        planteamiento: `Las operaciones se realizan módulo n = ${n}. La primera firma es (r, s) = (${r}, ${s1}), para un mensaje con huella ${h1}. La segunda es (${r}, ${s2}), para otro con huella ${h2}. Cada s se ha calculado como (huella + r · d) / k.`,
        apartados: [
          { pregunta: "¿Qué valor indica que se ha repetido k?", respuesta: `${r}`, como: `r depende únicamente de k. Como r = ${r} aparece en las dos firmas, k es el mismo.` },
          {
            pregunta: "Calcula k",
            respuesta: `${k}`,
            como: `Al restar las dos firmas se elimina la clave: k = (h₁ − h₂) / (s₁ − s₂) = ${arriba} / ${abajo}. El inverso de ${abajo} es ${inverso(abajo, n)}, y ${arriba} · ${inverso(abajo, n)} deja resto ${k}.`,
          },
          {
            pregunta: "Calcula la clave privada d",
            respuesta: `${d}`,
            como: `Se despeja de la primera firma: d = (s₁ · k − h₁) / r = ${resto(s1 * k - h1, n)} / ${r}. El inverso de ${r} es ${inverso(r, n)}, y el resto es ${d}.`,
          },
        ],
      };
    }
  },
};

const primoCompartido: Cuenta = {
  id: "primo-compartido",
  tema: "algoritmos",
  titulo: "Dos claves con un primo común",
  remate: "un primo común",
  resumen: "Dos dispositivos con poca aleatoriedad eligieron un primo en común. Encuéntralo sin factorizar.",
  moraleja: "Factorizar un módulo grande es inviable, pero calcular el divisor común de dos es inmediato. Así se han roto miles de claves RSA de dispositivos que las generaban sin aleatoriedad suficiente.",
  inventa(azar) {
    const lista = primos(29, 97).filter((x) => ![49, 77, 91].includes(x));
    const p = uno(lista, azar);
    const q1 = uno(lista.filter((x) => x !== p), azar);
    const q2 = uno(lista.filter((x) => x !== p && x !== q1), azar);
    const [n1, n2] = [p * q1, p * q2];
    const pasos: string[] = [];
    for (let a = Math.max(n1, n2), b = Math.min(n1, n2); b; [a, b] = [b, a % b]) pasos.push(`${a} entre ${b} deja ${a % b}`);
    return {
      planteamiento: `Los módulos públicos de dos dispositivos son n₁ = ${n1} y n₂ = ${n2}.`,
      apartados: [
        { pregunta: "¿Qué primo comparten?", respuesta: `${p}`, como: `Es su máximo común divisor. Con el algoritmo de Euclides se divide el mayor entre el menor y se sigue con el resto: ${pasos.join("; ")}. El último resto que no es cero es ${p}.` },
        { pregunta: "¿Cuál es el otro primo del primer dispositivo?", respuesta: `${q1}`, como: `${n1} / ${p} = ${q1}.` },
        { pregunta: "¿Cuál es el otro primo del segundo dispositivo?", respuesta: `${q2}`, como: `${n2} / ${p} = ${q2}. Con los dos primos de cada módulo se pueden calcular las claves privadas.` },
      ],
    };
  },
};

export const cuentas = [rsa, primoCompartido, diffieHellman, elgamal, curva, numeroRepetido];

const cifras = (texto: string) => texto.match(/\d+/g)?.join(" ") ?? "";
/** Compara solo los números, así que da igual cómo se escriban los paréntesis o los espacios. */
export const acierta = ({ respuesta, acepta }: Apartado, escrito: string) =>
  cifras(escrito) !== "" && (cifras(escrito) === cifras(respuesta) || Boolean(acepta?.(cifras(escrito))));
