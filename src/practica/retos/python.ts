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
    tema: "mensaje",
    minutos: 10,
    gancho: "Va cifrado con AES-GCM, y el rival lo está leyendo.",
    historia: "El club manda cada día el parte médico cifrado con AES-GCM y una clave de 256 bits. Ejecuta el programa: al final hay un espía que no tiene la clave y aun así lee el del martes.",
    encargo: "Arregla `cifra` para que el espía no saque nada. `descifra` tiene que seguir funcionando.",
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

# El lunes jugó el 9, así que el espía se imagina qué decía ese parte.
# Con eso y los dos mensajes cifrados le sobra:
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
        raise AssertionError("He cambiado un byte del mensaje cifrado y \`descifra\` no se ha quejado. Con GCM sí se quejaba: no lo pierdas.")
`,
    },
    cambios: [
      ["from cryptography", "import os\n\nfrom cryptography"],
      ['NONCE = b"parte-medico"\n', ""],
      ["    return NONCE + AESGCM(CLAVE).encrypt(NONCE, texto.encode(), None)", "    nonce = os.urandom(12)\n    return nonce + AESGCM(CLAVE).encrypt(nonce, texto.encode(), None)"],
    ],
    pistas: [
      "La clave está bien. Mira qué más entra en `encrypt` y cuántas veces cambia.",
      "*Nonce* viene de «number used once»: un número que se usa una vez. Aquí se usa todos los días el mismo.",
      "`os.urandom(12)` te da doce bytes al azar. Pídelos dentro de `cifra`, no arriba del todo.",
    ],
    final: [
      "GCM fabrica una ristra de bytes con la clave y el nonce, y la mezcla con el mensaje. Si repites los dos, sale la misma ristra. Juntas los dos mensajes cifrados, la ristra se va, y quien conozca uno tiene el otro.",
      "El nonce no es secreto, por eso puede ir delante del mensaje. Lo que no puede es repetirse.",
    ],
  },
  {
    id: "pide-bien-el-nombre",
    titulo: "Pide bien el nombre",
    dificultad: 1,
    familia: "certificados",
    tema: "certificados",
    minutos: 10,
    gancho: "La CA firmaría esta solicitud. El navegador no aceptaría lo que salga.",
    historia: "El programa prepara la solicitud del certificado para las tres webs del club. Se ejecuta sin errores y la solicitud está bien firmada. Pero con ese certificado no entraría nadie.",
    encargo: "Cambia `solicita` para que el certificado valga en las tres webs de `WEBS`.",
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
    assert s.is_signature_valid and s.public_key() == p.clave.public_key(), "La firma de la solicitud no encaja con \`clave\`."
    try:
        san = s.extensions.get_extension_for_class(x509.SubjectAlternativeName).value
    except x509.ExtensionNotFound:
        raise AssertionError("La solicitud sigue sin SAN. El CN ya no lo mira ningún navegador.")
    faltan = [w for w in p.WEBS if w not in san.get_values_for_type(x509.DNSName)]
    assert not faltan, f"En el SAN falta \`{'\` y \`'.join(faltan)}\`. Tienen que ir todas, también la que está en el CN."
`,
    },
    cambios: [
      [
        "    return solicitud.sign(",
        "    nombres = x509.SubjectAlternativeName([x509.DNSName(web) for web in WEBS])\n    solicitud = solicitud.add_extension(nombres, critical=False)\n    return solicitud.sign(",
      ],
    ],
    pistas: [
      "Ejecútalo y mira la línea «Extensiones». ¿Dónde busca el navegador el nombre de la web?",
      "Falta el SAN, *Subject Alternative Name*. En la biblioteca es `x509.SubjectAlternativeName` y recibe una lista de `x509.DNSName`.",
      "Se añade antes de firmar: `solicitud = solicitud.add_extension(nombres, critical=False)`.",
    ],
    final: [
      "El CN se quedó para las personas que miran el certificado. El navegador va al SAN, y si no lo hay, rechaza la conexión.",
      "Fíjate en `solicitud = solicitud.add_extension(…)`. Si llamas a `add_extension` y no guardas lo que devuelve, no pasa nada: ni cambia la solicitud ni sale un error. Con esta biblioteca es un despiste muy fácil.",
    ],
  },
  {
    id: "camiseta-gratis",
    titulo: "Camiseta gratis",
    dificultad: 2,
    familia: "firmas",
    tema: "mensaje",
    minutos: 12,
    gancho: "La tienda cree que Mou ha pagado. El banco no sabe nada.",
    historia: "Cuando alguien paga, el banco avisa a la tienda, y el aviso lleva un sello para saber que es suyo. El banco y la tienda comparten un secreto. Ejecuta el programa: el aviso de Mou es falso y cuela.",
    encargo: "Arregla `sella` para que solo pueda hacer el sello quien tenga el secreto.",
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

# Mou no sabe el secreto, pero sabe programar.
falso = b"pedido=2010 pagado=si"
print("El de Mou:   ", es_del_banco(falso, hashlib.sha256(falso).hexdigest()))
`,
      prueba: `
import hashlib

def prueba(p):
    aviso, otro = b"pedido=7 pagado=si", b"pedido=8 pagado=si"
    sello = p.sella(aviso)
    assert p.es_del_banco(aviso, sello), "Ahora la tienda rechaza los avisos buenos."
    assert not p.es_del_banco(otro, sello), "Con el sello de un pedido cuela otro distinto."
    assert not p.es_del_banco(aviso, hashlib.sha256(aviso).hexdigest()), "A Mou le sigue colando: el sello se puede calcular sin saber el secreto."
    secreto = p.SECRETO
    pegados = {hashlib.sha256(x).hexdigest() for x in (secreto + aviso, aviso + secreto, secreto + aviso + secreto)}
    assert sello not in pegados, "Casi. Ya entra el secreto, pero pegarlo al mensaje y hacer el SHA-256 no basta: hay quien puede alargar el mensaje sin saberlo. Para esto existe HMAC, y Python lo trae."
    p.SECRETO = b"otro secreto"
    try:
        assert p.sella(aviso) != sello, "He cambiado el secreto y el sello sale igual."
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
      "¿Dónde se usa `SECRETO`? Búscalo en el programa.",
      "Una huella la calcula cualquiera. Lo que necesitas es una huella con clave: un HMAC.",
      '`hmac.new(clave, mensaje, "sha256").hexdigest()`. Hay que hacer `import hmac`.',
    ],
    final: [
      "SHA-256 dice si algo ha cambiado, pero no quién lo ha escrito. Quien cambia el aviso calcula la huella nueva y ya está. Con HMAC hace falta el secreto.",
      "Y mejor comparar con `hmac.compare_digest` que con `==`. El `==` para en la primera letra distinta, y midiendo cuánto tarda se podría ir sacando el sello.",
    ],
  },
  {
    id: "lo-firma-florentino",
    titulo: "Lo firma Florentino",
    dificultad: 2,
    familia: "firmas",
    tema: "certificados",
    minutos: 12,
    gancho: "La firma encaja. Pero el contrato lo ha escrito Mou.",
    historia: "El club solo da por bueno un contrato si lo firma Florentino. El programa comprueba la firma, y lo hace bien: si cambias una letra, lo rechaza. Aun así, Mou acaba de vender al 10.",
    encargo: "Arregla `vale` para que solo acepte lo que haya firmado Florentino.",
    python: {
      codigo: `# El club solo acepta contratos firmados por Florentino.
from cryptography.exceptions import InvalidSignature
from cryptography.hazmat.primitives.asymmetric.ed25519 import Ed25519PrivateKey, Ed25519PublicKey

florentino = Ed25519PrivateKey.generate()
mou = Ed25519PrivateKey.generate()

# La clave pública que dio Florentino en mano, el primer día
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
print("El mismo, retocado: ", vale({**bueno, "contrato": b"Vendemos al 10"}))
print("El de Mou:          ", vale(firma(mou, b"Vendemos al 10")))
`,
      prueba: `
def prueba(p):
    bueno = p.firma(p.florentino, b"Renovamos al 7")
    falso = p.firma(p.mou, b"Vendemos al 7")
    assert p.vale(bueno), "Ahora rechaza también los contratos de Florentino."
    assert not p.vale(falso), "El de Mou sigue colando. La clave con la que compruebas venía en su propio sobre."
    assert not p.vale({**bueno, "contrato": b"Vendemos al 7"}), "He cambiado el contrato después de firmarlo y lo ha dado por bueno."
    assert not p.vale({**falso, "clave": p.DE_FLORENTINO}), "Mou ha puesto en el sobre la clave de Florentino, con su propia firma, y ha colado. Hay que comprobar la firma con esa clave."
`,
    },
    cambios: [['from_public_bytes(sobre["clave"])', "from_public_bytes(DE_FLORENTINO)"]],
    pistas: [
      "El programa contesta a «¿encaja la firma con esta clave?». ¿Y de dónde sale la clave?",
      "La clave viene dentro del sobre, y el sobre lo ha hecho Mou.",
      "Ya tienes una clave de la que te fías, y no te la ha dado Mou: `DE_FLORENTINO`.",
    ],
    final: [
      "Una firma que encaja solo dice que la hizo quien tiene esa clave. Si la clave te la da la misma persona que manda el mensaje, no has comprobado nada.",
      "Aquí se arregla porque Florentino la dio en mano. Con miles de personas no puedes ir una por una, y para eso están los certificados: alguien de quien ya te fías firma «esta clave es de Florentino».",
    ],
  },
  {
    id: "el-escudo-se-ve",
    titulo: "El escudo se ve",
    dificultad: 2,
    familia: "cifrado",
    tema: "algoritmos",
    minutos: 12,
    gancho: "AES-256, clave al azar, y el dibujo se reconoce igual.",
    historia: "El programa cifra un dibujo con AES-256 y luego pinta el resultado, un signo por bloque. A los bloques que se repiten les pone siempre el mismo signo, y a los demás, uno cualquiera. Debería salir ruido.",
    encargo: "Cambia `cifra` y `descifra` para que del dibujo no quede rastro.",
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
        assert vuelve == claro, "Ahora \`descifra\` no devuelve lo que se cifró. Cambia las dos a la vez, y manda el nonce junto al mensaje."
    uno, dos = p.cifra(b"#" * 1600), p.cifra(b"#" * 1600)
    bloques = [uno[i:i + 16] for i in range(0, 1600, 16)]
    assert len(set(bloques)) == len(bloques), "Bloques iguales siguen saliendo iguales, así que el dibujo se ve."
    assert sum(a == b for a, b in zip(uno, dos)) < 400, "El dibujo ya no se ve, pero cifrar dos veces lo mismo da lo mismo. El nonce, o el IV, tiene que ser nuevo cada vez."
`,
    },
    cambios: [
      ["from cryptography.hazmat.primitives.ciphers import Cipher, algorithms, modes", "from cryptography.hazmat.primitives.ciphers.aead import AESGCM"],
      ["    aes = Cipher(algorithms.AES(CLAVE), modes.ECB()).encryptor()\n    return aes.update(datos) + aes.finalize()", "    nonce = os.urandom(12)\n    return nonce + AESGCM(CLAVE).encrypt(nonce, datos, None)"],
      ["    aes = Cipher(algorithms.AES(CLAVE), modes.ECB()).decryptor()\n    return aes.update(datos) + aes.finalize()", "    return AESGCM(CLAVE).decrypt(datos[:12], datos[12:], None)"],
    ],
    pistas: [
      "AES solo sabe cifrar 16 bytes. Para algo más largo hay que decidir cómo se encadenan los bloques, y eso es el modo.",
      "ECB cifra cada bloque por su cuenta: a bloque igual, resultado igual. Necesitas un modo que lleve un nonce o un IV.",
      "Lo más cómodo es `AESGCM`, de `cryptography.hazmat.primitives.ciphers.aead`: `AESGCM(CLAVE).encrypt(nonce, datos, None)`.",
    ],
    final: [
      "El algoritmo era bueno y la clave también. Fallaba el modo, que es lo que casi nadie mira cuando lee «cifrado con AES-256».",
      "Piensa en una base de datos con el campo «baja médica: sí o no» cifrado en ECB. No sabes qué pone, pero ves quién tiene lo mismo que quién.",
    ],
  },
  {
    id: "entradas-para-la-final",
    titulo: "Entradas para la final",
    dificultad: 2,
    familia: "cifrado",
    tema: "algoritmos",
    minutos: 12,
    gancho: "Doce letras al azar. Mou las adivina en medio segundo.",
    historia: "Cada entrada lleva un código de doce letras, y quien lo enseña, pasa. Probarlos todos es imposible: hay más de un trillón. Mou no los prueba todos. Solo sabe que compraste hace menos de una hora.",
    encargo: "Arregla `nuevo_codigo` para que Mou se quede fuera. Los códigos tienen que seguir teniendo doce letras.",
    python: {
      codigo: `# Quien enseña el código, entra al estadio.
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
    assert codigos[0] != codigos[1], "Los códigos se siguen pudiendo repetir: \`random\` parte de una semilla, y con la misma semilla sale siempre lo mismo."
    muchos = {p.nuevo_codigo() for _ in range(500)}
    assert len(muchos) == 500, "He pedido 500 códigos y hay repetidos."
    assert all(len(c) >= 12 for c in muchos), "Los códigos tienen que tener doce letras."
`,
    },
    cambios: [
      ["import random\n", "import random\nimport secrets\n"],
      ['    random.seed(int(time.time()))\n    return "".join(random.choice(LETRAS) for _ in range(12))', '    return "".join(secrets.choice(LETRAS) for _ in range(12))'],
    ],
    pistas: [
      "¿Cuántas semillas distintas hay en una hora?",
      "Quitar `random.seed` no basta. `random` está hecho para juegos y simulaciones, y viendo unos cuantos resultados se pueden calcular los siguientes.",
      "Python trae `secrets`, que pide el azar al sistema operativo. Tiene un `choice` igual que el de `random`.",
    ],
    final: [
      "Da igual lo largo que sea el código: si sale de una semilla que solo tiene 3600 valores, hay 3600 códigos.",
      "Con las claves pasa lo mismo. En 2008 un cambio en el OpenSSL de Debian dejó el azar en 32.768 posibilidades, y hubo que tirar todas las claves creadas con él en casi dos años.",
    ],
  },
  {
    id: "la-misma-contrasena",
    titulo: "La misma contraseña",
    dificultad: 2,
    familia: "accesos",
    tema: "identidad",
    minutos: 15,
    gancho: "Florentino y Mou se parecen más de lo que creen. Y se nota.",
    historia: "Esta web no guarda contraseñas, guarda su SHA-256. Si le roban la lista, se ve quién usa la misma, y se pueden probar cientos de miles por segundo. Ejecuta el programa y mira las dos cosas.",
    encargo: "Cambia `guarda` y `entra` para que no se vea quién repite y para que probar contraseñas salga caro.",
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
    assert p.entra("hala madrid", a) and p.entra("hala madrid", b), "Con la contraseña buena no se puede entrar."
    try:
        cuela = p.entra("hala atleti", a)
    except Exception as error:
        raise AssertionError(f"Con una contraseña mala, \`entra\` tiene que devolver \`False\`, y ha saltado \`{type(error).__name__}\`.")
    assert not cuela, "Con una contraseña mala también se entra."
    assert a != b, "La misma contraseña se sigue guardando igual dos veces. Le falta una sal distinta para cada persona."
    tarda = []
    for _ in range(3):
        inicio = time.perf_counter()
        p.guarda("prueba")
        tarda.append(time.perf_counter() - inicio)
    assert min(tarda) > 0.005, "Ya no se ve quién repite, pero calcularla sigue siendo rapidísimo. Usa una función lenta a propósito, como Argon2, o ponle más vueltas."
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
      "Son dos problemas. Para que no se vea quién repite hace falta una sal. Para que cueste probar, una función lenta.",
      "Está en `cryptography.hazmat.primitives.kdf.argon2` y se llama `Argon2id`. Para empezar: `iterations=2`, `lanes=1` y `memory_cost=19456`, que son 19 MB.",
      "`derive_phc_encoded` devuelve un texto que ya lleva la sal y los parámetros. En `entra` lo compruebas con `Argon2id.verify_phc_encoded`, que lanza `InvalidKey` si no encaja.",
    ],
    final: [
      "La sal no es secreta: va escrita al lado, entre dos signos de dólar. Sirve para que haya que atacar a cada persona por separado.",
      "Y lo lento es para quien ataca. A ti te da igual esperar una décima al entrar. A quien quiere probar mil millones, no.",
    ],
  },
  {
    id: "el-nombre-esta-bien",
    titulo: "El nombre está bien, ¿no?",
    dificultad: 3,
    familia: "certificados",
    tema: "uso",
    minutos: 20,
    gancho: "Mira el nombre, la fecha y quién lo emite. Y le cuelan uno falso.",
    historia: "Un programa que se conecta a `tienda.example` mira el certificado antes de seguir. Hoy es 1 de marzo de 2027 y solo te fías de `raiz.pem`. Tienes tres certificados: el de la tienda, uno caducado y otro que se ha hecho alguien en su casa.",
    encargo: "Arregla `me_fio` para que devuelva `True` solo con el bueno, y solo para sus webs.",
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
      codigo: `# ¿Me conecto o no me conecto?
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
            raise AssertionError(f"\`me_fio\` tiene que contestar \`True\` o \`False\`, y con \`{archivo}\` ha saltado \`{type(error).__name__}\`.")
    assert fia("tienda.pem", "tienda.example") and fia("tienda.pem", "www.tienda.example"), "Ahora rechaza también el bueno."
    assert not fia("falsa.pem", "tienda.example"), "\`falsa.pem\` sigue colando. Dice que lo ha emitido la raíz, pero eso lo puede escribir cualquiera."
    assert not fia("caducada.pem", "tienda.example"), "\`caducada.pem\` ha colado, y caducó en diciembre de 2026."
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
      "Compara quién dice cada certificado que lo ha emitido: `print(abre(\"falsa.pem\").issuer)`. ¿Ves alguna diferencia?",
      "El emisor es un texto. Lo que no se puede inventar es la firma, y el programa no la mira en ningún sitio.",
      "Puedes añadir `certificado.verify_directly_issued_by(RAIZ)`, que lanza un error si la firma no encaja. O dejarle todo a `cryptography.x509.verification`, que es lo que haría yo.",
    ],
    final: [
      "La CA de casa se llama igual que la buena, porque el nombre lo pone quien crea el certificado. Lo único que las distingue es la clave, y para verlo hay que comprobar la firma.",
      "Podías añadir la comprobación que faltaba. Pero mañana habrá una intermedia, o un certificado que no sirve para webs, y volverás a quedarte corto. Esto ya está hecho y muy probado: `verification` aquí, o `ssl` cuando te conectes de verdad. Úsalo.",
    ],
  },
];

/** La solución que se enseña es solo lo que cambia. */
export const conPython = programas.map(({ cambios, ...reto }) => ({ ...reto, cambios, solucion: cambios.map(([, despues]) => despues.trimEnd()).filter(Boolean).join("\n\n") }));
