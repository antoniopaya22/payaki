// Ejecuta programas de Python con Pyodide y prueba si están bien arreglados.
import type { loadPyodide } from "pyodide";
import type { PyCallable, PyProxy } from "pyodide/ffi";

export const ARCHIVO = "programa.py";
/** Lo que se enseña de un programa que no para de escribir */
const TOPE = 100_000;

// La traza empieza en el programa de quien estudia: lo de alrededor no le sirve de nada.
const ARNES = `
import contextlib, io, linecache, socket, sys, traceback

def sin_red(*_):
    raise OSError("Desde aquí no se puede salir a la red. En tu equipo, sí.")

socket.socket.connect = sin_red

class Programa:
    def __init__(self, espacio):
        self.__dict__ = espacio
    def __getattr__(self, nombre):
        raise AssertionError(f"No encuentro \`{nombre}\`. No le cambies el nombre, que lo busco así.")

def corre(codigo):
    linecache.cache["${ARCHIVO}"] = (len(codigo), None, codigo.splitlines(keepends=True), "${ARCHIVO}")
    espacio = {"__name__": "__main__"}
    try:
        exec(compile(codigo, "${ARCHIVO}", "exec", dont_inherit=True), espacio)
    except SystemExit:
        pass
    except BaseException as error:
        sys.stdout.flush()
        traza = error.__traceback__
        while traza and traza.tb_frame.f_code.co_filename != "${ARCHIVO}":
            traza = traza.tb_next
        traceback.print_exception(type(error), error, traza)
        espacio = None
    sys.stdout.flush()
    sys.stderr.flush()
    return espacio

def revisa(prueba, espacio):
    pruebas = {}
    exec(prueba, pruebas)
    with contextlib.redirect_stdout(io.StringIO()), contextlib.redirect_stderr(io.StringIO()):
        try:
            pruebas["prueba"](Programa(espacio))
            return ""
        except AssertionError as pega:
            return str(pega) or "No pasa la prueba."
        except Exception as error:
            return f"Al probarlo con otros datos salta un error: \`{type(error).__name__}: {error}\`"

(corre, revisa)
`;

/** Lo que en un navegador no va, y qué hacer. Se busca en la última línea del error. */
const PEGAS: [RegExp, string][] = [
  [/^EOFError/, "Aquí no se puede usar input(). Pon el valor en una variable."],
  [/^ModuleNotFoundError/, "Aquí solo están la biblioteca estándar de Python y cryptography."],
  [/'hashlib' has no attribute '(pbkdf2_hmac|scrypt)'/, "En el navegador, hashlib viene sin eso. Lo tienes en cryptography.hazmat.primitives.kdf."],
  [/is not supported by this backend/, "Esta versión de cryptography no lo trae. Los algoritmos poscuánticos los tienes en la terminal, con OpenSSL."],
];

export interface Encargo {
  codigo: string;
  /** Un programa que define `prueba(p)` y se queja con `assert`. `p` es el programa ya ejecutado. */
  prueba?: string;
}
export interface Corrida {
  /** Si ha llegado al final sin errores */
  acaba: boolean;
  /** Con prueba: `true` si la pasa o, si no, qué falla */
  veredicto?: true | string;
  /** Lo que hay en la carpeta al terminar */
  archivos: Map<string, Uint8Array>;
}

export async function arranca(carga: typeof loadPyodide, carpeta: string, escribe: (texto: string) => void, archivos: Record<string, string> = {}) {
  const py = await carga({ indexURL: carpeta, env: { HOME: "/home/tu", NO_COLOR: "1" } });
  await py.loadPackage("cryptography", { messageCallback() {} });

  let escrito = 0;
  const canal = () => {
    const letras = new TextDecoder();
    return {
      isatty: true,
      write(bytes: Uint8Array) {
        const texto = letras.decode(bytes, { stream: true });
        if (escrito < TOPE) escribe(escrito + texto.length < TOPE ? texto : `${texto.slice(0, TOPE - escrito)}\n… y sigue, pero lo corto aquí.\n`);
        escrito += texto.length;
        return bytes.length;
      },
    };
  };
  let error = "";
  py.setStdin({ stdin: () => null });
  py.setStdout(canal());
  const errores = canal();
  py.setStderr({ ...errores, write: (bytes) => ((error += new TextDecoder().decode(bytes)), errores.write(bytes)) });
  for (const [nombre, contenido] of Object.entries(archivos)) py.FS.writeFile(nombre, contenido);

  const espacio = py.toPy({}) as PyProxy;
  const [corre, revisa] = (py.runPython(ARNES, { globals: espacio }) as PyProxy & { toJs(o: object): PyCallable[] }).toJs({ depth: 1 });

  return function ejecuta({ codigo, prueba }: Encargo): Corrida {
    escrito = 0;
    error = "";
    const programa = corre(codigo) as PyProxy | undefined;
    if (!programa) {
      const ultima = error.trim().split("\n").at(-1)!;
      const pega = PEGAS.find(([como]) => como.test(ultima));
      if (pega) escribe(`\n${pega[1]}\n`);
    }
    const queja = programa && prueba ? (revisa(prueba, programa) as string) : undefined;
    programa?.destroy();
    const { FS } = py;
    const quedan = (FS.readdir(".") as string[]).filter((nombre) => !nombre.startsWith(".") && FS.isFile(FS.stat(nombre).mode));
    return {
      acaba: Boolean(programa),
      veredicto: queja === undefined ? undefined : queja || true,
      archivos: new Map(quedan.map((nombre) => [nombre, FS.readFile(nombre) as Uint8Array])),
    };
  };
}
