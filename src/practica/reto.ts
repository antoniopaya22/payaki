// Qué es un reto: unos archivos, un problema y nada de pasos. Se acaba escribiendo la respuesta,
// dejando los archivos como toca o arreglando un programa.
import type { Laboratorio, Mesa, Veredicto } from "./laboratorio.ts";

export const familias = { certificados: "Certificados", firmas: "Firmas", cifrado: "Cifrado y claves", accesos: "Accesos" } as const;

export interface Reto {
  id: string;
  titulo: string;
  dificultad: 1 | 2 | 3;
  familia: keyof typeof familias;
  /** El tema del recorrido que remata */
  tema: string;
  minutos: number;
  /** Una frase para la tarjeta */
  gancho: string;
  historia: string;
  encargo: string;
  archivos?: Record<string, string>;
  /** Lo que se ejecuta en la carpeta, sin que se vea, antes de empezar */
  antes?: string;
  /** Si se resuelve contestando */
  respuesta?: { pregunta: string; buenas: string[] };
  /** Si se resuelve dejando los archivos bien */
  comprueba?(mesa: Mesa): Promise<Veredicto>;
  /** Si se resuelve arreglando un programa. `prueba` define `prueba(p)`, que se queja con `assert`. */
  python?: { codigo: string; prueba: string };
  /** De menos a más. Se piden de una en una. */
  pistas: string[];
  solucion: string;
  /** Qué había pasado y con qué hay que quedarse */
  final: string[];
}

/** Con esta forma lo entiende la terminal: un laboratorio con un solo paso, o con ninguno. */
export const comoLaboratorio = ({ id, titulo, gancho, minutos, historia, encargo, archivos, antes, comprueba, solucion }: Reto): Laboratorio => ({
  id: `reto-${id}`,
  titulo,
  remate: titulo,
  resumen: gancho,
  minutos,
  intro: historia,
  archivos,
  antes,
  pasos: comprueba ? [{ titulo, texto: encargo, orden: solucion, comprueba }] : [],
});

/** Sin tildes, mayúsculas, dos puntos ni espacios de más: lo que importa es acertar. */
export const normaliza = (texto: string) =>
  texto
    .normalize("NFD")
    .replace(/[\u0300-\u036f"'`«».,:]/g, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
export const acierta = (reto: Reto, texto: string) => reto.respuesta!.buenas.map(normaliza).includes(normaliza(texto));
