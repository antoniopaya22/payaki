// La terminal trabaja aparte para no bloquear la página: aquí viven bash, OpenSSL y la corrección.
import { CASA, Consola, type Archivos } from "./consola.ts";
import { descargaOpenssl } from "./descarga.ts";
import { esPregunta, prepara } from "./laboratorio.ts";
import { motor } from "./motor.ts";
import { Plano, type Nodo } from "./plano.ts";
import { laboratorios } from "./laboratorios/todos.ts";
import { comoLaboratorio } from "./reto.ts";
import { deTerminal } from "./retos/todos.ts";

export type Peticion =
  /** `archivos` son los guardados. Si no hay, se prepara la carpeta desde el principio. */
  | { tipo: "abre"; laboratorio?: string; archivos?: Archivos; hechos: number[]; plano: boolean }
  | { tipo: "ejecuta"; orden: string }
  /** Respuesta a una pregunta de OpenSSL o al editor. `null` es Ctrl+D o cerrar sin guardar. */
  | { tipo: "contesta"; texto: string | null }
  | { tipo: "escribe"; nombre: string; contenido: string };

export type Aviso =
  | { tipo: "lista"; carpeta: string }
  | { tipo: "respuesta"; texto: string; codigo: number; carpeta: string; incompleta?: true }
  | { tipo: "pregunta"; texto: string }
  | { tipo: "edita"; nombre: string; contenido: string }
  | { tipo: "archivos"; archivos: Archivos }
  | { tipo: "plano"; nodos: Nodo[] }
  /** Pasos recién conseguidos y, si el siguiente está a medias, qué le falta */
  | { tipo: "pasos"; hechos: number[]; pega?: { paso: number; texto: string } }
  | { tipo: "fallo"; texto: string };

const avisa = (aviso: Aviso) => postMessage(aviso);

let contesta: ((texto: string | null) => void) | undefined;
const espera = (aviso: Aviso) =>
  new Promise<string | null>((resuelve) => {
    contesta = resuelve;
    avisa(aviso);
  });

let consola: Consola;
let pasos: (typeof laboratorios)[number]["pasos"] = [];
let hechos = new Set<number>();
let plano: Plano | undefined;

/** Enseña los archivos y, cuando esté, el plano. Si mientras tanto cambian, ese plano ya no vale. */
let turno = 0;
async function ensena() {
  const este = ++turno;
  const archivos = await consola.archivos();
  avisa({ tipo: "archivos", archivos });
  const nodos = await plano?.traza(archivos).catch(() => []);
  if (nodos && este === turno) avisa({ tipo: "plano", nodos });
}

async function abre({ laboratorio: id, archivos, hechos: ya, plano: conPlano }: Extract<Peticion, { tipo: "abre" }>) {
  const binario = await descargaOpenssl();
  if (conPlano) plano = new Plano(motor(binario));
  consola = new Consola(binario, {
    pregunta: (texto) => espera({ tipo: "pregunta", texto }),
    edita: (nombre, contenido) => espera({ tipo: "edita", nombre, contenido }),
  });
  const laboratorio = [...laboratorios, ...deTerminal.map(comoLaboratorio)].find((l) => l.id === id);
  pasos = laboratorio?.pasos ?? [];
  hechos = new Set(ya);
  if (archivos) for (const [nombre, contenido] of Object.entries(archivos)) await consola.escribe(nombre, contenido);
  else if (laboratorio) await prepara(consola, laboratorios, laboratorio);
  void ensena();
  avisa({ tipo: "lista", carpeta: carpeta() });
}

const carpeta = () => (consola.carpeta === CASA || consola.carpeta.startsWith(`${CASA}/`) ? consola.carpeta.replace(CASA, "~") : consola.carpeta);

async function corrige(orden: string, salida: string) {
  const mesa = await consola.mesa(orden, salida);
  const nuevos: number[] = [];
  let pega: { paso: number; texto: string } | undefined;
  for (const [i, paso] of pasos.entries()) {
    if (esPregunta(paso) || hechos.has(i)) continue;
    const veredicto = await paso.comprueba(mesa);
    if (veredicto === true) nuevos.push(i);
    else if (veredicto && !pega) pega = { paso: i, texto: veredicto };
  }
  for (const i of nuevos) hechos.add(i);
  avisa({ tipo: "pasos", hechos: nuevos, pega });
}

addEventListener("message", async ({ data }: MessageEvent<Peticion>) => {
  try {
    if (data.tipo === "contesta") contesta?.(data.texto);
    else if (data.tipo === "abre") await abre(data);
    else if (data.tipo === "escribe") {
      await consola.escribe(data.nombre, data.contenido);
      void ensena();
      await corrige("", "");
    } else {
      const { texto, codigo, incompleta } = await consola.ejecuta(data.orden);
      avisa({ tipo: "respuesta", texto, codigo, carpeta: carpeta(), incompleta });
      if (incompleta) return;
      void ensena();
      await corrige(data.orden, texto);
    }
  } catch (error) {
    avisa({ tipo: "fallo", texto: String(error) });
  }
});
