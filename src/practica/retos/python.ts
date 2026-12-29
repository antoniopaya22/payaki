import type { Reto } from "../reto.ts";

/** Lo que cambia entre el programa que se da y uno bien hecho */
type Cambios = [antes: string, despues: string][];
type DePython = Omit<Reto, "solucion" | "comprueba" | "respuesta"> & { python: { codigo: string; prueba: string }; cambios: Cambios };

export const cambia = (codigo: string, cambios: Cambios) => cambios.reduce((texto, [antes, despues]) => texto.replace(antes, () => despues), codigo);

const programas: DePython[] = [
  {
    id: "el-parte-medico",
    titulo: "El parte médico",
    dificultad: 1,
    familia: "cifrado",
    tema: "introduccion",
    minutos: 10,
    gancho: "Está cifrado con AES-GCM y, aun así, el rival consigue leerlo.",
    historia: "El club envía cada día el parte médico cifrado con AES-GCM y una clave de 256 bits. Ejecuta el programa: al final, un espía que no tiene la clave descifra el parte del martes.",
    encargo: "Corrige `cifra` para que el espía no obtenga ninguna información. `descifra` debe seguir funcionando.",
    python: {
      codigo: `# Los partes médicos salen cifrados del club. El rival los intercepta.
from cryptography.hazmat.primitives.ciphers.aead import AESGCM

CLAVE = AESGCM.generate_key(bit_length=256)
NONCE = b"parte-medico"


def cifra(texto):
    return NONCE + AESGCM(CLAVE).encrypt(NONCE, texto.encode(), None)


def descifra(datos):
    return AESGCM(CLAVE).decrypt(datos[:12], datos[12:], None).decode()


lunes = cifra("El 9 juega.")
martes = cifra("El 9 no va.")

# El lunes jugó el 9, así que el espía puede deducir qué decía ese parte.
# Con ese dato y los dos mensajes cifrados es suficiente:
sabe = b"El 9 juega."
espia = bytes(a ^ b ^ c for a, b, c in zip(lunes[12:], martes[12:], sabe))
print("El martes el espía lee:", espia)
`,
      prueba: `
def prueba(p):
    uno = p.cifra("hola")
    try:
        vuelve = p.descifra(uno)
    except Exception:
        vuelve = None
    assert vuelve == "hola", "Ahora \`descifra\` no recupera el mensaje. Necesita el mismo nonce con el que se cifró, así que tiene que viajar con él."
    a, b = p.cifra("a" * 64), p.cifra("a" * 64)
    iguales = sum(x == y for x, y in zip(a, b))
    varios = {p.cifra("El 9 juega.") for _ in range(200)}
    assert iguales < 40 and len(varios) == 200, "Dos mensajes siguen usando el mismo nonce. Hace falta uno nuevo cada vez que se llama a \`cifra\`."
    for i in range(len(uno)):
        try:
            p.descifra(uno[:i] + bytes([uno[i] ^ 1]) + uno[i + 1:])
        except Exception:
            continue
        raise AssertionError("He cambiado un byte del mensaje cifrado y \`descifra\` no lo ha detectado. GCM sí lo detectaba: hay que conservar esa protección.")
`,
    },
    cambios: [
      ["from cryptography", "import os\n\nfrom cryptography"],
      ['NONCE = b"parte-medico"\n', ""],
      ["    return NONCE + AESGCM(CLAVE).encrypt(NONCE, texto.encode(), None)", "    nonce = os.urandom(12)\n    return nonce + AESGCM(CLAVE).encrypt(nonce, texto.encode(), None)"],
    ],
    pistas: [
      "La clave es correcta. Comprueba qué otros datos recibe `encrypt` y con qué frecuencia cambian.",
      "*Nonce* procede de «number used once»: un número que se utiliza una sola vez. En este programa es siempre el mismo.",
      "`os.urandom(12)` genera doce bytes aleatorios. Llámalo dentro de `cifra`, no al principio del programa.",
    ],
    final: [
      "GCM genera una secuencia de bytes a partir de la clave y del nonce, y la combina con el mensaje. Si se repiten los dos, la secuencia es la misma: al combinar los dos mensajes cifrados se elimina, y quien conozca uno puede obtener el otro.",
      "El nonce no es secreto, y por eso puede enviarse junto al mensaje. La única condición es que no se repita.",
    ],
  },
  {
    id: "pide-bien-el-nombre",
    titulo: "Una solicitud sin nombres",
    dificultad: 1,
    familia: "certificados",
    tema: "pki",
    minutos: 10,
    gancho: "La CA firmaría esta solicitud, pero ningún navegador aceptaría el certificado.",
    historia: "El programa prepara la solicitud del certificado para las tres webs del club. Se ejecuta sin errores y la firma es correcta, pero el certificado resultante no serviría para ninguna de ellas.",
    encargo: "Modifica `solicita` para que el certificado sea válido en las tres webs de `WEBS`.",
    python: {
      codigo: `# Prepara la solicitud (CSR) del certificado para las webs del club.
from cryptography import x509
from cryptography.hazmat.primitives import hashes, serialization
from cryptography.hazmat.primitives.asymmetric import ec
from cryptography.x509.oid import NameOID

WEBS = ["club.example", "www.club.example", "entradas.club.example"]

clave = ec.generate_private_key(ec.SECP256R1())


def solicita():
    sujeto = x509.Name([x509.NameAttribute(NameOID.COMMON_NAME, WEBS[0])])
    solicitud = x509.CertificateSigningRequestBuilder().subject_name(sujeto)
    return solicitud.sign(clave, hashes.SHA256())


solicitud = solicita()
print("Sujeto:     ", solicitud.subject.rfc4514_string())
print("Extensiones:", [e.value for e in solicitud.extensions])
print(solicitud.public_bytes(serialization.Encoding.PEM).decode())
`,
      prueba: `
from cryptography import x509

def prueba(p):
    s = p.solicita()
    assert isinstance(s, x509.CertificateSigningRequest), "\`solicita\` tiene que devolver la solicitud ya firmada."
    assert s.is_signature_valid and s.public_key() == p.clave.public_key(), "La firma de la solicitud no se corresponde con \`clave\`."
    try:
        san = s.extensions.get_extension_for_class(x509.SubjectAlternativeName).value
    except x509.ExtensionNotFound:
        raise AssertionError("La solicitud sigue sin SAN. Los navegadores ya no comprueban el CN.")
    faltan = [w for w in p.WEBS if w not in san.get_values_for_type(x509.DNSName)]
    assert not faltan, f"En el SAN falta \`{'\` y \`'.join(faltan)}\`. Deben figurar todas, también la que está en el CN."
`,
    },
    cambios: [
      [
        "    return solicitud.sign(",
        "    nombres = x509.SubjectAlternativeName([x509.DNSName(web) for web in WEBS])\n    solicitud = solicitud.add_extension(nombres, critical=False)\n    return solicitud.sign(",
      ],
    ],
    pistas: [
      "Ejecuta el programa y observa la línea «Extensiones». Recuerda dónde busca el navegador el nombre de la web.",
      "Falta el SAN, *Subject Alternative Name*. En la biblioteca es `x509.SubjectAlternativeName` y recibe una lista de `x509.DNSName`.",
      "Se añade antes de firmar: `solicitud = solicitud.add_extension(nombres, critical=False)`.",
    ],
    final: [
      "El CN tiene hoy un valor meramente informativo. El navegador comprueba el SAN y, si no existe, rechaza la conexión.",
      "Es importante guardar el resultado: `solicitud = solicitud.add_extension(…)`. Si se llama a `add_extension` sin asignar lo que devuelve, la solicitud no cambia y tampoco se produce ningún error.",
    ],
  },
  {
    id: "camiseta-gratis",
    titulo: "Un aviso de pago falsificado",
    dificultad: 2,
    familia: "firmas",
    tema: "introduccion",
    minutos: 12,
    gancho: "La tienda registra el pago de Mou, pero el banco no lo ha realizado.",
    historia: "Cuando un cliente paga, el banco envía un aviso a la tienda del club con un sello que acredita su origen. Las dos partes comparten un secreto. Ejecuta el programa: el aviso de Mou es falso y la tienda lo acepta.",
    encargo: "Corrige `sella` para que solo pueda generar el sello quien conozca el secreto.",
    python: {
      codigo: `# La tienda recibe un aviso del banco cada vez que alguien paga.
import hashlib

SECRETO = b"esto-solo-lo-saben-el-banco-y-la-tienda"


def sella(aviso):
    return hashlib.sha256(aviso).hexdigest()


def es_del_banco(aviso, sello):
    return sella(aviso) == sello


aviso = b"pedido=1899 pagado=si"
print("El del banco:", es_del_banco(aviso, sella(aviso)))

# Mou no conoce el secreto, pero sabe calcular una huella.
falso = b"pedido=2010 pagado=si"
print("El de Mou:   ", es_del_banco(falso, hashlib.sha256(falso).hexdigest()))
`,
      prueba: `
import hashlib

def prueba(p):
    aviso, otro = b"pedido=7 pagado=si", b"pedido=8 pagado=si"
    sello = p.sella(aviso)
    assert p.es_del_banco(aviso, sello), "Ahora la tienda rechaza los avisos auténticos."
    assert not p.es_del_banco(otro, sello), "El sello de un pedido se acepta para otro distinto."
    assert not p.es_del_banco(aviso, hashlib.sha256(aviso).hexdigest()), "El aviso de Mou se sigue aceptando: el sello se puede calcular sin conocer el secreto."
    secreto = p.SECRETO
    pegados = {hashlib.sha256(x).hexdigest() for x in (secreto + aviso, aviso + secreto, secreto + aviso + secreto)}
    assert sello not in pegados, "Ya se utiliza el secreto, pero concatenarlo con el mensaje y calcular el SHA-256 no es suficiente: es posible ampliar el mensaje sin conocerlo. HMAC evita ese ataque y está incluido en Python."
    p.SECRETO = b"otro secreto"
    try:
        assert p.sella(aviso) != sello, "Al cambiar el secreto, el sello es el mismo."
    finally:
        p.SECRETO = secreto
`,
    },
    cambios: [
      ["import hashlib\n", "import hashlib\nimport hmac\n"],
      ["    return hashlib.sha256(aviso).hexdigest()", '    return hmac.new(SECRETO, aviso, "sha256").hexdigest()'],
      ["    return sella(aviso) == sello", "    return hmac.compare_digest(sella(aviso), sello)"],
    ],
    pistas: [
      "Comprueba dónde se utiliza `SECRETO` en el programa.",
      "Cualquiera puede calcular una huella. Lo que se necesita es una huella con clave: un HMAC.",
      "`hmac.new(clave, mensaje, \"sha256\").hexdigest()`. Es necesario importar `hmac`.",
    ],
    final: [
      "SHA-256 permite detectar cambios, pero no acredita el origen: quien modifica el aviso puede calcular la huella nueva. Con HMAC es necesario conocer el secreto.",
      "Para comparar sellos es preferible `hmac.compare_digest` a `==`. El operador `==` se detiene en la primera diferencia, y midiendo ese tiempo se podría deducir el sello.",
    ],
  },
  {
    id: "lo-firma-florentino",
    titulo: "La firma de Florentino",
    dificultad: 2,
    familia: "firmas",
    tema: "firmas",
    minutos: 12,
    gancho: "La firma es correcta, pero el contrato lo ha redactado Mou.",
    historia: "El club solo acepta contratos firmados por Florentino. El programa comprueba la firma y detecta cualquier modificación. Aun así, Mou ha conseguido que se acepte la venta del 10.",
    encargo: "Corrige `vale` para que solo acepte contratos firmados por Florentino.",
    python: {
      codigo: `# El club solo acepta contratos firmados por Florentino.
from cryptography.exceptions import InvalidSignature
from cryptography.hazmat.primitives.asymmetric.ed25519 import Ed25519PrivateKey, Ed25519PublicKey

florentino = Ed25519PrivateKey.generate()
mou = Ed25519PrivateKey.generate()

# La clave pública que Florentino entregó en persona
DE_FLORENTINO = florentino.public_key().public_bytes_raw()


def firma(privada, contrato):
    return {
        "contrato": contrato,
        "clave": privada.public_key().public_bytes_raw(),
        "firma": privada.sign(contrato),
    }


def vale(sobre):
    clave = Ed25519PublicKey.from_public_bytes(sobre["clave"])
    try:
        clave.verify(sobre["firma"], sobre["contrato"])
        return True
    except InvalidSignature:
        return False


bueno = firma(florentino, b"Renovamos al 10")
print("El de Florentino:   ", vale(bueno))
print("El mismo, alterado: ", vale({**bueno, "contrato": b"Vendemos al 10"}))
print("El de Mou:          ", vale(firma(mou, b"Vendemos al 10")))
`,
      prueba: `
def prueba(p):
    bueno = p.firma(p.florentino, b"Renovamos al 7")
    falso = p.firma(p.mou, b"Vendemos al 7")
    assert p.vale(bueno), "Ahora rechaza también los contratos de Florentino."
    assert not p.vale(falso), "El de Mou se sigue aceptando. La clave con la que se comprueba está en su propio sobre."
    assert not p.vale({**bueno, "contrato": b"Vendemos al 7"}), "El contrato se ha modificado después de firmarlo y se ha aceptado."
    assert not p.vale({**falso, "clave": p.DE_FLORENTINO}), "Mou ha incluido en el sobre la clave de Florentino con su propia firma, y se ha aceptado. Hay que comprobar la firma con esa clave."
`,
    },
    cambios: [['from_public_bytes(sobre["clave"])', "from_public_bytes(DE_FLORENTINO)"]],
    pistas: [
      "El programa comprueba si la firma se corresponde con una clave. Averigua de dónde procede esa clave.",
      "La clave se incluye en el sobre, y el sobre lo ha creado Mou.",
      "Ya dispones de una clave de confianza que no ha facilitado Mou: `DE_FLORENTINO`.",
    ],
    final: [
      "Una firma correcta solo demuestra que la realizó quien tiene esa clave. Si la clave la facilita el propio remitente, la comprobación no aporta ninguna garantía.",
      "En este caso se resuelve porque Florentino la entregó en persona. Con miles de usuarios no es viable, y por eso se utilizan certificados: una entidad de confianza acredita a quién pertenece cada clave.",
    ],
  },
  {
    id: "el-escudo-se-ve",
    titulo: "El escudo sigue visible",
    dificultad: 2,
    familia: "cifrado",
    tema: "introduccion",
    minutos: 12,
    gancho: "AES-256 y una clave aleatoria, pero el dibujo se reconoce.",
    historia: "El programa cifra el escudo del club con AES-256 y representa el resultado con un signo por bloque. Los bloques que se repiten tienen siempre el mismo signo y los demás, uno cualquiera. El resultado debería parecer aleatorio.",
    encargo: "Modifica `cifra` y `descifra` para que el dibujo no se pueda reconocer.",
    python: {
      codigo: `# Cada punto del dibujo ocupa 16 bytes: justo un bloque de AES.
import os
from collections import Counter

from cryptography.hazmat.primitives.ciphers import Cipher, algorithms, modes

DIBUJO = """
........................
..####################..
..##......####......##..
..##......####......##..
..##......####......##..
..####################..
..####################..
...##.....####.....##...
....###...####...###....
......############......
.........######.........
........................
"""
CLAVE = os.urandom(32)


def cifra(datos):
    aes = Cipher(algorithms.AES(CLAVE), modes.ECB()).encryptor()
    return aes.update(datos) + aes.finalize()


def descifra(datos):
    aes = Cipher(algorithms.AES(CLAVE), modes.ECB()).decryptor()
    return aes.update(datos) + aes.finalize()


def pinta(datos):
    bloques = [datos[i:i + 16] for i in range(0, len(datos), 16)]
    # Los dos bloques que más se repiten, si es que se repite alguno
    repes = [b for b, veces in Counter(bloques).most_common(2) if veces > 1]
    for i in range(0, len(bloques), 24):
        fila = bloques[i:i + 24]
        print("".join("█ "[repes.index(b)] if b in repes else "░▒▓"[b[0] % 3] for b in fila))


claro = b"".join(signo.encode() * 16 for signo in DIBUJO.replace("\\n", ""))
pinta(cifra(claro))
`,
      prueba: `
def prueba(p):
    for claro in (b"0123456789abcdef", b"#" * 160):
        try:
            vuelve = p.descifra(p.cifra(claro))
        except Exception:
            vuelve = None
        assert vuelve == claro, "Ahora \`descifra\` no devuelve lo que se cifró. Modifica las dos funciones y envía el nonce junto al mensaje."
    uno, dos = p.cifra(b"#" * 1600), p.cifra(b"#" * 1600)
    bloques = [uno[i:i + 16] for i in range(0, 1600, 16)]
    assert len(set(bloques)) == len(bloques), "Los bloques iguales siguen produciendo el mismo resultado, así que el dibujo se reconoce."
    assert sum(a == b for a, b in zip(uno, dos)) < 400, "El dibujo ya no se reconoce, pero al cifrar dos veces lo mismo el resultado es idéntico. El nonce, o el IV, debe ser nuevo en cada cifrado."
`,
    },
    cambios: [
      ["from cryptography.hazmat.primitives.ciphers import Cipher, algorithms, modes", "from cryptography.hazmat.primitives.ciphers.aead import AESGCM"],
      ["    aes = Cipher(algorithms.AES(CLAVE), modes.ECB()).encryptor()\n    return aes.update(datos) + aes.finalize()", "    nonce = os.urandom(12)\n    return nonce + AESGCM(CLAVE).encrypt(nonce, datos, None)"],
      ["    aes = Cipher(algorithms.AES(CLAVE), modes.ECB()).decryptor()\n    return aes.update(datos) + aes.finalize()", "    return AESGCM(CLAVE).decrypt(datos[:12], datos[12:], None)"],
    ],
    pistas: [
      "AES cifra bloques de 16 bytes. Para contenidos más largos hay que definir cómo se combinan los bloques: es el modo de operación.",
      "ECB cifra cada bloque por separado, así que dos bloques iguales producen el mismo resultado. Se necesita un modo con nonce o IV.",
      "La opción más sencilla es `AESGCM`, de `cryptography.hazmat.primitives.ciphers.aead`: `AESGCM(CLAVE).encrypt(nonce, datos, None)`.",
    ],
    final: [
      "El algoritmo y la clave eran adecuados. El fallo estaba en el modo de operación, un dato que a menudo se omite al indicar que algo está «cifrado con AES-256».",
      "En una base de datos con el campo «baja médica: sí o no» cifrado en ECB, no se podría leer el valor, pero sí saber qué personas tienen el mismo.",
    ],
  },
  {
    id: "entradas-para-la-final",
    titulo: "Entradas para la final",
    dificultad: 2,
    familia: "cifrado",
    tema: "claves",
    minutos: 12,
    gancho: "Doce letras aleatorias que Mou averigua en medio segundo.",
    historia: "Cada entrada tiene un código de doce letras que da acceso al estadio. Probarlos todos es imposible, porque hay más de un trillón. Mou no necesita hacerlo: le basta con saber que la compra se hizo hace menos de una hora.",
    encargo: "Corrige `nuevo_codigo` para que Mou no pueda averiguar el código. Debe seguir teniendo doce letras.",
    python: {
      codigo: `# El código da acceso al estadio.
import random
import time

LETRAS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"


def nuevo_codigo():
    random.seed(int(time.time()))
    return "".join(random.choice(LETRAS) for _ in range(12))


entrada = nuevo_codigo()
print("Tu entrada:", entrada)

# Mou tiene este mismo programa y prueba todos los segundos de la última hora.
ahora = int(time.time())
for segundo in range(ahora - 3600, ahora + 1):
    random.seed(segundo)
    candidata = "".join(random.choice(LETRAS) for _ in range(12))
    if candidata == entrada:
        print("La de Mou: ", candidata)
        break
else:
    print("Mou se queda fuera.")
`,
      prueba: `
import random

def prueba(p):
    codigos = []
    for _ in range(2):
        random.seed(1902)
        codigos.append(p.nuevo_codigo())
    assert codigos[0] != codigos[1], "Los códigos se pueden reproducir: \`random\` parte de una semilla, y con la misma semilla el resultado es siempre el mismo."
    muchos = {p.nuevo_codigo() for _ in range(500)}
    assert len(muchos) == 500, "Se han generado 500 códigos y hay repetidos."
    assert all(len(c) >= 12 for c in muchos), "Los códigos tienen que tener doce letras."
`,
    },
    cambios: [
      ["import random\n", "import random\nimport secrets\n"],
      ['    random.seed(int(time.time()))\n    return "".join(random.choice(LETRAS) for _ in range(12))', '    return "".join(secrets.choice(LETRAS) for _ in range(12))'],
    ],
    pistas: [
      "Calcula cuántas semillas distintas hay en una hora.",
      "No es suficiente con eliminar `random.seed`. `random` está diseñado para juegos y simulaciones, y a partir de varios resultados se pueden predecir los siguientes.",
      "Python incluye `secrets`, que utiliza el generador del sistema operativo. Tiene un método `choice` equivalente al de `random`.",
    ],
    final: [
      "La longitud del código es irrelevante si procede de una semilla con solo 3600 valores posibles: hay 3600 códigos.",
      "Con las claves ocurre lo mismo. En 2008 se descubrió que un cambio en el OpenSSL de Debian había reducido las posibilidades a 32 768, y hubo que sustituir todas las claves generadas en casi dos años.",
    ],
  },
  {
    id: "la-misma-contrasena",
    titulo: "La misma contraseña",
    dificultad: 2,
    familia: "accesos",
    tema: "protocolos",
    minutos: 15,
    gancho: "Florentino y Mou han elegido la misma, y se nota en la base de datos.",
    historia: "La web del club no guarda las contraseñas, sino su SHA-256. Si se filtra la lista, se puede ver quién utiliza la misma, y se pueden probar cientos de miles por segundo. Ejecuta el programa para comprobar los dos problemas.",
    encargo: "Modifica `guarda` y `entra` para que no se detecten las contraseñas repetidas y para que probarlas tenga un coste elevado.",
    python: {
      codigo: `# Lo que se guarda de cada persona cuando se da de alta.
import hashlib
import time


def guarda(contrasena):
    return hashlib.sha256(contrasena.encode()).hexdigest()


def entra(contrasena, guardado):
    return guarda(contrasena) == guardado


usuarios = {"florentino": guarda("decimoquinta"), "mou": guarda("decimoquinta")}
for nombre, guardado in usuarios.items():
    print(nombre, guardado)

veces, inicio = 0, time.perf_counter()
while time.perf_counter() - inicio < 0.5:
    guarda("prueba")
    veces += 1
print("Se pueden probar", veces * 2, "contraseñas por segundo")
`,
      prueba: `
import time

def prueba(p):
    a, b = p.guarda("hala madrid"), p.guarda("hala madrid")
    assert p.entra("hala madrid", a) and p.entra("hala madrid", b), "Con la contraseña correcta no se puede acceder."
    try:
        cuela = p.entra("hala atleti", a)
    except Exception as error:
        raise AssertionError(f"Con una contraseña incorrecta, \`entra\` debe devolver \`False\`, y se ha producido \`{type(error).__name__}\`.")
    assert not cuela, "Con una contraseña incorrecta también se puede acceder."
    assert a != b, "La misma contraseña se sigue guardando igual dos veces. Le falta una sal distinta para cada persona."
    tarda = []
    for _ in range(3):
        inicio = time.perf_counter()
        p.guarda("prueba")
        tarda.append(time.perf_counter() - inicio)
    assert min(tarda) > 0.005, "Las repeticiones ya no se detectan, pero el cálculo sigue siendo demasiado rápido. Utiliza una función lenta por diseño, como Argon2, o aumenta las iteraciones."
`,
    },
    cambios: [
      ["import hashlib\nimport time\n", "import os\nimport time\n\nfrom cryptography.exceptions import InvalidKey\nfrom cryptography.hazmat.primitives.kdf.argon2 import Argon2id\n"],
      [
        "    return hashlib.sha256(contrasena.encode()).hexdigest()",
        "    lenta = Argon2id(salt=os.urandom(16), length=32, iterations=2, lanes=1, memory_cost=19456)\n    return lenta.derive_phc_encoded(contrasena.encode())",
      ],
      ["    return guarda(contrasena) == guardado", "    try:\n        Argon2id.verify_phc_encoded(contrasena.encode(), guardado)\n        return True\n    except InvalidKey:\n        return False"],
    ],
    pistas: [
      "Son dos problemas. Para ocultar las repeticiones se necesita una sal; para encarecer cada intento, una función lenta.",
      "La función está en `cryptography.hazmat.primitives.kdf.argon2` y se llama `Argon2id`. Unos valores adecuados son `iterations=2`, `lanes=1` y `memory_cost=19456`, que equivalen a 19 MB.",
      "`derive_phc_encoded` devuelve un texto que incluye la sal y los parámetros. En `entra` se comprueba con `Argon2id.verify_phc_encoded`, que lanza `InvalidKey` si no coincide.",
    ],
    final: [
      "La sal no es secreta: se guarda junto al resultado, entre dos signos de dólar. Su función es obligar a atacar cada contraseña por separado.",
      "El tiempo de cálculo perjudica sobre todo al atacante. Para un usuario, una décima de segundo es imperceptible; para quien necesita probar mil millones de contraseñas, es una barrera.",
    ],
  },
  {
    id: "el-nombre-esta-bien",
    titulo: "Una comprobación incompleta",
    dificultad: 3,
    familia: "certificados",
    tema: "integracion",
    minutos: 20,
    gancho: "Comprueba el nombre, la fecha y el emisor, pero acepta un certificado falso.",
    historia: "La tienda del club es `tienda.example`, y un programa comprueba su certificado antes de conectarse. La fecha es 1 de marzo de 2027 y la única raíz de confianza es `raiz.pem`. Hay tres certificados: el de la tienda, uno caducado y otro emitido por una CA no autorizada.",
    encargo: "Corrige `me_fio` para que devuelva `True` solo con el certificado auténtico y solo para sus webs.",
    archivos: {
      "raiz.pem": `-----BEGIN CERTIFICATE-----
MIIByjCCAW+gAwIBAgIUfKf2RVwSHqZeC1qSgUk6BkpoebYwCgYIKoZIzj0EAwIw
MjEWMBQGA1UECgwNQ0EgZGUgRWplbXBsbzEYMBYGA1UEAwwPUmFpeiBkZSBFamVt
cGxvMB4XDTI2MDEwMTAwMDAwMFoXDTM2MDEwMTAwMDAwMFowMjEWMBQGA1UECgwN
Q0EgZGUgRWplbXBsbzEYMBYGA1UEAwwPUmFpeiBkZSBFamVtcGxvMFkwEwYHKoZI
zj0CAQYIKoZIzj0DAQcDQgAEb3TmkbpH+RtZ3Zm/dnZC89RAJv605W8Wn9VCgPqU
N7aducvwrb6F014MGuH9yTAgdNk1GXh5gAsG9EwWS6+uNqNjMGEwHQYDVR0OBBYE
FBWmUQtyOaBH4YGfeerhNewxBL0YMB8GA1UdIwQYMBaAFBWmUQtyOaBH4YGfeerh
NewxBL0YMA8GA1UdEwEB/wQFMAMBAf8wDgYDVR0PAQH/BAQDAgEGMAoGCCqGSM49
BAMCA0kAMEYCIQCDjQ/Ph4YBKgN5kbpsaWt8ILylMxJWZcrLEi99Y3hyBQIhAKUP
IVOJnlXl0PYxs9RIUDm8t5KdBWkDXEDKrbB9AvuX
-----END CERTIFICATE-----
`,
      "tienda.pem": `-----BEGIN CERTIFICATE-----
MIIB8zCCAZmgAwIBAgIUBUCvK7spSJzGkTc+wLO9B7LzQfgwCgYIKoZIzj0EAwIw
MjEWMBQGA1UECgwNQ0EgZGUgRWplbXBsbzEYMBYGA1UEAwwPUmFpeiBkZSBFamVt
cGxvMB4XDTI3MDExMDAwMDAwMFoXDTI3MDQxMDAwMDAwMFowGTEXMBUGA1UEAwwO
dGllbmRhLmV4YW1wbGUwWTATBgcqhkjOPQIBBggqhkjOPQMBBwNCAAR6fpULG/xD
GJBhl18CALe8rpzvSFfYLJhkqUA1awmeHFxdZbXzNrNb64vuIFD2aAvAuwmzgqZE
1CV8bV/bpQgko4GlMIGiMB0GA1UdDgQWBBSpEapIUyWm0gahNJrcTrap81WlfjAf
BgNVHSMEGDAWgBQVplELcjmgR+GBn3nq4TXsMQS9GDAtBgNVHREEJjAkgg50aWVu
ZGEuZXhhbXBsZYISd3d3LnRpZW5kYS5leGFtcGxlMAwGA1UdEwEB/wQCMAAwDgYD
VR0PAQH/BAQDAgeAMBMGA1UdJQQMMAoGCCsGAQUFBwMBMAoGCCqGSM49BAMCA0gA
MEUCIDiNYR/ATKAllok4kQIULJ47iDF7e1b/eLWNIJgmuNViAiEAhKP4NOjRV5uY
EQy+966mmpsjS71U1y6HcNzFXrUKB6k=
-----END CERTIFICATE-----
`,
      "caducada.pem": `-----BEGIN CERTIFICATE-----
MIIB8zCCAZmgAwIBAgIUaDggnRvxYzzOpbnUdnvQjyW69WgwCgYIKoZIzj0EAwIw
MjEWMBQGA1UECgwNQ0EgZGUgRWplbXBsbzEYMBYGA1UEAwwPUmFpeiBkZSBFamVt
cGxvMB4XDTI2MTAwMTAwMDAwMFoXDTI2MTIzMDAwMDAwMFowGTEXMBUGA1UEAwwO
dGllbmRhLmV4YW1wbGUwWTATBgcqhkjOPQIBBggqhkjOPQMBBwNCAASD9OvQ9xXL
2s17/F08PAwppcAolz22zall0ljm/31u5NJgYFsMgNbDklhzw9X1TfkewsDUALaq
Ray28oPJMEsAo4GlMIGiMB0GA1UdDgQWBBSgJBXAPl1LsR3jz2Ws8jgEJqr4SDAf
BgNVHSMEGDAWgBQVplELcjmgR+GBn3nq4TXsMQS9GDAtBgNVHREEJjAkgg50aWVu
ZGEuZXhhbXBsZYISd3d3LnRpZW5kYS5leGFtcGxlMAwGA1UdEwEB/wQCMAAwDgYD
VR0PAQH/BAQDAgeAMBMGA1UdJQQMMAoGCCsGAQUFBwMBMAoGCCqGSM49BAMCA0gA
MEUCIQCVtvMnVLAkBiLsW/HeVklApRXDs/+eI4yH8zenIaJuOAIgSvKdOlsLeqys
WdubZKQtwCi7C0wj1HU70Lb1zvDXdKQ=
-----END CERTIFICATE-----
`,
      "falsa.pem": `-----BEGIN CERTIFICATE-----
MIIB8zCCAZmgAwIBAgIUUqF05BLQA2oTUXDcONYplTE+UYYwCgYIKoZIzj0EAwIw
MjEWMBQGA1UECgwNQ0EgZGUgRWplbXBsbzEYMBYGA1UEAwwPUmFpeiBkZSBFamVt
cGxvMB4XDTI3MDExMDAwMDAwMFoXDTI3MDQxMDAwMDAwMFowGTEXMBUGA1UEAwwO
dGllbmRhLmV4YW1wbGUwWTATBgcqhkjOPQIBBggqhkjOPQMBBwNCAATWaTf2+S8i
RqtX3OcAgnfrKTD+lNKUyaLzNmrl8vp+IiEss89EzQ3BJr0fFtesr7kaYP2YXdQp
EN4itiSQ7gwRo4GlMIGiMB0GA1UdDgQWBBQ9llQYkNG163KoqVbzpWLUCXENizAf
BgNVHSMEGDAWgBQNH+0NXp0SGC7wM1Tlx0UFxNWrqTAtBgNVHREEJjAkgg50aWVu
ZGEuZXhhbXBsZYISd3d3LnRpZW5kYS5leGFtcGxlMAwGA1UdEwEB/wQCMAAwDgYD
VR0PAQH/BAQDAgeAMBMGA1UdJQQMMAoGCCsGAQUFBwMBMAoGCCqGSM49BAMCA0gA
MEUCIQDdyGATMCbI57Fepsvny4MCc9QT6VECHJsbRtAnAlljnwIgFVfmNz4AbnFO
HiwkHoCK0YoKVnEbA9hMvoJI/+pURxE=
-----END CERTIFICATE-----
`,
    },
    python: {
      codigo: `# Comprueba el certificado antes de establecer la conexión.
from datetime import datetime, timezone

from cryptography import x509

HOY = datetime(2027, 3, 1, tzinfo=timezone.utc)


def abre(archivo):
    with open(archivo, "rb") as f:
        return x509.load_pem_x509_certificate(f.read())


RAIZ = abre("raiz.pem")


def me_fio(certificado, web):
    san = certificado.extensions.get_extension_for_class(x509.SubjectAlternativeName)
    if web not in san.value.get_values_for_type(x509.DNSName):
        return False
    if not certificado.not_valid_before_utc <= HOY <= certificado.not_valid_after_utc:
        return False
    return certificado.issuer == RAIZ.subject


for archivo in ("tienda.pem", "caducada.pem", "falsa.pem"):
    print(archivo, me_fio(abre(archivo), "tienda.example"))
`,
      prueba: `
def prueba(p):
    def fia(archivo, web):
        try:
            return p.me_fio(p.abre(archivo), web)
        except Exception as error:
            raise AssertionError(f"\`me_fio\` debe devolver \`True\` o \`False\`, y con \`{archivo}\` se ha producido \`{type(error).__name__}\`.")
    assert fia("tienda.pem", "tienda.example") and fia("tienda.pem", "www.tienda.example"), "Ahora rechaza también el auténtico."
    assert not fia("falsa.pem", "tienda.example"), "\`falsa.pem\` se sigue aceptando. Indica que lo ha emitido la raíz, pero eso lo puede escribir cualquiera."
    assert not fia("caducada.pem", "tienda.example"), "\`caducada.pem\` se ha aceptado, y caducó en diciembre de 2026."
    assert not fia("tienda.pem", "banco.example"), "Con el certificado de la tienda ha aceptado \`banco.example\`."
`,
    },
    cambios: [
      ["from cryptography import x509\n", "from cryptography import x509\nfrom cryptography.x509 import verification\n"],
      [
        `    san = certificado.extensions.get_extension_for_class(x509.SubjectAlternativeName)
    if web not in san.value.get_values_for_type(x509.DNSName):
        return False
    if not certificado.not_valid_before_utc <= HOY <= certificado.not_valid_after_utc:
        return False
    return certificado.issuer == RAIZ.subject`,
        `    reglas = verification.PolicyBuilder().store(verification.Store([RAIZ])).time(HOY)
    try:
        reglas.build_server_verifier(x509.DNSName(web)).verify(certificado, [])
        return True
    except verification.VerificationError:
        return False`,
      ],
    ],
    pistas: [
      "Compara el emisor que indica cada certificado: `print(abre(\"falsa.pem\").issuer)`.",
      "El emisor es un texto que cualquiera puede escribir. Lo que no se puede falsificar es la firma, y el programa no la comprueba.",
      "Puedes añadir `certificado.verify_directly_issued_by(RAIZ)`, que lanza un error si la firma no es correcta. La opción más completa es `cryptography.x509.verification`.",
    ],
    final: [
      "La CA no autorizada tiene el mismo nombre que la auténtica, porque lo elige quien crea el certificado. Lo que las distingue es la clave, y para detectarlo hay que comprobar la firma.",
      "Añadir la comprobación que faltaba resuelve este caso, pero no otros, como una CA intermedia o un certificado que no sea de web. Es preferible utilizar una implementación completa y probada: `verification` en este programa o `ssl` en una conexión real.",
    ],
  },
];

/** La solución que se muestra es solo lo que cambia. */
export const conPython = programas.map(({ cambios, ...reto }) => ({ ...reto, cambios, solucion: cambios.map(([, despues]) => despues.trimEnd()).filter(Boolean).join("\n\n") }));
