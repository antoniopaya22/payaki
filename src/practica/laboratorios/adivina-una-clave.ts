import type { Laboratorio, Mesa } from "../laboratorio.ts";
import { clave } from "../mira.ts";

const palabras = "libro lectura estanteria biblioteca biblioteca2025 biblioteca2026 novela marcapaginas prestamo cuentacuentos";
const prueba = "while read -r frase; do\n";

const cifrada = (m: Mesa, nombre: string) => /ENCRYPTED/.test(m.texto(nombre) ?? "");

export const adivinaUnaClave: Laboratorio = {
  id: "adivina-una-clave",
  titulo: "Recupera una clave privada débil",
  remate: "débil",
  resumen: "Una clave de 256 bits se encuentra en un segundo porque se generó a partir de una frase. Localízala y crea una adecuada.",
  minutos: 12,
  intro: "El conductor de un bibliobús creó su clave a partir de una frase, «para no olvidarla», con `clave-de-frase.sh`. Tienes su clave pública, `bibliobus.pub`, y una lista de palabras, `palabras.txt`.",
  archivos: {
    "palabras.txt": `${palabras.replaceAll(" ", "\n")}\n`,
    "clave-de-frase.sh": `# Convierte una frase en una clave privada Ed25519. No lo hagas nunca con una clave real.
# Uso: bash clave-de-frase.sh FRASE > ARCHIVO
huella=$(printf '%s' "$1" | openssl dgst -sha256 -r | cut -c1-64)
printf '302e020100300506032b657004220420%s' "$huella" | xxd -r -p | openssl pkey -inform DER
`,
  },
  antes: `bash clave-de-frase.sh biblioteca2026 | openssl pkey -pubout -out bibliobus.pub
openssl genpkey -algorithm ED25519 -out t.key
openssl pkcs8 -topk8 -in t.key -passout pass:cuentacuentos -out sede.key
rm t.key`,
  pasos: [
    {
      titulo: "Examina la clave pública",
      texto: "Muestra `bibliobus.pub`. ¿Hay algún indicio de que sea débil?",
      orden: "openssl pkey -pubin -in bibliobus.pub -noout -text",
      comprueba: async (m) => (/ED25519 Public-Key/.test(m.salida) && /bibliobus/.test(m.orden)) || undefined,
    },
    {
      titulo: "Encuentra la frase",
      texto: "No hay ningún indicio: son 32 bytes, como en cualquier otra clave. Prueba cada palabra de la lista: crea su clave y compara la pública con `bibliobus.pub`.",
      orden: `${prueba}  bash clave-de-frase.sh "$frase" | openssl pkey -pubout > prueba.pub
  cmp -s prueba.pub bibliobus.pub && echo "La frase es: $frase"
done < palabras.txt`,
      partes: [
        ["while read -r frase; do … done < palabras.txt", "repite lo mismo con cada línea"],
        ["cmp -s … && echo", "solo escribe si los dos archivos son iguales"],
      ],
      comprueba: async (m) => (/biblioteca2026/.test(m.salida) && !/biblioteca2025/.test(m.salida)) || (await clave(m, "bibliobus.key"))?.publica === m.texto("bibliobus.pub")?.trim() || undefined,
    },
    {
      titulo: "¿Qué ha fallado?",
      texto: "Ed25519 no está roto, y la clave tiene 256 bits.",
      opciones: [
        { texto: "El azar: la clave salió de una frase, y hay pocas frases", bien: true, porque: "La seguridad de una clave depende de lo difícil que sea adivinar cómo se generó. Con una lista de diez palabras hay diez claves posibles, no 2²⁵⁶." },
        { texto: "El tamaño: hacen falta más bits", porque: "Con 4096 bits sacados de la misma frase, habrías tardado casi lo mismo." },
        { texto: "SHA-256, que se puede invertir", porque: "No has invertido nada. Has calculado hacia delante con cada palabra hasta que ha coincidido." },
      ],
    },
    {
      titulo: "Ataca una contraseña",
      texto: "La sede sí creó su clave al azar, pero la guardó con una contraseña en `sede.key`. Prueba con la misma lista.",
      orden: `${prueba}  openssl pkey -in sede.key -passin "pass:$frase" -noout 2>/dev/null && echo "La contraseña es: $frase"
done < palabras.txt`,
      partes: [
        ["-passin \"pass:$frase\"", "la contraseña que se prueba"],
        ["2>/dev/null", "esconde los errores de las que no valen"],
      ],
      comprueba: async (m) => (/cuentacuentos/.test(m.salida) && !/marcapaginas/.test(m.salida)) || undefined,
    },
    {
      titulo: "Genera una clave segura",
      texto: "Crea una clave Ed25519 al azar en `nueva.key` y una contraseña también al azar en `secreto.txt`.",
      orden: "openssl genpkey -algorithm ED25519 -out nueva.key\nopenssl rand -base64 24 > secreto.txt",
      partes: [["rand -base64 24", "24 bytes al azar, escritos con letras: 192 bits"]],
      async comprueba(m) {
        const k = await clave(m, "nueva.key");
        const secreto = m.texto("secreto.txt")?.trim();
        if (!k || secreto === undefined) return;
        if (secreto.length < 20) return "Esa contraseña es corta. Genérala de forma aleatoria: `openssl rand -base64 24`.";
        return !palabras.split(" ").includes(secreto) || "Esa contraseña está en la lista.";
      },
    },
    {
      titulo: "Guárdala cifrada",
      texto: "Cifra `nueva.key` con esa contraseña en `guardada.key`, usando scrypt, y borra la que está sin cifrar.",
      orden: "openssl pkcs8 -topk8 -in nueva.key -scrypt -passout file:secreto.txt -out guardada.key\nrm nueva.key",
      partes: [
        ["-scrypt", "deriva la clave de forma lenta y con un consumo elevado de memoria, lo que encarece cada intento del atacante"],
        ["-passout file:secreto.txt", "lee la contraseña de un archivo, para no dejarla en el historial"],
      ],
      async comprueba(m) {
        if (m.texto("guardada.key") === undefined) return;
        if (!cifrada(m, "guardada.key")) return "`guardada.key` no está cifrada.";
        if (!(await m.openssl("pkey", "-in", "guardada.key", "-passin", "file:secreto.txt", "-noout")).bien) return "`guardada.key` no se abre con la contraseña de `secreto.txt`.";
        if (!/scrypt/i.test((await m.openssl("asn1parse", "-in", "guardada.key")).texto)) return "Está cifrada, pero sin scrypt. Con el método por defecto se pueden probar contraseñas mucho más deprisa.";
        return m.texto("nueva.key") === undefined || "Está bien guardada, pero `nueva.key` sigue ahí, sin cifrar.";
      },
    },
    {
      titulo: "¿Dónde se guarda secreto.txt?",
      texto: "Ahora mismo está en la misma carpeta que `guardada.key`.",
      opciones: [
        { texto: "En otro sitio: un gestor de secretos o un módulo de seguridad", bien: true, porque: "Junto a la clave cifrada no protege nada: quien copie la carpeta se lleva las dos cosas. Lo mejor es que la clave viva en un módulo (HSM) del que no pueda salir en claro." },
        { texto: "En la misma carpeta, porque la clave ya está cifrada", porque: "Equivale a dejar la llave en la cerradura. Quien copie la carpeta tendrá la clave de inmediato." },
        { texto: "En el repositorio, para no perderla", porque: "Los repositorios se copian, se comparten y guardan el historial: borrarla después no la quita." },
      ],
    },
  ],
};
