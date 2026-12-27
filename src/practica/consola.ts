// La terminal de los laboratorios: un bash escrito en JavaScript (just-bash) cuyo comando `openssl`
// es OpenSSL de verdad. No sabe nada de la página; lo usan el worker y las pruebas.
import { Bash, defineCommand } from "just-bash/browser";
import { lanza, type Disco } from "./motor.ts";
import type { Mesa } from "./laboratorio.ts";

export const CASA = "/home/pki";
const CONFIGURACION = "/usr/local/ssl/openssl.cnf";

/** Archivos de la carpeta personal, con la ruta a partir de ella */
export type Archivos = Record<string, Uint8Array>;

export interface Pantalla {
  /** Pide una línea a quien está delante. `null` es Ctrl+D: no hay más que leer. */
  pregunta(texto: string): Promise<string | null>;
  /** Abre un archivo en el editor. Devuelve el texto nuevo, o `null` si no se guarda. */
  edita(nombre: string, contenido: string): Promise<string | null>;
}

export interface Respuesta {
  texto: string;
  codigo: number;
  /** Falta por escribir parte de la orden: comillas sin cerrar, un `<<FIN` sin su FIN… */
  incompleta?: true;
}

/** Lo que pregunta y añade `openssl req` cuando no se le dice nada, igual que recién instalado. */
const OPENSSL_CNF = `[ req ]
default_bits = 2048
distinguished_name = req_distinguished_name
attributes = req_attributes
x509_extensions = v3_ca
string_mask = utf8only

[ req_distinguished_name ]
countryName = Country Name (2 letter code)
countryName_default = ES
countryName_min = 2
countryName_max = 2
stateOrProvinceName = State or Province Name (full name)
localityName = Locality Name (eg, city)
0.organizationName = Organization Name (eg, company)
organizationalUnitName = Organizational Unit Name (eg, section)
commonName = Common Name (e.g. server FQDN or YOUR name)
commonName_max = 64
emailAddress = Email Address
emailAddress_max = 64

[ req_attributes ]
challengePassword = A challenge password
challengePassword_min = 4
challengePassword_max = 20
unstructuredName = An optional company name

[ v3_ca ]
subjectKeyIdentifier = hash
authorityKeyIdentifier = keyid:always,issuer
basicConstraints = critical,CA:true
`;

const AYUDA = `Esta terminal funciona en tu navegador e incluye OpenSSL y las órdenes básicas de Linux:

  ls, cat, cp, mv, rm, mkdir, cd     para gestionar archivos y carpetas
  echo, grep, sed, head, diff, wc    para trabajar con texto
  nano ARCHIVO                       para editar un archivo
  xxd ARCHIVO                        para ver sus bytes
  openssl help                       para ver las órdenes de OpenSSL
  clear                              para limpiar la pantalla

Flechas arriba y abajo: órdenes anteriores. Tab: completar un nombre.
Ctrl+C: cancelar. Tu trabajo se guarda únicamente en este navegador.
`;

/** Órdenes que necesitan red, que aquí no hay */
function avisoDeRed([orden, ...resto]: string[]) {
  const usaRed = ["s_server", "s_client", "s_time"].includes(orden) || (orden === "ocsp" && resto.some((a) => ["-port", "-url", "-host"].includes(a)));
  return usaRed ? `openssl ${orden}: esta terminal no tiene acceso a la red. Pruébalo en la terminal de tu equipo.\n` : undefined;
}

/** Bash pasa los datos entre órdenes como texto, con un carácter por byte. */
const enBytes = (entrada: unknown) => (entrada === "" ? undefined : Uint8Array.from(entrada as string, (c) => c.charCodeAt(0)));
const enLatin1 = (bytes: Uint8Array) => {
  let texto = "";
  for (const b of bytes) texto += String.fromCharCode(b);
  return texto;
};

export class Consola {
  carpeta = CASA;
  private entorno: Record<string, string> = { HOME: CASA, USER: "pki", LANG: "es_ES.UTF-8" };
  private bash: Bash;
  private binario: WebAssembly.Module;
  private lista: Promise<void>;

