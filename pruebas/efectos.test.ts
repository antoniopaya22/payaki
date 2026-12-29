import assert from "node:assert/strict";
import { test } from "node:test";
import { calculos, type Calculo } from "../src/practica/efectos.ts";

const con = (calculo: Calculo, ...puestas: string[]) => calculos[calculo](new Set(puestas));
const tipos = (calculo: Calculo, ...puestas: string[]) => Object.fromEntries(Object.entries(con(calculo, ...puestas).efectos).map(([id, [tipo]]) => [id, tipo]));
const combina = (lista: string[]) => Array.from({ length: 2 ** lista.length }, (_, n) => lista.filter((_, i) => n & (1 << i)));

test("una conexión necesita los cuatro mecanismos", () => {
  const todos = ["acuerdo", "certificado", "cifrado", "codigo"];
  for (const puestos of combina(todos)) assert.equal(Object.values(tipos("conexion", ...puestos)).every((t) => t === "valido"), puestos.length === 4, puestos.join());
  assert.equal(tipos("conexion", "certificado", "cifrado", "codigo").graba, "invalido");
  assert.equal(tipos("conexion", "acuerdo", "cifrado", "codigo").suplanta, "invalido");
});

test("una firma es válida, no válida o indeterminada", () => {
  const da = (...puestas: string[]) => con("firma", ...puestas).titulo;
  assert.equal(da("intacto", "conocido", "vigente", "sin-sello"), "Válida");
  assert.equal(da("intacto", "conocido", "revocado", "con-sello"), "Válida");
  assert.equal(da("intacto", "conocido", "revocado", "sin-sello"), "Indeterminada");
  assert.equal(da("intacto", "ajeno", "vigente", "con-sello"), "Indeterminada");
  for (const hoy of ["vigente", "caducado", "revocado"]) assert.equal(da("alterado", "conocido", hoy, "con-sello"), "No válida");
});

test("los permisos quedan bien solo cuando nadie lee la clave y alguien revisa", () => {
  const todos = ["app-firma", "app-lee", "admin-firma", "admin-borra", "auditor-ve", "auditor-lee"];
  for (const puestos of combina(todos)) {
    const hay = (p: string) => puestos.includes(p);
    const bien = hay("app-firma") && !hay("app-lee") && !(hay("admin-firma") && hay("admin-borra")) && hay("auditor-ve") && !hay("auditor-lee");
    assert.equal(con("permisos", ...puestos).titulo === "Permisos bien repartidos", bien, puestos.join());
  }
});

test("cada finalidad tiene su conjunto de datos", () => {
  assert.equal(con("datos", "firmar", "nombre", "dni").titulo, "Datos adecuados");
  assert.equal(con("datos", "firmar", "nombre").titulo, "Faltan datos");
  assert.equal(con("datos", "red", "correo").titulo, "Datos adecuados");
  assert.equal(con("datos", "red", "correo", "dni").titulo, "Sobran datos");
  assert.equal(con("datos", "web").titulo, "Datos adecuados");
  assert.match(con("datos", "web", "nombre", "dni", "domicilio").efectos.minimo[1], /sobran el nombre, el DNI y el domicilio/);
});

test("el emisor depende de quién tenga que confiar", () => {
  const da = (...puestas: string[]) => con("emisor", ...puestas).titulo;
  assert.equal(da("todos", "dominio"), "CA pública");
  assert.equal(da("propios", "interno"), "CA propia");
  assert.equal(da("tercero", "persona"), "Prestador cualificado");
  assert.equal(da("propios", "dominio"), "CA pública o CA propia");
  assert.equal(da("todos", "interno"), "Ninguna encaja");
});

test("la plantilla es peligrosa solo si coinciden las cuatro condiciones", () => {
  const todas = ["libre", "todos", "acceso", "aprueba"];
  for (const puestas of combina(todas)) {
    const peligrosa = puestas.length === 3 && !puestas.includes("aprueba");
    assert.equal(tipos("plantilla", ...puestas).impostor === "invalido", peligrosa, puestas.join());
  }
  assert.equal(tipos("plantilla", "todos", "acceso").automatica, "valido");
});

