import assert from "node:assert/strict";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { loadPyodide } from "pyodide";
import { carpeta, prepara } from "../python/integracion.mjs";
import { arranca } from "../src/practica/python.ts";
import { cambia, conPython } from "../src/practica/retos/python.ts";

await prepara();
let dicho = "";
const python = (archivos?: Record<string, string>) => arranca(loadPyodide, fileURLToPath(carpeta), (texto) => void (dicho += texto), archivos);
const ejecuta = await python(Object.assign({}, ...conPython.map(({ archivos }) => archivos)));
const corre = (codigo: string, prueba?: string) => {
  dicho = "";
  return ejecuta({ codigo, prueba });
};

/** Arreglos que se quedan cortos, y qué se les contesta */
const torpezas: Record<string, [[string, string][], RegExp][]> = {
  "el-parte-medico": [
    [[["from cryptography", "import os\nfrom cryptography"], ['b"parte-medico"', "os.urandom(12)"]], /mismo nonce/],
    [[["return NONCE + AESGCM(CLAVE).encrypt(NONCE,", "import os; n = os.urandom(12); return NONCE + AESGCM(CLAVE).encrypt(n,"]], /viajar con él/],
    [[["def cifra(texto):", "def codifica(texto):"], ['lunes = cifra("', 'cifra2 = codifica\nlunes = codifica("'], ['martes = cifra("', 'martes = codifica("']], /No encuentro `cifra`/],
  ],
  "pide-bien-el-nombre": [
    [[["    return solicitud.sign(", "    solicitud.add_extension(x509.SubjectAlternativeName([x509.DNSName(w) for w in WEBS]), critical=False)\n    return solicitud.sign("]], /sigue sin SAN/],
    [[["    return solicitud.sign(", "    solicitud = solicitud.add_extension(x509.SubjectAlternativeName([x509.DNSName(w) for w in WEBS[1:]]), critical=False)\n    return solicitud.sign("]], /falta `club\.example`/],
  ],
  "camiseta-gratis": [
    [[["sha256(aviso).hexdigest()\n\n\ndef", "sha256(SECRETO + aviso).hexdigest()\n\n\ndef"]], /no es suficiente/],
    [[["    return sella(aviso) == sello", "    return False"]], /rechaza los avisos auténticos/],
  ],
  "lo-firma-florentino": [
    [[["    try:", '    if sobre["clave"] == DE_FLORENTINO:\n        return True\n    try:']], /se sigue aceptando/],
    [[['    clave = Ed25519PublicKey.from_public_bytes(sobre["clave"])\n    try:', '    return sobre["clave"] == DE_FLORENTINO\n    try:']], /después de firmarlo/],
  ],
  "el-escudo-se-ve": [
    [[["modes.ECB()).encryptor", 'modes.CBC(b"0" * 16)).encryptor'], ["modes.ECB()).decryptor", 'modes.CBC(b"0" * 16)).decryptor']], /cifrar dos veces lo mismo/],
    [[["modes.ECB()).encryptor", "modes.CTR(os.urandom(16))).encryptor"]], /no devuelve lo que se cifró/],
  ],
  "entradas-para-la-final": [
    [[["    random.seed(int(time.time()))\n", ""]], /semilla/],
    [[["import random\n", "import random, secrets\n"], ['    random.seed(int(time.time()))\n    return "".join(random.choice(LETRAS) for _ in range(12))', '    return "".join(secrets.choice(LETRAS) for _ in range(6))']], /doce letras/],
  ],
  "la-misma-contrasena": [
    [[["def guarda(contrasena):\n    return hashlib.sha256(contrasena.encode()).hexdigest()", 'def guarda(contrasena, sal=None):\n    import os\n    sal = sal or os.urandom(8).hex()\n    return sal + ":" + hashlib.sha256((sal + contrasena).encode()).hexdigest()'], ["    return guarda(contrasena) == guardado", '    return guarda(contrasena, guardado.split(":")[0]) == guardado']], /demasiado rápido/],
    [[["    return hashlib.sha256(contrasena.encode()).hexdigest()", '    for _ in range(9):\n        contrasena = hashlib.sha256(contrasena.encode()).hexdigest()\n    return contrasena']], /una sal distinta/],
  ],
  "el-nombre-esta-bien": [
    [[["    if not certificado.not_valid_before_utc <= HOY <= certificado.not_valid_after_utc:\n        return False\n", ""], ["    return certificado.issuer == RAIZ.subject", "    try:\n        certificado.verify_directly_issued_by(RAIZ)\n    except Exception:\n        return False\n    return True"]], /caducó en diciembre/],
    [[["    return certificado.issuer == RAIZ.subject", "    return certificado.issuer == RAIZ.subject and certificado != 0"]], /lo puede escribir cualquiera/],
  ],
};

