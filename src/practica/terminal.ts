// La parte del terminal que vive en la página: teclado, pantalla, archivos y editor.
import type { Archivos } from "./consola.ts";
import { lee, guarda, borra } from "./guardado.ts";
import type { Nodo } from "./plano.ts";
import type { Aviso, Peticion } from "./terminal.worker.ts";

export class TerminalPki extends HTMLElement {
  trabajador?: Worker;
  /** Órdenes escritas antes de que la terminal esté lista, o mientras trabaja */
  cola: string[] = [];
  ocupado = true;
  /** Quién espera texto: OpenSSL, con una pregunta, o nadie */
  preguntando = false;
  archivos: Archivos = {};
  nodos: Nodo[] = [];
  historial: string[] = [];
  posicion = 0;
  carpeta = "~";
  actual = "";

  laboratorio = this.dataset.laboratorio;
  salida = this.querySelector<HTMLElement>("[data-salida]")!;
  pantalla = this.querySelector<HTMLElement>("[data-pantalla]")!;
  entrada = this.querySelector<HTMLTextAreaElement>("#orden")!;
  indicador = this.querySelector<HTMLElement>("[data-indicador]")!;
  editor = this.querySelector("dialog")!;

  connectedCallback() {
    const formulario = this.entrada.form!;
    formulario.addEventListener("submit", (e) => e.preventDefault());
    // Se descarga al usarlo por primera vez, o enseguida si ya había trabajo guardado.
    this.entrada.addEventListener("focus", () => this.arranca(), { once: true });
    if (lee(`archivos:${this.laboratorio ?? "libre"}`)) this.arranca();
    this.entrada.addEventListener("keydown", (e) => this.tecla(e));
    this.pantalla.addEventListener("click", () => {
      if (getSelection()?.isCollapsed) this.entrada.focus({ preventScroll: true });
    });
    this.querySelector("[data-vaciar]")!.addEventListener("click", () => this.vacia());
    this.editor.addEventListener("close", () => this.cierraEditor());
    this.querySelector("[data-panel]")!.addEventListener("click", (e) => {
      const nombre = (e.target as HTMLElement).closest("button")?.dataset.nombre;
      if (nombre && this.archivos[nombre]) this.abreArchivo(nombre);
    });
  }

  /** Pone una orden en la línea sin ejecutarla, para que se lea antes de pulsar Intro. */
  propone(orden: string) {
    this.entrada.value = orden;
    this.entrada.focus();
    this.entrada.scrollIntoView({ block: "nearest" });
  }

  /** Lleva a la terminal, con su cabecera a la vista. */
  enfoca() {
    this.scrollIntoView({ block: "start" });
    this.entrada.focus({ preventScroll: true });
  }

  pide(peticion: Peticion) {
    this.trabajador?.postMessage(peticion);
  }

  arranca() {
    if (this.trabajador) return;
    this.ocupado = true;
    this.avisaDeArchivos("Preparando la terminal…");
    this.trabajador = new Worker(new URL("./terminal.worker.ts", import.meta.url), { type: "module" });
    this.trabajador.addEventListener("message", ({ data }: MessageEvent<Aviso>) => this.recibe(data));
    this.trabajador.addEventListener("error", (e) => this.recibe({ tipo: "fallo", texto: e.message || "no se ha podido cargar" }));
    this.pide({ tipo: "abre", laboratorio: this.laboratorio, archivos: this.guardados(), hechos: this.hechos(), plano: this.dataset.plano !== undefined });
  }

  guardados(): Archivos | undefined {
    const guardado = lee<Record<string, string>>(`archivos:${this.laboratorio ?? "libre"}`);
    return guardado && Object.fromEntries(Object.entries(guardado).map(([n, c]) => [n, Uint8Array.from(atob(c), (b) => b.charCodeAt(0))]));
  }
  hechos = () => lee<number[]>(`laboratorio:${this.laboratorio}`) ?? [];