  constructor(binario: WebAssembly.Module, pantalla: Pantalla) {
    this.binario = binario;
    const openssl = defineCommand("openssl", async (argumentos, { fs, cwd, stdin }) => {
      const aviso = avisoDeRed(argumentos);
      if (aviso) return { stdout: "", stderr: aviso, exitCode: 1 };

      const antes = await this.disco();
      const entrada = enBytes(stdin);
      const respuestas: string[] = [];
      let cerrada = false;
      for (;;) {
        // OpenSSL no puede esperar a que alguien escriba. Cuando pide una línea que no tiene, se
        // descarta esa ejecución, se pregunta y se repite con las respuestas que haya.
        const disco: Disco = new Map<string, string | Uint8Array>(antes).set(CONFIGURACION, OPENSSL_CNF);
        const conversa = !entrada && !cerrada;
        const r = await lanza(this.binario, {
          argumentos,
          disco,
          carpeta: cwd,
          entrada: entrada ?? (cerrada ? new TextEncoder().encode(respuestas.map((l) => `${l}\n`).join("")) : undefined),
          respuestas: conversa ? respuestas : undefined,
        });
        if (r.pregunta !== undefined) {
          const linea = await pantalla.pregunta(r.pregunta);
          if (linea === null) cerrada = true;
          else respuestas.push(linea);
          continue;
        }
        for (const ruta of antes.keys()) if (!disco.has(ruta)) await fs.rm(ruta, { recursive: true, force: true });
        for (const [ruta, contenido] of disco) {
          await fs.mkdir(ruta.slice(0, ruta.lastIndexOf("/")) || "/", { recursive: true });
          if (!ruta.endsWith("/")) await fs.writeFile(ruta, contenido);
        }
        const pista = /problems? getting password|empty password/i.test(r.errores)
          ? "\nEn esta terminal OpenSSL no puede solicitar la contraseña. Indícala en la orden con -passout pass:TU_CLAVE al crear\nel archivo, o con -passin pass:TU_CLAVE al leerlo.\n"
          : "";
        return { stdout: enLatin1(r.salida), stdoutKind: "bytes", stderr: r.errores + pista, exitCode: r.estado };
      }
    });

    const nano = (nombre: string) =>
      defineCommand(nombre, async ([archivo], { fs, cwd }) => {
        if (!archivo) return { stdout: "", stderr: `Indica el archivo que quieres editar: ${nombre} ARCHIVO\n`, exitCode: 1 };
        const ruta = fs.resolvePath(cwd, archivo);
        const nuevo = await pantalla.edita(archivo, (await fs.exists(ruta)) ? await fs.readFile(ruta) : "");
        if (nuevo !== null) await fs.writeFile(ruta, nuevo);
        return { stdout: "", stderr: "", exitCode: 0 };
      });
    const xxd = defineCommand("xxd", async (argumentos, { fs, cwd, stdin }) => {
      const columnas = argumentos.indexOf("-c");
      const archivo = argumentos.find((a, i) => !a.startsWith("-") && i !== columnas + 1 + (columnas < 0 ? argumentos.length : 0));
      if (archivo && !(await fs.exists(fs.resolvePath(cwd, archivo)))) return { stdout: "", stderr: `xxd: ${archivo}: No such file or directory\n`, exitCode: 2 };
      const bytes = archivo ? await fs.readFileBuffer(fs.resolvePath(cwd, archivo)) : (enBytes(stdin) ?? new Uint8Array());
      if (argumentos.includes("-r")) {
        const cifras = new TextDecoder().decode(bytes).replace(/[^0-9a-f]/gi, "");
        return { stdout: (cifras.match(/../g) ?? []).map((b) => String.fromCharCode(parseInt(b, 16))).join(""), stdoutKind: "bytes", stderr: "", exitCode: 0 };
      }
      const hexadecimal = Array.from(bytes, (b) => b.toString(16).padStart(2, "0"));
      const seguido = argumentos.includes("-p");
      const ancho = columnas >= 0 ? Number(argumentos[columnas + 1]) || bytes.length || 1 : seguido ? 30 : 16;
      let texto = "";
      for (let i = 0; i < bytes.length; i += ancho) {
        const fila = hexadecimal.slice(i, i + ancho).join("");
        const letras = Array.from(bytes.subarray(i, i + ancho), (b) => (b > 31 && b < 127 ? String.fromCharCode(b) : ".")).join("");
        texto += seguido ? `${fila}\n` : `${i.toString(16).padStart(8, "0")}: ${fila.replace(/.{1,4}/g, "$& ").padEnd(41)}${letras}\n`;
      }
      return { stdout: texto, stderr: "", exitCode: 0 };
    });
    const cmp = defineCommand("cmp", async (argumentos, { fs, cwd, stdin }) => {
      const nombres = argumentos.filter((a) => a === "-" || !a.startsWith("-"));
      const callado = argumentos.includes("-s");
      const contenidos: Uint8Array[] = [];
      for (const nombre of nombres.length === 1 ? [...nombres, "-"] : nombres) {
        const ruta = fs.resolvePath(cwd, nombre);
        if (nombre !== "-" && !(await fs.exists(ruta))) return { stdout: "", stderr: callado ? "" : `cmp: ${nombre}: No such file or directory\n`, exitCode: 2 };
        contenidos.push(nombre === "-" ? (enBytes(stdin) ?? new Uint8Array()) : await fs.readFileBuffer(ruta));
      }
      const [a, b] = contenidos;
      let i = 0;
      while (i < a.length && a[i] === b[i]) i++;
      if (i === a.length && i === b.length) return { stdout: "", stderr: "", exitCode: 0 };
      const linea = a.subarray(0, i).filter((c) => c === 10).length + 1;
      const texto = i === a.length || i === b.length ? `cmp: EOF on ${nombres[i === a.length ? 0 : 1]} after byte ${i}\n` : `${nombres.join(" ")} differ: byte ${i + 1}, line ${linea}\n`;
      return { stdout: callado ? "" : texto, stderr: "", exitCode: 1 };
    });
    const ayuda = (nombre: string) => defineCommand(nombre, async () => ({ stdout: AYUDA, stderr: "", exitCode: 0 }));

    this.bash = new Bash({
      cwd: CASA,
      env: this.entorno,
      customCommands: [openssl, xxd, cmp, ...["nano", "vi", "vim"].map(nano), ...["ayuda", "man"].map(ayuda)],
      executionLimits: { maxExecutionTimeMs: 180_000 },
    });
    this.lista = this.bash.fs.mkdir(CASA, { recursive: true });
  }

