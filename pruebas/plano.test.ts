import assert from "node:assert/strict";
import { after, test } from "node:test";
import { Consola } from "../src/practica/consola.ts";
import { esPregunta, prepara } from "../src/practica/laboratorio.ts";
import { laboratorios } from "../src/practica/laboratorios/todos.ts";
import { motor } from "../src/practica/motor.ts";
import { Plano, type Nodo } from "../src/practica/plano.ts";
import { binario } from "./openssl.ts";

after(() => void (process.exitCode = undefined));

/** El árbol en una línea: `Raíz(propia){Intermedia(bien){…}}`. La llave indica que está su clave privada. */
const enLinea = (nodos: Nodo[]): string =>
  nodos.map((n) => `${n.nombre}${n.conClave ? "*" : ""}(${n.tipo === "certificado" ? n.firma : n.tipo})${n.listas.map((l) => `[${l.revocados}]`).join("")}${n.hijos.length ? `{${enLinea(n.hijos)}}` : ""}`).join(" ");

const nueva = async () => new Consola(await binario, { pregunta: async () => null, edita: async () => null });
const alAcabar = async (id: string) => {
  const consola = await nueva();
  const laboratorio = laboratorios.find((l) => l.id === id)!;
  await prepara(consola, laboratorios, laboratorio);
  for (const paso of laboratorio.pasos) if (!esPregunta(paso)) await consola.ejecuta(paso.orden);
  return consola;
};
const dibuja = async (consola: Consola) => new Plano(motor(await binario)).traza(await consola.archivos());

test("la PKI de los primeros laboratorios se dibuja entera", async () => {
  assert.equal(enLinea(await dibuja(await alAcabar("certificado-de-web"))), "Mi CA raiz*(propia){Mi CA intermedia*(bien){tienda.example*(bien)}}");
});

test("un certificado revocado se cuenta en la lista de quien lo firmó", async () => {
  const [raiz] = await dibuja(await alAcabar("revoca-un-certificado"));
  assert.deepEqual(raiz.hijos[0].listas, [{ archivo: "lista.crl", revocados: 1 }]);
});

test("se distinguen las firmas que no encajan, los emisores sin permiso y las claves sueltas", async () => {
  const consola = await nueva();
  const crea = (nombre: string, cn: string, resto: string) => `openssl req -x509 -newkey ec -pkeyopt ec_paramgen_curve:P-256 -noenc -keyout ${nombre}.key -subj "/CN=${cn}" -days 30 -out ${nombre}.pem ${resto}`;
  const { codigo, texto } = await consola.ejecuta(
    [
      crea("raiz", "Raíz", ""),
      crea("web", "web.example", "-CA raiz.pem -CAkey raiz.key -addext basicConstraints=critical,CA:FALSE"),
      crea("colada", "colada.example", "-CA web.pem -CAkey web.key -addext basicConstraints=critical,CA:FALSE"),
      // Otra raíz con el mismo nombre firma uno, y se borra: la que queda no es la suya.
      "mkdir aparte; cd aparte",
      crea("raiz", "Raíz", ""),
      crea("falsa", "falsa.example", "-CA raiz.pem -CAkey raiz.key -addext basicConstraints=critical,CA:FALSE"),
      "cp falsa.pem ..; cd ..; rm -r aparte",
      "openssl genpkey -algorithm ED25519 -out suelta.key",
      "openssl genpkey -algorithm ED25519 -aes256 -pass pass:hola -out cerrada.key",
      'openssl req -new -newkey ec -pkeyopt ec_paramgen_curve:P-256 -noenc -keyout nueva.key -subj "/CN=nueva.example" -out nueva.csr',
      "cat web.pem raiz.pem > cadena.pem",
    ].join("\n"),
  );
  assert.equal(codigo, 0, texto);
  const plano = await dibuja(consola);
  assert.equal(enLinea(plano), "Raíz*(propia){web.example*(bien){colada.example*(sin-permiso)}} falsa.example(mal) nueva.example*(solicitud) suelta.key*(clave) cerrada.key*(clave)");
  assert.deepEqual(plano[0].archivos, ["raiz.pem", "cadena.pem", "raiz.key"]);
  assert.deepEqual(plano.filter((n) => n.cerrada).map((n) => n.nombre), ["cerrada.key"]);
});

test("si una CA tiene dos certificados, cuenta el que le da permiso", async () => {
  const consola = await alAcabar("revisa-una-solicitud");
  const quesos = (await dibuja(consola))[0].hijos;
  assert.deepEqual(quesos.map((n) => [n.archivos[0], n.hijos.length]), [["descuido.pem", 2], ["quesos.pem", 0]]);
  await consola.borra("descuido.pem");
  const [solo] = (await dibuja(consola))[0].hijos;
  assert.deepEqual(solo.hijos.map((n) => n.firma), ["sin-permiso", "sin-permiso"]);
});

test("en los laboratorios que lo muestran, el plano sale en todos los pasos", async () => {
  await Promise.all(
    laboratorios
      .filter((l) => l.plano)
      .map(async (l) => {
        const plano = await dibuja(await alAcabar(l.id));
        assert.ok(plano.some((n) => n.hijos.length || l.id === "crea-tu-ca"), `${l.id}: ${enLinea(plano)}`);
      }),
  );
});

test("lo ya leído no se vuelve a leer", async () => {
  const consola = await alAcabar("ca-intermedia");
  const openssl = motor(await binario);
  let veces = 0;
  const plano = new Plano((...a) => (veces++, openssl(...a)));
  await plano.traza(await consola.archivos());
  const antes = veces;
  const t = performance.now();
  await plano.traza(await consola.archivos());
  assert.equal(veces, antes);
  assert.ok(performance.now() - t < 20);
});
