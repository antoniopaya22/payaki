import type { Reto } from "../reto.ts";
import { accesos } from "./accesos.ts";
import { certificados } from "./certificados.ts";
import { cifrado } from "./cifrado.ts";
import { firmas } from "./firmas.ts";

/** Todos los retos, de más fáciles a más difíciles. */
export const retos: Reto[] = [...cifrado, ...firmas, ...certificados, ...accesos].sort((a, b) => a.dificultad - b.dificultad);
