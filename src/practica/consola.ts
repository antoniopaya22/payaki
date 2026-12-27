// El terminal de los laboratorios: un bash escrito en JavaScript (just-bash) cuyo comando `openssl`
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

const AYUDA = `Este terminal vive en tu navegador. Tiene OpenSSL y lo básico de Linux:

  ls, cat, cp, mv, rm, mkdir, cd     para moverte y ver archivos
  echo, grep, sed, head, diff, wc    para trabajar con texto
  nano ARCHIVO                       para editar un archivo
  xxd ARCHIVO                        para ver sus bytes
  openssl help                       para ver qué sabe hacer OpenSSL
  clear                              para limpiar la pantalla

Flechas arriba y abajo: órdenes anteriores. Tab: completar un nombre.
Ctrl+C: cancelar. Lo que hagas se guarda solo en este navegador.
`;

/** Órdenes que necesitan red, que aquí no hay */
function avisoDeRed([orden, ...resto]: string[]) {
  const usaRed = ["s_server", "s_client", "s_time"].includes(orden) || (orden === "ocsp" && resto.some((a) => ["-port", "-url", "-host"].includes(a)));
  return usaRed ? `openssl ${orden}: aquí no hay red, así que no se pueden abrir conexiones. Pruébalo en el terminal de tu equipo.\n` : undefined;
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
        for (const ruta of antes.keys()) if (!disco.has(ruta)) await fs.rm(ruta);
        for (const [ruta, contenido] of disco) {
          await fs.mkdir(ruta.slice(0, ruta.lastIndexOf("/")) || "/", { recursive: true });
          await fs.writeFile(ruta, contenido);
        }
        const pista = /problems? getting password|empty password/i.test(r.errores)
          ? "\nAquí OpenSSL no puede pedirte la contraseña. Dísela en la orden con -passout pass:TU_CLAVE al crear\nel archivo, o con -passin pass:TU_CLAVE al leerlo.\n"
          : "";
        return { stdout: enLatin1(r.salida), stdoutKind: "bytes", stderr: r.errores + pista, exitCode: r.estado };
      }
    });

    const nano = (nombre: string) =>
      defineCommand(nombre, async ([archivo], { fs, cwd }) => {
        if (!archivo) return { stdout: "", stderr: `Di qué archivo quieres editar: ${nombre} ARCHIVO\n`, exitCode: 1 };
        const ruta = fs.resolvePath(cwd, archivo);
        const nuevo = await pantalla.edita(archivo, (await fs.exists(ruta)) ? await fs.readFile(ruta) : "");
        if (nuevo !== null) await fs.writeFile(ruta, nuevo);
        return { stdout: "", stderr: "", exitCode: 0 };
      });
    const xxd = defineCommand("xxd", async (argumentos, { fs, cwd, stdin }) => {
      const archivo = argumentos.find((a) => !a.startsWith("-"));
      if (archivo && !(await fs.exists(fs.resolvePath(cwd, archivo)))) return { stdout: "", stderr: `xxd: ${archivo}: No such file or directory\n`, exitCode: 2 };
      const bytes = archivo ? await fs.readFileBuffer(fs.resolvePath(cwd, archivo)) : (enBytes(stdin) ?? new Uint8Array());
      const hexadecimal = Array.from(bytes, (b) => b.toString(16).padStart(2, "0"));
      const seguido = argumentos.includes("-p");
      const ancho = seguido ? 30 : 16;
      let texto = "";
      for (let i = 0; i < bytes.length; i += ancho) {
        const fila = hexadecimal.slice(i, i + ancho).join("");
        const letras = Array.from(bytes.subarray(i, i + ancho), (b) => (b > 31 && b < 127 ? String.fromCharCode(b) : ".")).join("");
        texto += seguido ? `${fila}\n` : `${i.toString(16).padStart(8, "0")}: ${fila.replace(/.{1,4}/g, "$& ").padEnd(41)}${letras}\n`;
      }
      return { stdout: texto, stderr: "", exitCode: 0 };
    });
    const ayuda = (nombre: string) => defineCommand(nombre, async () => ({ stdout: AYUDA, stderr: "", exitCode: 0 }));

    this.bash = new Bash({
      cwd: CASA,
      env: this.entorno,
      customCommands: [openssl, xxd, ...["nano", "vi", "vim"].map(nano), ...["ayuda", "man"].map(ayuda)],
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
    }
    return disco;
  }

  async archivos(): Promise<Archivos> {
    const propios = [...(await this.disco())].filter(([ruta]) => ruta.startsWith(`${CASA}/`));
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
      const { stdout, stderr, exitCode, env } = await this.bash.exec(orden, { cwd: this.carpeta, env: this.entorno, rawScript: true });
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