  recibe(aviso: Aviso) {
    switch (aviso.tipo) {
      case "lista":
        this.carpeta = aviso.carpeta;
        this.libera();
        break;
      case "respuesta":
        if (aviso.incompleta) {
          // Falta una parte: se devuelve lo escrito, en una línea nueva, para seguir.
          this.salida.lastElementChild?.remove();
          this.entrada.value = `${this.actual}\n`;
        } else {
          this.carpeta = aviso.carpeta;
          // «clear» llega como una secuencia de control; los colores no se usan.
          const limpia = aviso.texto.lastIndexOf("\x1b[2J");
          if (limpia >= 0) this.salida.replaceChildren();
          this.escribe(aviso.texto.slice(Math.max(0, limpia)).replace(/\x1b\[[0-9;]*[A-Za-z]/g, ""));
        }
        this.libera();
        break;
      case "pregunta":
        this.escribe(aviso.texto.replace(/\n?([^\n]*)$/, ""));
        this.preguntando = true;
        this.ocupado = false;
        this.indicador.textContent = /[^\n]*$/.exec(aviso.texto)![0] || ">";
        this.baja();
        break;
      case "edita":
        this.abreEditor(aviso.nombre, aviso.contenido, true);
        break;
      case "archivos":
        this.archivos = aviso.archivos;
        this.pintaArchivos();
        break;
      case "plano":
        this.nodos = aviso.nodos;
        this.pintaArchivos();
        break;
      case "pasos":
        this.dispatchEvent(new CustomEvent("pasos", { detail: aviso }));
        break;
      case "fallo":
        console.warn(aviso.texto);
        this.escribe("La terminal no ha podido arrancar en este navegador. Comprueba la conexión y recarga la página.");
        this.trabajador?.terminate();
        this.trabajador = undefined;
        this.ocupado = false;
    }
  }

  libera() {
    this.ocupado = false;
    this.preguntando = false;
    this.indicador.textContent = `${this.carpeta} $`;
    this.baja();
    const siguiente = this.cola.shift();
    if (siguiente !== undefined) this.ejecuta(siguiente);
  }

  escribe(texto: string, clase = "") {
    if (!texto) return;
    const linea = document.createElement("div");
    linea.className = clase;
    linea.textContent = texto.replace(/\n$/, "");
    this.salida.append(linea);
    while (this.salida.childElementCount > 400) this.salida.firstElementChild!.remove();
    this.baja();
  }
  baja = () => (this.pantalla.scrollTop = this.pantalla.scrollHeight);

  ejecuta(orden: string) {
    this.arranca();
    if (this.ocupado) {
      this.cola.push(orden);
      return;
    }
    this.escribe(`${this.indicador.textContent} ${orden}`, "text-lima");
    if (this.preguntando) {
      this.preguntando = false;
      this.ocupado = true;
      this.pide({ tipo: "contesta", texto: orden });
      return;
    }
    if (!orden.trim()) return;
    this.actual = orden;
    if (this.historial.at(-1) !== orden) this.historial.push(orden);
    this.posicion = this.historial.length;
    this.ocupado = true;
    this.pide({ tipo: "ejecuta", orden });
  }

  tecla(e: KeyboardEvent) {
    const { entrada } = this;
    const enBlanco = entrada.selectionStart === entrada.selectionEnd;
    const antes = entrada.value.slice(0, entrada.selectionStart);
    if (e.isComposing) return;
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      const orden = entrada.value;
      entrada.value = "";
      this.ejecuta(orden);
    } else if (e.key === "Tab" && !e.shiftKey && this.completa(antes)) {
      e.preventDefault();
    } else if (e.key === "ArrowUp" && !antes.includes("\n") && this.posicion > 0) {
      e.preventDefault();
      entrada.value = this.historial[--this.posicion];
    } else if (e.key === "ArrowDown" && !entrada.value.slice(entrada.selectionEnd).includes("\n") && this.posicion < this.historial.length) {
      e.preventDefault();
      entrada.value = this.historial[++this.posicion] ?? "";
    } else if (e.ctrlKey && e.key === "c" && enBlanco) {
      e.preventDefault();
      this.cancela();
    } else if (e.ctrlKey && e.key === "d" && this.preguntando && !entrada.value) {
      e.preventDefault();
      this.preguntando = false;
      this.ocupado = true;
      this.pide({ tipo: "contesta", texto: null });
    } else if (e.ctrlKey && e.key === "l") {
      e.preventDefault();
      this.salida.replaceChildren();
    }
  }

