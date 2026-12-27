import type { Laboratorio, Mesa } from "../laboratorio.ts";
import { clave } from "../mira.ts";

const secreto = async (m: Mesa, privada: string, publica: string) => (await m.openssl("pkeyutl", "-derive", "-inkey", privada, "-peerkey", publica)).texto;
const pareja = async (m: Mesa, quien: string) => {
  const k = await clave(m, `${quien}.key`);
  if (!k || m.texto(`${quien}.pub`) === undefined) return;
  if (k.tipo !== "X25519") return `\`${quien}.key\` es ${k.tipo}. Para acordar un secreto aquí hace falta X25519.`;
  return m.texto(`${quien}.pub`)!.trim() === k.publica || `\`${quien}.pub\` no es la pareja de \`${quien}.key\`.`;
};
const crea = (quien: string) => `openssl genpkey -algorithm X25519 -out ${quien}.key; openssl pkey -in ${quien}.key -pubout -out ${quien}.pub`;
const deriva = (privada: string, publica: string, salida: string) => `openssl pkeyutl -derive -inkey ${privada}.key -peerkey ${publica}.pub -out ${salida}`;

export const alguienEnMedio: Laboratorio = {
  id: "alguien-en-medio",
  titulo: "Intercepta un acuerdo de claves",
  remate: "un acuerdo de claves",
  resumen: "Dos partes acuerdan un secreto por radio con Diffie-Hellman. Comprueba qué puede hacer un intermediario y cómo evitarlo.",
  minutos: 15,
  intro: "Un faro y un barco necesitan comunicarse de forma cifrada, pero solo disponen de la radio, que cualquiera puede escuchar. Con Diffie-Hellman cada uno envía su clave pública y los dos calculan el mismo secreto. El barco ya tiene guardada la clave de identidad del faro, `faro-id.pub`.",
  antes: "openssl genpkey -algorithm ED25519 -out faro-id.key; openssl pkey -in faro-id.key -pubout -out faro-id.pub",
  pasos: [
    {
      titulo: "Crea las dos parejas",
      texto: "Crea una pareja X25519 para cada uno: `faro.key` y `faro.pub`, `barco.key` y `barco.pub`. Por la radio solo viajan las públicas.",
      orden: `${crea("faro")}\n${crea("barco")}`,
      partes: [["-algorithm X25519", "Diffie-Hellman con una curva elíptica. No cifra ni firma: solo acuerda secretos"]],
      async comprueba(m) {
        const [faro, barco] = [await pareja(m, "faro"), await pareja(m, "barco")];
        return typeof faro === "string" ? faro : faro && barco;
      },
    },
    {
      titulo: "Calcula el secreto en cada lado",
      texto: "Cada uno combina su clave privada con la pública del otro. Guarda el resultado del faro en `z.faro` y el del barco en `z.barco`, y comprueba que son iguales.",
      orden: `${deriva("faro", "barco", "z.faro")}\n${deriva("barco", "faro", "z.barco")}\ncmp z.faro z.barco && echo "Es el mismo secreto"`,
      partes: [
        ["-derive", "calcula el secreto común"],
        ["-peerkey", "la clave pública que ha llegado por la radio"],
      ],
      async comprueba(m) {
        if (m.texto("z.faro") === undefined || m.texto("z.barco") === undefined) return;
        const bueno = await secreto(m, "faro.key", "barco.pub");
        return (m.texto("z.faro") === bueno && m.texto("z.barco") === bueno) || "No es el mismo secreto. Cada lado usa su privada y la pública del otro.";
      },
    },
    {
      titulo: "¿Qué sabe quien solo escucha?",
      texto: "Ha capturado completas las dos claves públicas.",
      opciones: [
        { texto: "Las dos públicas, y con eso no puede calcular el secreto", bien: true, porque: "Hace falta al menos una de las privadas, y obtenerla a partir de la pública es un problema que ningún ordenador convencional puede resolver en un tiempo razonable." },
        { texto: "El secreto: basta con sumar las dos claves públicas", porque: "Combinar las dos públicas da otro punto de la curva, que no es el secreto." },
        { texto: "Nada, porque las claves públicas viajan cifradas", porque: "Todavía no hay nada con que cifrarlas. Se envían sin cifrar, y eso no supone un riesgo." },
      ],
    },
    {
      titulo: "Convierte el secreto en una clave",
      texto: "El secreto no se utiliza directamente: se procesa con una función de derivación. Con HKDF, obtén de `z.faro` una clave de 32 bytes para `faro a barco`.",
      orden: 'openssl kdf -keylen 32 -kdfopt digest:SHA256 -kdfopt hexkey:$(xxd -p -c 99 z.faro) -kdfopt info:"faro a barco" HKDF',
      partes: [
        ["-keylen 32", "longitud de la clave, en bytes"],
        ["hexkey:…", "el secreto acordado"],
        ['info:"faro a barco"', "para qué es. Con otro texto sale otra clave, así que cada sentido tiene la suya"],
      ],
      comprueba: async (m) => (/HKDF/i.test(m.orden) && /([0-9A-F]{2}:){31}[0-9A-F]{2}/.test(m.salida)) || undefined,
    },
    {
      titulo: "Actúa como intermediario",
      texto: "Ahora eres un atacante, al que llamaremos `niebla`, y puedes modificar los mensajes. Crea tu pareja, `niebla.key` y `niebla.pub`, y sustituye por tu clave pública la que recibe cada parte. Guarda en `z.faro` y `z.barco` los secretos que calculan ahora.",
      orden: `${crea("niebla")}\n${deriva("faro", "niebla", "z.faro")}\n${deriva("barco", "niebla", "z.barco")}\ncmp z.faro z.barco`,
      async comprueba(m) {
        const niebla = await pareja(m, "niebla");
        if (niebla !== true) return niebla;
        const [conFaro, conBarco] = [await secreto(m, "niebla.key", "faro.pub"), await secreto(m, "niebla.key", "barco.pub")];
        if (m.texto("z.faro") === conFaro && m.texto("z.barco") === conBarco) return true;
        return "Ya tienes tu pareja. Ahora el faro y el barco tienen que calcular su secreto con `niebla.pub`, no con la del otro.";
      },
    },
    {
      titulo: "¿Qué ha conseguido el atacante?",
      texto: "El faro y el barco han terminado sin ningún error, pero `z.faro` y `z.barco` ya no son iguales.",
      opciones: [
        { texto: "Comparte un secreto con cada uno: puede leer, cambiar y volver a cifrar todo", bien: true, porque: "No ha roto ninguna clave. Diffie-Hellman acuerda un secreto con quien esté al otro lado, y no dice quién es." },
        { texto: "Nada, porque los secretos son distintos y no se entenderán", porque: "No lo detectan: cada uno se comunica con el atacante, que descifra y vuelve a cifrar los mensajes." },
        { texto: "Ha roto X25519; con una curva más grande no pasaría", porque: "Con cualquier tamaño pasaría lo mismo. No ha resuelto ningún problema matemático." },
      ],
    },
    {
      titulo: "Firma la clave del faro",
      texto: "El faro firma `faro.pub` con su clave de identidad, `faro-id.key`, y envía la firma, `faro.sig`, junto a la clave.",
      orden: "openssl pkeyutl -sign -rawin -inkey faro-id.key -in faro.pub -out faro.sig",
      async comprueba(m) {
        if (m.texto("faro.sig") === undefined) return;
        return (await m.openssl("pkeyutl", "-verify", "-rawin", "-pubin", "-inkey", "faro-id.pub", "-in", "faro.pub", "-sigfile", "faro.sig")).bien || "`faro.sig` no es la firma de `faro.pub` con `faro-id.key`.";
      },
    },
    {
      titulo: "Comprueba lo que llega al barco",
      texto: "El atacante sustituye de nuevo la clave, pero no puede firmarla. Comprueba, con `faro-id.pub`, si `faro.sig` vale para `niebla.pub`.",
      orden: "openssl pkeyutl -verify -rawin -pubin -inkey faro-id.pub -in niebla.pub -sigfile faro.sig",
      comprueba: async (m) => (/niebla\.pub/.test(m.orden) && /Verification Failure/i.test(m.salida)) || undefined,
    },
    {
      titulo: "¿Y si el barco no tuviera faro-id.pub?",
      texto: "La firma ha impedido el ataque porque el barco ya conocía la clave de identidad del faro.",
      opciones: [
        { texto: "Haría falta una entidad de confianza que acredite a quién pertenece esa clave", bien: true, porque: "Es la función de un certificado. En una conexión HTTPS ocurre lo mismo: el servidor firma el acuerdo de claves con la clave de su certificado." },
        { texto: "Bastaría con que el faro la enviara también por la radio", porque: "El atacante enviaría la suya. El problema se traslada un nivel más arriba." },
        { texto: "Nada, el secreto ya va cifrado", porque: "Está cifrado, pero con una clave que comparte el atacante." },
      ],
    },
  ],
};
