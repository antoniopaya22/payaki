// El simulacro: diez preguntas, media hora y sin apuntes. Aquí se sortean y se corrigen.
import { marca } from "./avance.ts";

export const CUANTAS = 10;
export const MINUTOS = 30;

/** Lo que hace falta saber de una pregunta para sortearla */
export interface Papeleta {
  id: string;
  tema: string;
}
/** Un simulacro empezado, tal como se guarda */
export interface EnMarcha {
  acaba: number;
  ids: string[];
  /** En qué orden salen las respuestas de cada una */
  orden: number[][];
  elegidas: (number | null)[];
}
export interface Hecho {
  cuando: number;
  bien: number;
  de: number;
  /** Temas con algún fallo, y cuántos */
  flojos: Record<string, number>;
}

export const idDe = (texto: string) => marca(texto);

const revuelve = <T>(lista: T[], azar: () => number) => {
  const nueva = [...lista];
  for (let i = nueva.length - 1; i > 0; i--) {
    const j = Math.floor(azar() * (i + 1));
    [nueva[i], nueva[j]] = [nueva[j], nueva[i]];
  }
  return nueva;
};

/** Una por tema como poco, y antes las que no han salido todavía. */
export function sortea(papeletas: Papeleta[], vistas: string[] = [], azar = Math.random): string[] {
  const temas = revuelve([...new Set(papeletas.map(({ tema }) => tema))], azar);
  const nuevasDelante = (tema: string) => {
    const suyas = revuelve(papeletas.filter((p) => p.tema === tema), azar);
    return [...suyas.filter(({ id }) => !vistas.includes(id)), ...suyas.filter(({ id }) => vistas.includes(id))];
  };
  const montones = temas.map(nuevasDelante);
  const elegidas: string[] = [];
  for (let vuelta = 0; elegidas.length < Math.min(CUANTAS, papeletas.length); vuelta++)
    for (const monton of montones) if (monton[vuelta] && elegidas.length < CUANTAS) elegidas.push(monton[vuelta].id);
  return revuelve(elegidas, azar);
}

export const empieza = (ids: string[], ahora = Date.now(), azar = Math.random): EnMarcha => ({
  acaba: ahora + MINUTOS * 60_000,
  ids,
  orden: ids.map(() => revuelve([0, 1, 2, 3], azar)),
  elegidas: ids.map(() => null),
});

/** La respuesta 0 es la buena. Lo que se deja en blanco cuenta como fallo. */
export function corrige({ ids, elegidas }: EnMarcha, temaDe: (id: string) => string, ahora = Date.now()): Hecho {
  const flojos: Record<string, number> = {};
  ids.forEach((id, i) => {
    if (elegidas[i] !== 0) flojos[temaDe(id)] = (flojos[temaDe(id)] ?? 0) + 1;
  });
  return { cuando: ahora, bien: elegidas.filter((e) => e === 0).length, de: ids.length, flojos };
}

/** El tema que más se ha fallado en los últimos simulacros, si ya se nota: uno solo no dice nada. */
export function flojo(hechos: Hecho[]): string | undefined {
  const suma: Record<string, number> = {};
  for (const { flojos } of hechos.slice(-5)) for (const [tema, n] of Object.entries(flojos)) suma[tema] = (suma[tema] ?? 0) + n;
  const [peor, segundo] = Object.entries(suma).sort((a, b) => b[1] - a[1]);
  return peor && peor[1] >= 2 && peor[1] > (segundo?.[1] ?? 0) ? peor[0] : undefined;
}

export const tiempo = (ms: number) => {
  const s = Math.max(0, Math.ceil(ms / 1000));
  return s > 60 ? `${Math.ceil(s / 60)} min` : `${s} s`;
};
