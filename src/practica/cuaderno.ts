// Un programa de Python que se cambia y se ejecuta en la página. En un reto, además, se prueba.
import { defaultKeymap, history, historyKeymap, indentWithTab } from "@codemirror/commands";
import { python } from "@codemirror/lang-python";
import { bracketMatching, HighlightStyle, indentOnInput, indentUnit, syntaxHighlighting } from "@codemirror/language";
import { EditorState } from "@codemirror/state";
import { drawSelection, EditorView, keymap, lineNumbers } from "@codemirror/view";
import { tags } from "@lezer/highlight";
import { crea } from "./crea.ts";
import { borra, guarda, lee } from "./guardado.ts";
import type { Aviso, Peticion } from "./python.worker.ts";

const colores = HighlightStyle.define([
  { tag: [tags.keyword, tags.operatorKeyword, tags.bool, tags.null], color: "#c8f250" },
  { tag: [tags.string, tags.special(tags.string)], color: "#8fe0cc" },
  { tag: tags.comment, color: "#b3cbc4", fontStyle: "italic" },
  { tag: tags.number, color: "#f3c566" },
  { tag: [tags.function(tags.definition(tags.variableName)), tags.definition(tags.className)], fontWeight: "700" },
]);
const aspecto = EditorView.theme(
  {
    "&": { height: "100%", fontSize: "0.875rem" },
    "&.cm-focused": { outline: "none" },
    ".cm-scroller": { fontFamily: "var(--font-mono)", lineHeight: "1.65" },
    ".cm-content": { padding: "1rem 0", caretColor: "var(--lima)" },
    ".cm-line": { padding: "0 1.25rem 0 0.5rem" },
    ".cm-gutters": { backgroundColor: "transparent", border: "none", color: "rgb(255 255 255 / 0.6)", paddingLeft: "0.5rem" },
    ".cm-cursor": { borderLeft: "2px solid var(--lima)" },
    "&.cm-focused > .cm-scroller > .cm-selectionLayer .cm-selectionBackground, .cm-selectionBackground": { background: "rgb(200 242 80 / 0.28)" },
    "&.cm-focused .cm-matchingBracket": { backgroundColor: "rgb(200 242 80 / 0.3)" },
  },
  { dark: true },
);

const PROGRAMA = "programa.py";
const cifra64 = (texto: string) => btoa(Array.from(new TextEncoder().encode(texto), (b) => String.fromCharCode(b)).join(""));
const descifra64 = (base: string) => new TextDecoder().decode(Uint8Array.from(atob(base), (b) => b.charCodeAt(0)));

export class CuadernoPython extends HTMLElement {
  uno = <T extends HTMLElement>(cual: string) => this.querySelector<T>(cual)!;
  reto = this.dataset.reto;
  clave = `archivos:${this.reto ? `reto-${this.reto}` : "python"}`;
  salida = this.uno("[data-salida]");
  boton = this.uno<HTMLButtonElement>("[data-corre]");
  original = this.uno("[data-editor] pre").textContent!;
  editor!: EditorView;
  trabajador?: Worker;
  corriendo = false;
  /** Lo que se ha escrito antes de que se pinte */
  porPintar = "";
  espera = 0;

  connectedCallback() {
    const guardado = lee<Record<string, string>>(this.clave)?.[PROGRAMA];
    this.uno("[data-editor]").replaceChildren();
    this.editor = new EditorView({
      parent: this.uno("[data-editor]"),
      state: this.nuevo(guardado === undefined ? this.original : descifra64(guardado)),
    });
    this.boton.disabled = false;
    this.boton.addEventListener("click", () => (this.corriendo ? this.para() : this.corre()));
    this.uno("[data-vaciar]").addEventListener("click", () => this.vacia());
  }

  nuevo = (doc: string) =>
    EditorState.create({
      doc,
      extensions: [
        lineNumbers(),
        history(),
        drawSelection(),
        indentOnInput(),
        bracketMatching(),
        indentUnit.of("    "),
        python(),
        syntaxHighlighting(colores),
        aspecto,
        keymap.of([{ key: "Mod-Enter", run: () => (this.corre(), true) }, indentWithTab, ...defaultKeymap, ...historyKeymap]),
        EditorView.contentAttributes.of({ "aria-label": `Editor de ${PROGRAMA}`, "aria-describedby": "uso-cuaderno", autocapitalize: "off", spellcheck: "false", tabindex: "0" }),
        EditorView.updateListener.of(({ docChanged }) => {
          if (!docChanged) return;
          // Quien ya está cambiando el programa lo va a ejecutar: que Python vaya cargando.
          this.arranca();
          clearTimeout(this.espera);
          this.espera = window.setTimeout(() => this.guarda(), 400);
        }),
      ],
    });

