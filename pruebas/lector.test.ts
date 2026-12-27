import assert from "node:assert/strict";
import { test } from "node:test";
import { avisos, campos, cuentaCadena, ejemplo, lee, nombreDe, queEs, trocea, vale, type Lectura } from "../src/practica/lector.ts";
import { motor } from "../src/practica/motor.ts";
import type { Archivos } from "../src/practica/openssl.ts";
import { binario } from "./openssl.ts";

const ejecuta = motor(await binario);
const EC = ["-newkey", "ec", "-pkeyopt", "ec_paramgen_curve:P-256"];
const texto = (a: Archivos, n: string) => new TextDecoder().decode(a.get(n) as Uint8Array);
const nuevo = async (sujeto: string, extensiones: string[], ...mas: string[]) => {
  const archivos: Archivos = new Map([["c", "[req]\ndistinguished_name=dn\n[dn]\n"]]);
  const clave = mas.includes("-newkey") ? [] : EC;
  const { estado, texto: dice } = await ejecuta(["req", "-config", "c", "-utf8", ...clave, "-noenc", "-keyout", "k", "-out", "p", "-subj", sujeto, ...mas, ...extensiones.flatMap((e) => ["-addext", e])], archivos);
  assert.equal(estado, 0, dice);
  return { pem: texto(archivos, "p"), archivos };
};
const titulos = ({ leidos }: Lectura, i = 0, hoy = new Date()) => avisos(leidos[i], hoy).map(({ tipo, titulo }) => `${tipo}: ${titulo}`);
const LISTA = "crlDistributionPoints=URI:http://ca.example/l.crl";

test("el ejemplo se lee entero y su cadena encaja", async () => {
  const lectura = await lee(ejecuta, await ejemplo(ejecuta));
  const [web, media] = lectura.leidos;
  assert.deepEqual([nombreDe(web), queEs(web), nombreDe(media), queEs(media)], ["tienda.example", "Certificado de web", "Intermedia de Ejemplo", "CA intermedia"]);
  assert.deepEqual(web.nombres, ["tienda.example", "*.tienda.example"]);
  assert.deepEqual([web.clave.tipo, web.clave.bits, web.clave.curva, web.esCA, media.limite], ["EC", 256, "P-256", false, 0]);
  assert.deepEqual([web.ocsp, web.listas, web.deQuienFirma], [["http://ocsp.ca.example"], ["http://ca.example/intermedia.crl"], ["http://ca.example/intermedia.cer"]]);
  assert.deepEqual(lectura.cadena.map(({ firma, encaja }) => [firma, encaja]), [[1, true], [undefined, undefined]]);
  assert.match(cuentaCadena(lectura)[1].texto, /«Raíz de Ejemplo», que no está en la lista/);
  assert.ok(!titulos(lectura).some((t) => t.startsWith("invalido")));
  assert.doesNotMatch(JSON.stringify([campos(web), campos(media)]), /undefined|NaN|Invalid/);
});

test("los nombres se miran como en un navegador", async () => {
  const { leidos } = await lee(ejecuta, await ejemplo(ejecuta));
  assert.equal(await vale(ejecuta, leidos[0], "www.tienda.example"), true);
  assert.equal(await vale(ejecuta, leidos[0], "a.b.tienda.example"), false);
  const sinSan = await lee(ejecuta, (await nuevo("/CN=tienda.example", ["extendedKeyUsage=serverAuth", "basicConstraints=CA:FALSE"], "-x509")).pem);
  assert.equal(await vale(ejecuta, sinSan.leidos[0], "tienda.example"), false);
  assert.ok(titulos(sinSan).includes("invalido: No incluye nombres en el SAN"));
  assert.ok(titulos(sinSan).includes("invalido: Se firma a sí mismo"));
  const conIp = await lee(ejecuta, (await nuevo("/CN=x", ["subjectAltName=IP:10.0.0.1,email:ana@tienda.example"], "-x509")).pem);
  assert.deepEqual(conIp.leidos[0].nombres, ["IP 10.0.0.1", "ana@tienda.example"]);
  assert.equal(await vale(ejecuta, conIp.leidos[0], "10.0.0.1"), true);
});

test("avisa de lo que está fuera de plazo, es débil o dura demasiado", async () => {
  const web = ["subjectAltName=DNS:w.example", "extendedKeyUsage=serverAuth", "basicConstraints=CA:FALSE", "certificatePolicies=2.23.140.1.2.1"];
  const { pem } = await nuevo("/CN=w.example", web, "-x509", "-sha1", "-newkey", "rsa:1024", "-not_before", "20260401000000Z", "-not_after", "20270401000000Z");
  const lectura = await lee(ejecuta, pem);
  const en = (dia: string) => titulos(lectura, 0, new Date(dia));
  for (const esperado of ["Supera la duración máxima", "Está firmado con SHA-1", "La clave es de 1024 bits"]) assert.ok(en("2026-05-01").includes(`invalido: ${esperado}`), esperado);
  assert.ok(en("2026-05-01").includes("valido: Está en plazo"));
  assert.ok(en("2027-02-01").includes("duda: Conviene renovarlo"));
  assert.ok(en("2027-05-01").includes("invalido: Está caducado"));
  assert.ok(en("2026-03-01").includes("invalido: Todavía no es válido"));
  assert.ok(en("2026-05-01").includes("duda: No indica dónde consultar su revocación") === false, "se firma a sí mismo: no hay a quién preguntar");
});

