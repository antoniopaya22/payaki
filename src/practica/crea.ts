export type Hijo = Node | string;

/** Un elemento con sus clases y lo que lleva dentro. */
export const crea = <K extends keyof HTMLElementTagNameMap>(etiqueta: K, clase: string, ...hijos: Hijo[]) => {
  const elemento = document.createElement(etiqueta);
  elemento.className = clase;
  elemento.append(...hijos);
  return elemento;
};