  codigo = () => this.editor.state.doc.toString();
  guarda = () => guarda(this.clave, { [PROGRAMA]: cifra64(this.codigo()) });
  pide = (peticion: Peticion) => this.trabajador!.postMessage(peticion);

  arranca() {
    if (this.trabajador) return;
    this.trabajador = new Worker(new URL("./python.worker.ts", import.meta.url), { type: "module" });
    this.trabajador.addEventListener("message", ({ data }: MessageEvent<Aviso>) => this.recibe(data));
    this.trabajador.addEventListener("error", (e) => this.recibe({ tipo: "fallo", texto: e.message || "no se ha podido cargar" }));
    this.pide({ tipo: "abre", reto: this.reto });
  }

  corre() {
    if (this.corriendo) return;
    this.arranca();
    this.corriendo = true;
    this.boton.textContent = "Parar";
    this.salida.replaceChildren();
    this.dice(lee("python") ? "Ejecutando…" : "Descargando Python. La primera vez ocupa unos 9 MB; después queda guardado.");
    this.pide({ tipo: "corre", codigo: this.codigo(), prueba: this.codigo().trim() !== this.original.trim() });
  }
  termina(estado: string) {
    this.pinta();
    this.corriendo = false;
    this.boton.textContent = "Ejecutar";
    this.dice(estado);
  }
  /** Python no se puede interrumpir desde fuera: se cierra y la próxima vez se abre otro. */
  para() {
    this.trabajador?.terminate();
    this.trabajador = undefined;
    this.termina("Parado.");
  }

  recibe(aviso: Aviso) {
    if (aviso.tipo === "fallo") {
      console.warn(aviso.texto);
      this.trabajador?.terminate();
      this.trabajador = undefined;
      if (this.corriendo) this.termina("Python no ha podido arrancar en este navegador. Comprueba la conexión e inténtalo de nuevo.");
    } else if (aviso.tipo === "sale") {
      if (!this.porPintar) requestAnimationFrame(() => this.pinta());
      this.porPintar += aviso.texto;
    } else {
      if (!lee("python")) guarda("python", true);
      this.termina(aviso.acaba ? (this.salida.textContent || this.porPintar ? "" : "El programa ha terminado sin mostrar ningún resultado.") : "");
      this.archivos(aviso.archivos);
      if (aviso.veredicto !== undefined) this.dispatchEvent(new CustomEvent("pasos", { detail: aviso.veredicto === true ? { hechos: [0] } : { hechos: [], pega: { texto: aviso.veredicto } } }));
      else this.dispatchEvent(new CustomEvent("pasos", { detail: { hechos: [] } }));
    }
  }

  pinta() {
    if (!this.porPintar) return;
    this.dice("");
    this.salida.append(this.porPintar);
    this.porPintar = "";
    this.salida.scrollTop = this.salida.scrollHeight;
  }
  dice = (texto: string) => (this.uno("[data-estado]").textContent = texto);

  archivos(todos: Map<string, Uint8Array>) {
    this.uno("[data-archivos]").replaceChildren(
      ...[...todos].map(([nombre, bytes]) => {
        const enlace = crea("a", "block rounded-full bg-bloque-2 px-3 py-1 letra-codigo pointer-coarse:py-2.5 hover:outline-2 hover:outline-white/35", nombre);
        enlace.href = URL.createObjectURL(new Blob([bytes as BlobPart]));
        enlace.download = nombre;
        return crea("li", "", enlace);
      }),
    );
    this.uno("[data-carpeta]").hidden = !todos.size;
  }

  vacia() {
    if (!confirm("Se perderán tus cambios y se restaurará el programa original. ¿Quieres continuar?")) return;
    clearTimeout(this.espera);
    borra(this.clave);
    if (this.reto) borra(`laboratorio:reto-${this.reto}`);
    this.trabajador?.terminate();
    this.trabajador = undefined;
    this.salida.replaceChildren();
    this.termina("");
    this.archivos(new Map());
    this.editor.setState(this.nuevo(this.original));
    this.dispatchEvent(new CustomEvent("vacia"));
  }
}
customElements.define("cuaderno-python", CuadernoPython);