for (const { id, python: { codigo, prueba }, cambios, solucion } of conPython) {
  test(`${id}: funciona, pero no está bien hasta que se arregla`, () => {
    const antes = corre(codigo, prueba);
    assert.ok(antes.acaba && dicho.trim(), dicho);
    assert.equal(typeof antes.veredicto, "string");
    assert.doesNotMatch(String(antes.veredicto), /otros datos se produce/);

    for (const [viejo] of cambios) assert.ok(codigo.includes(viejo), viejo);
    const despues = corre(cambia(codigo, cambios), prueba);
    assert.ok(despues.acaba, dicho);
    assert.equal(despues.veredicto, true);
    assert.ok(solucion.length < 700);
  });

  test(`${id}: los arreglos a medias se explican`, () => {
    assert.ok(torpezas[id]?.length >= 2, "faltan torpezas");
    for (const [cambios, dice] of torpezas[id]) {
      for (const [viejo] of cambios) assert.ok(codigo.includes(viejo), viejo);
      const { veredicto } = corre(cambia(codigo, cambios), prueba);
      assert.match(String(veredicto), dice, dicho);
    }
  });
}

test("los errores señalan la línea de quien estudia, sin lo de alrededor", () => {
  assert.equal(corre("x = 1\nprint('hola')\nx / 0\n").acaba, false);
  assert.match(dicho, /^hola\nTraceback[^\n]+\n {2}File "programa\.py", line 3, in <module>\n {4}x \/ 0/);
  corre("def f(:\n  pass");
  assert.match(dicho, /line 1\n {4}def f\(:/);
  assert.doesNotMatch(dicho, /_pyodide|exec/);
});

test("explica lo que en un navegador no se puede", () => {
  for (const [codigo, dice] of [
    ["input('¿Quién eres? ')", /input\(\)/],
    ["import requests", /biblioteca estándar/],
    ["import hashlib\nhashlib.pbkdf2_hmac('sha256', b'a', b'b', 1)", /primitives\.kdf/],
    ["import socket\nsocket.create_connection(('example.com', 443), 1)", /conexiones a la red/],
    ["import urllib.request\nurllib.request.urlopen('http://example.com')", /conexiones a la red/],
    ["from cryptography.hazmat.primitives.asymmetric import mldsa\nmldsa.MLDSA65PrivateKey.generate()", /poscuánticos/],
  ] as const) {
    corre(codigo);
    assert.match(dicho, dice, codigo);
  }
});

test("cada vez empieza de cero, y los archivos se quedan", () => {
  const { archivos } = corre("quien = 'yo'\nopen('nota.txt', 'w').write('hola')");
  assert.equal(new TextDecoder().decode(archivos.get("nota.txt")), "hola");
  corre("print(open('nota.txt').read(), 'quien' in globals())");
  assert.equal(dicho, "hola False\n");
});

test("un programa que no para de escribir se corta", () => {
  corre("for i in range(60000): print('hala madrid')");
  assert.ok(dicho.length < 101_000);
  assert.match(dicho, /salida recortada/);
  corre("print('otra vez')");
  assert.equal(dicho, "otra vez\n");
});