  private async disco(): Promise<Map<string, Uint8Array>> {
    const { fs } = this.bash;
    const disco = new Map<string, Uint8Array>();
    for (const ruta of fs.getAllPaths()) {
      if (!/^\/(home|tmp)\//.test(ruta)) continue;
      if ((await fs.stat(ruta)).isFile) disco.set(ruta, await fs.readFileBuffer(ruta));
      else disco.set(`${ruta}/`, new Uint8Array());
    }
    return disco;
  }

  async archivos(): Promise<Archivos> {
    const propios = [...(await this.disco())].filter(([ruta]) => ruta.startsWith(`${CASA}/`) && !ruta.endsWith("/"));
    return Object.fromEntries(propios.map(([ruta, contenido]) => [ruta.slice(CASA.length + 1), contenido]));
  }

  async escribe(nombre: string, contenido: string | Uint8Array) {
    const ruta = `${CASA}/${nombre}`;
    await this.bash.fs.mkdir(ruta.slice(0, ruta.lastIndexOf("/")), { recursive: true });
    await this.bash.fs.writeFile(ruta, contenido);
  }

  async borra(nombre: string) {
    await this.bash.fs.rm(`${CASA}/${nombre}`);
  }

  async ejecuta(orden: string): Promise<Respuesta> {
    if (sinTerminar(orden)) return { texto: "", codigo: 0, incompleta: true };
    if (/^\s*help\s*$/.test(orden)) orden = "ayuda"; // bash ya tiene un «help», en inglés y sin OpenSSL
    await this.lista;
    try {
      // Las dos salidas juntas se leen en el orden en que se escribieron. Este bash no lo hace bien con
      // tuberías ni con $(…): los errores entrarían en ellas.
      const junta = !/\||\$\(|`|[<>]\(|2>/.test(orden.replaceAll("||", "")) ? "exec 2>&1; " : "";
      const { stdout, stderr, exitCode, env } = await this.bash.exec(junta + orden, { cwd: this.carpeta, env: this.entorno, rawScript: true });
      if (exitCode === 2 && /unexpected EOF while|got EOF/.test(stderr)) return { texto: "", codigo: 0, incompleta: true };
      this.entorno = env;
      this.carpeta = env.PWD ?? this.carpeta;
      return { texto: stdout + stderr, codigo: exitCode };
    } catch (error) {
      return { texto: `bash: ${error instanceof Error ? error.message : error}\n`, codigo: 1 };
    }
  }

  /** Una copia de los archivos sobre la que comprobar un paso sin tocar los de verdad. */
  async mesa(orden: string, salida: string): Promise<Mesa> {
    const disco = await this.disco();
    return {
      orden,
      salida,
      nombres: [...disco.keys()].filter((ruta) => ruta.startsWith(`${CASA}/`) && !ruta.endsWith("/")).map((ruta) => ruta.slice(CASA.length + 1)),
      texto: (nombre) => {
        const contenido = disco.get(`${CASA}/${nombre}`);
        return contenido && new TextDecoder().decode(contenido);
      },
      openssl: async (...argumentos) => {
        const { estado, texto } = await lanza(this.binario, { argumentos, disco: new Map<string, string | Uint8Array>(disco).set(CONFIGURACION, OPENSSL_CNF), carpeta: CASA, entrada: new Uint8Array() });
        return { bien: estado === 0, texto };
      },
    };
  }
}

/** Bash da por bueno un `<<FIN` sin cerrar, y una barra o una tubería al final piden otra línea. */
function sinTerminar(orden: string) {
  if (/(\\|\||&&)\s*$/.test(orden)) return true;
  const lineas = orden.split("\n");
  return lineas.some((linea, i) => {
    const fin = /<<(-?)\s*(["']?)(\w+)\2/.exec(linea);
    return fin && !linea.includes("<<<") && !lineas.slice(i + 1).some((l) => (fin[1] ? l.trimStart() : l) === fin[3]);
  });
}