test("un programa que solo comprueba el nombre acepta un certificado autofirmado", () => {
  assert.deepEqual(tipos("programa", "nombre", "version"), { autofirmado: "invalido", ajeno: "valido", antigua: "valido", revocado: "invalido" });
  assert.equal(con("programa", "cadena", "nombre", "version", "revocacion").titulo, "Los cuatro ataques fallan");
});

test("cruzar solicitudes y firmas, y vigilar la configuración, detecta los tres incidentes", () => {
  assert.equal(con("alertas", "solicitud", "config").titulo, "3 de 3 incidentes detectados");
  assert.equal(con("alertas", "horario", "volumen").titulo, "1 de 3 incidentes detectados");
  assert.equal(con("alertas").titulo, "0 de 3 incidentes detectados");
});

test("se negocia la versión más alta que tengan en común", () => {
  assert.match(con("versiones", "ssl3", "tls10", "tls12", "tls13").efectos.navegador[1], /TLS 1\.3/);
  assert.match(con("versiones", "tls10", "tls12").efectos.maquina[1], /TLS 1\.2/);
  assert.equal(con("versiones", "tls12", "tls13").titulo, "Configuración adecuada");
  assert.equal(tipos("versiones", "tls12", "tls13").antiguo, "invalido");
  assert.equal(tipos("versiones").navegador, "invalido");
});

test("ninguna señal detiene por sí sola los tres ataques", () => {
  for (const una of ["equipo", "lugar", "operacion", "siempre"]) assert.notEqual(con("riesgo", una).titulo, "Los tres ataques fallan");
  assert.equal(con("riesgo", "equipo", "operacion", "siempre").titulo, "Los tres ataques fallan");
  assert.equal(tipos("riesgo", "lugar").cookie, "invalido");
});

test("todas las combinaciones tienen un texto acabado", () => {
  for (const calculo of Object.keys(calculos) as Calculo[]) {
    const { titulo, texto, efectos } = con(calculo);
    for (const frase of [texto, ...Object.values(efectos).map(([, porque]) => porque)]) assert.match(frase, /^[A-ZÁÉÍÓÚÑ0-9«].*\.$/s, `${calculo}: ${frase}`);
    assert.ok(titulo && !titulo.endsWith("."), calculo);
  }
});

test("solo se dan por buenas las soluciones correctas", () => {
  const buenas: [Calculo, ...string[]][] = [
    ["conexion", "acuerdo", "certificado", "cifrado", "codigo"],
    ["firma", "intacto", "conocido", "vigente", "sin-sello"],
    ["permisos", "app-firma", "auditor-ve"],
    ["datos", "red", "correo"],
    ["emisor", "todos", "dominio"],
    ["plantilla", "todos", "acceso"],
    ["programa", "cadena", "nombre", "version", "revocacion"],
    ["alertas", "solicitud", "config"],
    ["riesgo", "equipo", "operacion", "siempre"],
    ["versiones", "tls12", "tls13"],
  ];
  assert.equal(buenas.length, Object.keys(calculos).length);
  for (const [calculo, ...puestas] of buenas) assert.ok(con(calculo, ...puestas).bien, calculo);
  const malas: [Calculo, ...string[]][] = [["conexion"], ["firma", "alterado", "conocido", "vigente", "con-sello"], ["permisos"], ["datos", "firmar"], ["emisor", "todos", "interno"], ["plantilla", "libre", "todos"], ["programa"], ["alertas", "horario"], ["riesgo"], ["versiones", "ssl3", "tls13"], ["versiones"]];
  for (const [calculo, ...puestas] of malas) assert.ok(!con(calculo, ...puestas).bien, calculo);
});
