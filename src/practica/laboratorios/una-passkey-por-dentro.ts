import type { Laboratorio } from "../laboratorio.ts";

const datos = (reto: string, origen = "banco.example") => `printf '{"type":"webauthn.get","challenge":"%s","origin":"https://${origen}","crossOrigin":false}' "${reto}"`;
const comprueba = (intento: string) => `{ cat ${intento}/autenticador.bin; openssl dgst -sha256 -binary ${intento}/cliente.json; } | openssl dgst -sha256 -verify publica.pem -signature ${intento}/firma.der`;
const intento = (nombre: string, reto: string) => `mkdir ${nombre}
${datos(reto)} > ${nombre}/cliente.json
printf '%s1d00000007' $(printf 'banco.example' | openssl dgst -sha256 -r | cut -c1-64) | xxd -r -p > ${nombre}/autenticador.bin
{ cat ${nombre}/autenticador.bin; openssl dgst -sha256 -binary ${nombre}/cliente.json; } | openssl dgst -sha256 -sign movil.key -out ${nombre}/firma.der`;

export const unaPasskeyPorDentro: Laboratorio = {
  id: "una-passkey-por-dentro",
  titulo: "Analiza una passkey por dentro",
  remate: "por dentro",
  resumen: "Actúa como el servidor de un banco y decide cuál de tres inicios de sesión es válido.",
  minutos: 15,
  intro: "Un cliente de `banco.example` inicia sesión con una passkey: su móvil guarda una clave privada y el banco solo tiene la pública, `publica.pem`. El banco acaba de enviar el reto de `reto.txt`. Han llegado tres respuestas: `a`, `b` y `c`.",
  antes: `openssl genpkey -algorithm EC -pkeyopt ec_paramgen_curve:P-256 -out movil.key
openssl pkey -in movil.key -pubout -out publica.pem
openssl rand -hex 16 > reto.txt
${intento("a", "$(openssl rand -hex 16)")}
${intento("b", "$(cat reto.txt)")}
${intento("c", "$(cat reto.txt)")}
${datos("$(cat reto.txt)", "banco-seguro.example")} > c/cliente.json
rm movil.key`,
  pasos: [
    {
      titulo: "Consulta los datos que guarda el banco",
      texto: "Muestra `publica.pem`. Es el único dato que tiene el banco para reconocer al cliente.",
      orden: "openssl pkey -pubin -in publica.pem -noout -text",
      comprueba: async (m) => (/Public-Key/.test(m.salida) && /publica/.test(m.orden)) || undefined,
    },
    {
      titulo: "Roban la base de datos del banco",
      texto: "El atacante obtiene las claves públicas de todos los clientes.",
      opciones: [
        { texto: "No puede entrar en ninguna cuenta con eso", bien: true, porque: "Una clave pública solo sirve para comprobar. En una base de datos de contraseñas, aunque estén bien protegidas, se pueden descubrir las más débiles." },
        { texto: "Puede entrar en todas", porque: "Para entrar hay que firmar, y la clave privada está en el móvil de cada cliente." },
        { texto: "Tiene las huellas dactilares de los clientes", porque: "La huella o la cara se comprueban dentro del móvil, para desbloquear la clave. Al banco no le llegan nunca." },
      ],
    },
    {
      titulo: "Lee los datos del navegador",
      texto: "Cada respuesta lleva un `cliente.json`. Compara el reto y el origen de las tres con lo que esperas: el reto de `reto.txt` y `https://banco.example`.",
      orden: 'for x in a b c; do echo "$x $(cat $x/cliente.json)"; done\ncat reto.txt',
      partes: [
        ["challenge", "el reto que contesta"],
        ["origin", "la web que lo ha pedido. Lo escribe el navegador, no la página"],
      ],
      comprueba: async (m) => (m.salida.match(/webauthn\.get/g)?.length ?? 0) >= 3 || undefined,
    },
    {
      titulo: "Comprueba las tres firmas",
      texto: "El móvil firma los datos del autenticador seguidos de la huella de `cliente.json`. Comprueba las tres con `publica.pem`.",
      orden: `for x in a b c; do
  echo "$x"
  ${comprueba("$x")}
done`,
      partes: [
        ["{ …; …; } |", "junta los dos trozos, en el orden en que se firmaron"],
        ["autenticador.bin", "la huella del dominio, unas marcas y un contador"],
      ],
      async comprueba(m) {
        const [bien, mal] = [m.salida.match(/Verified OK/g)?.length ?? 0, m.salida.match(/Verification failure/gi)?.length ?? 0];
        if (bien === 2 && mal === 1) return true;
        return bien + mal ? (mal === 3 ? "No vale ninguna. Junta primero `autenticador.bin` y después la huella de `cliente.json` en binario." : "Comprueba las tres en la misma orden.") : undefined;
      },
    },
    {
      titulo: "Decide cuál se acepta",
      texto: "Escribe en `admitida.txt` la letra de la única respuesta que aceptas.",
      orden: "echo b > admitida.txt",
      async comprueba(m) {
        const letra = m.texto("admitida.txt")?.trim().toLowerCase();
        if (letra === undefined) return;
        if (letra === "a") return "La firma de `a` es correcta, pero responde a otro reto. Es una respuesta grabada en otra ocasión.";
        if (letra === "c") return "El origen de `c` es `banco-seguro.example`, y su firma no vale para esos datos.";
        return letra === "b" || "Escribe solo una letra: a, b o c.";
      },
    },
    {
      titulo: "¿A qué web pertenece la clave?",
      texto: "Los primeros 32 bytes de `autenticador.bin` son la huella del dominio. Compruébalo en `b`.",
      orden: "xxd -p -c 99 b/autenticador.bin | cut -c1-64\nprintf 'banco.example' | openssl dgst -sha256 -r",
      partes: [["cut -c1-64", "32 bytes son 64 cifras en hexadecimal"], ["printf", "sin salto de línea al final, que cambiaría la huella"]],
      comprueba: async (m) => /([0-9a-f]{64})[\s\S]*\1/.test(m.salida) || undefined,
    },
    {
      titulo: "El cliente accede a una web falsa",
      texto: "`banco-seguro.example` es una copia idéntica. El cliente no lo advierte y selecciona «Entrar con passkey».",
      opciones: [
        { texto: "No hay consecuencias: el móvil no tiene ninguna clave para esa web", bien: true, porque: "La clave está vinculada a `banco.example`, y lo comprueba el navegador, no el cliente. Es la principal ventaja frente a las contraseñas y los códigos." },
        { texto: "La web falsa reenvía la firma y obtiene acceso", porque: "No llega a haber firma: el navegador solo ofrece las claves del dominio en el que estás." },
        { texto: "Se evita si el cliente comprueba el candado", porque: "La web falsa también tiene candado: cualquiera puede conseguir un certificado para su propio dominio." },
      ],
    },
    {
      titulo: "¿En qué se diferencia de un certificado?",
      texto: "Las dos cosas usan una pareja de claves.",
      opciones: [
        { texto: "No interviene una CA: el banco registró la clave en el alta", bien: true, porque: "La passkey demuestra que es la misma persona que se registró, no su identidad. Un certificado contiene la identidad comprobada por un tercero y es válido ante cualquiera que confíe en él." },
        { texto: "En nada: una passkey es un certificado en el móvil", porque: "No contiene nombre, emisor ni caducidad. Es una clave para una única web." },
        { texto: "La passkey utiliza una contraseña internamente", porque: "No hay ninguna contraseña. El PIN o la huella solo desbloquean la clave en el móvil." },
      ],
    },
  ],
};