  /** Completa el nombre de archivo que se está escribiendo. Devuelve si ha cambiado algo. */
  completa(antes: string) {
    const trozo = /[^\s'"=]*$/.exec(antes)![0];
    if (!trozo) return false;
    const opciones = Object.keys(this.archivos).filter((n) => n.startsWith(trozo));
    if (!opciones.length) return false;
    let comun = opciones[0];
    for (const o of opciones) while (!o.startsWith(comun)) comun = comun.slice(0, -1);
    if (comun === trozo && opciones.length > 1) this.escribe(opciones.join("  "));
    const nuevo = comun.slice(trozo.length) + (opciones.length === 1 ? " " : "");
    if (!nuevo) return opciones.length > 1;
    this.entrada.setRangeText(nuevo, this.entrada.selectionStart, this.entrada.selectionEnd, "end");
    return true;
  }

  /** Ctrl+C. Una orden en marcha no se puede parar desde fuera: se arranca otro terminal. */
  cancela() {
    this.escribe(`${this.indicador.textContent} ${this.entrada.value}^C`, "text-lima");
    this.entrada.value = "";
    this.cola = [];
    if (!this.ocupado && !this.preguntando) return;
    this.reinicia();
  }
  reinicia() {
    this.trabajador?.terminate();
    this.trabajador = undefined;
    this.preguntando = false;
    this.arranca();
  }

  vacia() {
    if (!confirm("Se borrarán los archivos y los pasos hechos de esta terminal. ¿Seguro?")) return;
    borra(`archivos:${this.laboratorio ?? "libre"}`);
    borra(`laboratorio:${this.laboratorio}`);
    this.salida.replaceChildren();
    this.cola = [];
    this.nodos = [];
    this.dispatchEvent(new CustomEvent("vacia"));
    this.reinicia();
  }

  avisaDeArchivos(texto: string) {
    const aviso = this.querySelector<HTMLElement>("[data-sin-archivos]")!;
    aviso.textContent = texto;
    aviso.hidden = !texto;
  }
  pintaArchivos() {
    const nombres = Object.keys(this.archivos).sort((a, b) => a.localeCompare(b, "es"));
    this.avisaDeArchivos(nombres.length ? "" : "No hay archivos.");
    // Los que ya salen en el plano no se repiten debajo.
    const dibujados = new Set<string>();
    const plano = this.querySelector<HTMLElement>("[data-dibujo]")!;
    plano.querySelector("ul")!.replaceChildren(...this.nodos.map((nodo) => this.fila(nodo, dibujados)));
    plano.hidden = !this.nodos.length;
    const sueltos = nombres.filter((nombre) => !dibujados.has(nombre));
    this.querySelector("[data-rotulo]")!.textContent = this.nodos.length ? "Otros archivos" : "Archivos";
    this.querySelector<HTMLElement>("[data-sueltos]")!.hidden = nombres.length > 0 && !sueltos.length;
    this.querySelector("[data-archivos]")!.replaceChildren(...this.fichas(sueltos));
    const enTexto = Object.fromEntries(Object.entries(this.archivos).map(([n, c]) => [n, btoa(Array.from(c, (b) => String.fromCharCode(b)).join(""))]));
    if (!guarda(`archivos:${this.laboratorio ?? "libre"}`, enTexto)) this.escribe("Los archivos superan el espacio disponible en el navegador y se perderán al cerrar la página.");
  }

  fichas = (nombres: string[]) =>
    nombres.map((nombre) => {
      const boton = document.createElement("button");
      Object.assign(boton, { type: "button", textContent: nombre, className: "rounded-full bg-bloque-2 px-3 py-1 letra-codigo pointer-coarse:py-2.5 hover:outline-2 hover:outline-white/35" });
      boton.dataset.nombre = nombre;
      const fila = document.createElement("li");
      fila.append(boton);
      return fila;
    });

  /** Una pieza del plano, con lo que cuelga de ella */
  fila(nodo: Nodo, dibujados: Set<string>): Node {
    const { tipo, nombre, esCA, firma, emisor, conClave, cerrada, archivos, listas, hijos } = nodo;
    const fila = (this.querySelector<HTMLTemplateElement>("[data-molde]")!.content.cloneNode(true) as DocumentFragment).firstElementChild as HTMLElement;
    const uno = (cual: string) => fila.querySelector<HTMLElement>(`[data-${cual}]`)!;
    const que = tipo === "solicitud" ? "solicitud sin firmar" : tipo === "clave" ? "clave sin certificado" : firma === "propia" ? (esCA ? "CA raíz" : "firmado por sí mismo") : esCA ? "CA intermedia" : "certificado";
    uno("nombre").textContent = nombre;
    uno("que").textContent = cerrada ? "clave protegida con contraseña" : `${que}${tipo === "clave" ? "" : conClave ? ", con su clave privada" : ", sin su clave privada"}`;
    uno("candado").classList.add(conClave ? "text-lima" : "text-bloque-2");
    const suyos = [...archivos, ...listas.map(({ archivo }) => archivo)];
    for (const archivo of suyos) dibujados.add(archivo);
    uno("fichas").append(...this.fichas(suyos));
    const notas = [
      firma === "ausente" && `Lo firma «${emisor}», que no está en la carpeta.`,
      firma === "mal" && `Indica que lo firma «${emisor}», pero la firma no corresponde a esa clave.`,
      firma === "sin-permiso" && `Lo firma «${emisor}», que no es una CA. Se rechazará.`,
      ...listas.map(({ revocados }) => `Su lista de revocación incluye ${revocados === 1 ? "1 certificado" : `${revocados || "0"} certificados`}.`),
    ].filter(Boolean);
    uno("nota").textContent = notas.join(" ");
    uno("nota").classList.toggle("text-[#ff9692]", firma === "mal" || firma === "sin-permiso");
    uno("hijos").append(...hijos.map((hijo) => this.fila(hijo, dibujados)));
    return fila;
  }

  abreArchivo(nombre: string) {
    const contenido = this.archivos[nombre];
    const texto = new TextDecoder().decode(contenido);
    const esTexto = !/[\0\ufffd]/.test(texto);
    const hexadecimal = () => Array.from(contenido.slice(0, 2048), (b) => b.toString(16).padStart(2, "0")).join(" ");
    this.abreEditor(nombre, esTexto ? texto : hexadecimal(), esTexto);
  }

  /** Con OpenSSL o bash esperando (`nano`), al cerrar se les contesta; si no, se guarda sin más. */
  abreEditor(nombre: string, contenido: string, editable: boolean) {
    const area = this.editor.querySelector("textarea")!;
    this.editor.querySelector("h2")!.textContent = nombre;
    area.value = contenido;
    area.readOnly = !editable;
    this.editor.querySelector<HTMLElement>("[value=guarda]")!.hidden = !editable;
    const descarga = this.editor.querySelector<HTMLAnchorElement>("[data-descarga]")!;
    descarga.hidden = !this.archivos[nombre];
    if (this.archivos[nombre]) {
      URL.revokeObjectURL(descarga.href);
      descarga.href = URL.createObjectURL(new Blob([this.archivos[nombre] as BlobPart]));
      descarga.download = nombre.split("/").at(-1)!;
    }
    this.editor.returnValue = "";
    this.editor.showModal();
    area.focus();
    area.setSelectionRange(0, 0);
  }
  cierraEditor() {
    const nombre = this.editor.querySelector("h2")!.textContent!;
    const contenido = this.editor.querySelector("textarea")!.value;
    const guardar = this.editor.returnValue === "guarda";
    if (this.ocupado) this.pide({ tipo: "contesta", texto: guardar ? contenido : null });
    else if (guardar) this.pide({ tipo: "escribe", nombre, contenido });
    this.entrada.focus({ preventScroll: true });
  }
}
customElements.define("terminal-pki", TerminalPki);
