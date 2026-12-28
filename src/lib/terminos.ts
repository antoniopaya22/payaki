import { fileURLToPath } from "node:url";
import { basename } from "node:path";
import type { HastNode, HastPluginDefinition } from "satteri";
import { glosario } from "../data/glosario.ts";

type Trozo = string | { id: string; texto: string };

const buscados = glosario.filter(({ busca }) => busca).map((termino) => ({ ...termino, busca: new RegExp(`(?<![\\p{L}\\p{N}_-])(?:${termino.busca!.source})(?![\\p{L}\\p{N}_])`, "u") }));

/** Parte un texto por la primera aparición de cada término que no esté en `vistos`, y lo apunta. */
export function parte(texto: string, vistos: Set<string>): Trozo[] {
  const trozos: Trozo[] = [];
  for (let resto = texto; ; ) {
    const primero = buscados
      .flatMap(({ id, busca }) => {
        const m = vistos.has(id) ? null : busca.exec(resto);
        return m ? [{ id, en: m.index, texto: m[0] }] : [];
      })
      .sort((a, b) => a.en - b.en || b.texto.length - a.texto.length)[0];
    if (!primero) return resto ? [...trozos, resto] : trozos;
    if (primero.en) trozos.push(resto.slice(0, primero.en));
    trozos.push({ id: primero.id, texto: primero.texto });
    vistos.add(primero.id);
    resto = resto.slice(primero.en + primero.texto.length);
  }
}

/**
 * Enlaza con el glosario la primera vez que aparece cada término en un apartado.
 * No toca los que el propio apartado explica, ni los que van en negrita, porque se están definiendo ahí mismo.
 */
export const terminos = (base: string) => (): HastPluginDefinition => {
  let vistos = new Set<string>();
  return {
    name: "terminos",
    before(_, { fileURL }) {
      const apartado = fileURL && basename(fileURLToPath(fileURL), ".mdx");
      vistos = new Set(glosario.filter((termino) => termino.apartado === apartado).map(({ id }) => id));
    },
    element: {
      filter: ["p", "li"],
      visit(nodo, ctx) {
        // La explicación de una pregunta está oculta hasta que se responde.
        for (let padre: HastNode | undefined = ctx.parent(nodo); padre; padre = ctx.parent(padre)) if ("name" in padre && padre.name === "Pregunta") return;
        let cambia = false;
        const hijos = nodo.children.flatMap((hijo): HastNode[] => {
          if (hijo.type === "element" && hijo.tagName === "strong") parte(ctx.textContent(hijo), vistos);
          if (hijo.type !== "text") return [hijo];
          const trozos = parte(hijo.value, vistos);
          if (trozos.length < 2 && typeof trozos[0] !== "object") return [hijo];
          cambia = true;
          return trozos.map((trozo) =>
            typeof trozo === "string"
              ? { type: "text", value: trozo }
              : { type: "element", tagName: "a", properties: { className: ["termino"], href: `${base}glosario/#${trozo.id}`, "data-termino": trozo.id }, children: [{ type: "text", value: trozo.texto }] },
          );
        });
        if (cambia) ctx.setField(nodo, "children", hijos);
      },
    },
  };
};