test("en una raíz, SHA-1 no es un problema", async () => {
  const lectura = await lee(ejecuta, (await nuevo("/O=Vieja/OU=Raíz sin CN", ["basicConstraints=critical,CA:TRUE"], "-x509", "-sha1")).pem);
  assert.deepEqual([nombreDe(lectura.leidos[0]), queEs(lectura.leidos[0])], ["Raíz sin CN", "CA raíz"]);
  assert.ok(titulos(lectura).includes("valido: Está firmado con SHA-1"));
  assert.deepEqual(lectura.cadena, [{ propio: true, firma: 0, encaja: true, porque: undefined }]);
});

test("reconoce un certificado cambiado después de firmarlo y a quien firma sin ser CA", async () => {
  const { archivos, pem } = await nuevo("/CN=No soy CA", ["basicConstraints=critical,CA:FALSE"], "-x509");
  await ejecuta(["req", "-x509", "-config", "c", ...EC, "-noenc", "-keyout", "h.key", "-out", "h", "-subj", "/CN=hijo", "-CA", "p", "-CAkey", "k"], archivos);
  const lectura = await lee(ejecuta, texto(archivos, "h") + pem);
  assert.equal(lectura.cadena[0].encaja, false);
  assert.match(cuentaCadena(lectura)[0].texto, /no es una CA/);

  const bueno = await ejemplo(ejecuta);
  const [web, media] = trocea(bueno);
  const datos = atob(web.pem.replace(/-----[^-]+-----|\s/g, "")).replaceAll("tienda.example", "tlenda.example");
  const cambiado = `-----BEGIN CERTIFICATE-----\n${btoa(datos)}\n-----END CERTIFICATE-----\n`;
  const falso = await lee(ejecuta, cambiado + media.pem);
  assert.equal(nombreDe(falso.leidos[0]), "tlenda.example");
  assert.match(cuentaCadena(falso)[0].texto, /La firma no se corresponde/);
});

test("de una solicitud dice lo que pide", async () => {
  const lectura = await lee(ejecuta, (await nuevo("/CN=lista.example", ["basicConstraints=CA:TRUE"])).pem);
  assert.equal(queEs(lectura.leidos[0]), "Solicitud de certificado");
  assert.deepEqual(titulos(lectura), ["invalido: Solicita ser una CA", "duda: No solicita ningún nombre en el SAN", "valido: La firma es correcta"]);
  assert.deepEqual(cuentaCadena(lectura), []);
  assert.doesNotMatch(JSON.stringify(campos(lectura.leidos[0])), /undefined|NaN|Invalid/);
});

test("también valen los poscuánticos y los Ed25519", async () => {
  for (const [algoritmo, tipo] of [["ML-DSA-65", "ML-DSA-65"], ["ED25519", "Ed25519"]]) {
    const { leidos } = await lee(ejecuta, (await nuevo("/CN=x", [LISTA], "-x509", "-newkey", algoritmo)).pem);
    assert.equal(leidos[0].clave.tipo, tipo);
    assert.deepEqual(campos(leidos[0]).find((c) => c.enOpenssl === "Signature Algorithm")!.valor, [tipo]);
  }
});

test("acepta archivos binarios, paquetes y Base64 suelto", async () => {
  const { archivos, pem } = await nuevo("/CN=x", [], "-x509");
  await ejecuta(["x509", "-in", "p", "-outform", "DER", "-out", "der"], archivos);
  await ejecuta(["crl2pkcs7", "-nocrl", "-certfile", "p", "-outform", "DER", "-out", "p7b"], archivos);
  await ejecuta(["crl2pkcs7", "-nocrl", "-certfile", "p", "-out", "p7pem"], archivos);
  await ejecuta(["pkcs12", "-export", "-in", "p", "-inkey", "k", "-passout", "pass:secreta", "-out", "p12"], archivos);
  const bytes = (n: string) => archivos.get(n) as Uint8Array;
  for (const entrada of [bytes("der"), bytes("p7b"), bytes("p7pem"), new TextEncoder().encode(pem), `Bla bla\n${pem}\nbla`, pem.replace(/-----[^-]+-----/g, "")]) assert.equal((await lee(ejecuta, entrada)).leidos.length, 1);
  assert.equal((await lee(ejecuta, bytes("p12"))).privada, true);
});

test("una clave privada no se lee, aunque venga con su certificado", async () => {
  const { archivos, pem } = await nuevo("/CN=x", [], "-x509");
  assert.deepEqual(await lee(ejecuta, pem + texto(archivos, "k")), { leidos: [], cadena: [], privada: true });
});

test("si no hay nada que leer, dice por qué", async () => {
  const { archivos, pem } = await nuevo("/CN=x", [], "-x509");
  await ejecuta(["x509", "-in", "p", "-noout", "-pubkey", "-out", "pub"], archivos);
  const pega = async (entrada: string | Uint8Array) => (await lee(ejecuta, entrada)).pega;
  assert.match((await pega("hola"))!, /No se ha encontrado ningún certificado/);
  assert.match((await pega(new Uint8Array([0x30, 1, 2])))!, /No se ha encontrado ningún certificado/);
  assert.match((await pega(pem.slice(0, 200)))!, /está incompleto/);
  assert.match((await pega(pem.replace(/\n[^\n]+\n[^\n]+\n-----END/, "\n-----END")))!, /no puede leerlo/);
  assert.match((await pega(texto(archivos, "pub")))!, /solo una clave pública/);
  assert.match((await pega(pem.repeat(12)))!, /Hay 12 certificados\. Se muestran los 10 primeros/);
});
