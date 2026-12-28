import type { Tipo } from "../components/Estado.astro";

interface Eslabon {
  nombre: string;
  nota: string;
  falta?: boolean;
}
interface Comprobacion {
  texto: string;
  detalle: string;
  tipo: Tipo;
}
export interface Caso {
  id: string;
  boton: string;
  cadena: [raiz: Eslabon, intermedia: Eslabon, web: Eslabon];
  comprobaciones: Comprobacion[];
  aceptado: boolean;
  motivo: string;
}

const raiz = { nombre: "CA raíz", nota: "Ya está en tu equipo" };
const intermedia = { nombre: "CA intermedia", nota: "Firmada por la raíz" };
const web = { nombre: "tienda.example", nota: "Firmado por la intermedia" };

const firmas: Comprobacion = { texto: "Las firmas son correctas", detalle: "De la web a la raíz, sin interrupciones", tipo: "valido" };
const confianza: Comprobacion = { texto: "La raíz es de confianza", detalle: "Ya estaba en tu equipo", tipo: "valido" };
const nombre: Comprobacion = { texto: "El nombre coincide", detalle: "Es válido para tienda.example", tipo: "valido" };
const plazo: Comprobacion = { texto: "Está en plazo", detalle: "Caduca dentro de 62 días", tipo: "valido" };

/** Un mismo certificado y las formas más comunes de estropearlo, de una en una. */
export const casos: Caso[] = [
  {
    id: "correcto",
    boton: "Todo correcto",
    cadena: [raiz, intermedia, web],
    comprobaciones: [firmas, confianza, nombre, plazo],
    aceptado: true,
    motivo: "Todas las comprobaciones son correctas y el navegador establece la conexión sin avisos.",
  },
  {
    id: "caducado",
    boton: "Caducado",
    cadena: [raiz, intermedia, web],
    comprobaciones: [firmas, confianza, nombre, { ...plazo, detalle: "Caducó hace 3 días", tipo: "invalido" }],
    aceptado: false,
    motivo: "La garantía de la CA termina en la fecha de caducidad.",
  },
  {
    id: "nombre",
    boton: "Otro nombre",
    cadena: [raiz, intermedia, { ...web, nombre: "blog.example" }],
    comprobaciones: [firmas, confianza, { ...nombre, detalle: "Es válido para blog.example, no para tienda.example", tipo: "invalido" }, plazo],
    aceptado: false,
    motivo: "El certificado es auténtico, pero corresponde a otra web.",
  },
  {
    id: "raiz",
    boton: "Raíz desconocida",
    cadena: [{ nombre: "CA desconocida", nota: "No está en tu equipo", falta: true }, intermedia, web],
    comprobaciones: [{ ...firmas, detalle: "La de la intermedia no se puede comprobar", tipo: "duda" }, { ...confianza, detalle: "No está instalada en tu equipo", tipo: "invalido" }, nombre, plazo],
    aceptado: false,
    motivo: "La cadena termina en una raíz que no es de confianza, y sin su clave pública no se puede comprobar quién firmó la intermedia.",
  },
  {
    id: "intermedia",
    boton: "Sin intermedia",
    cadena: [raiz, { nombre: "CA intermedia", nota: "La web no la ha enviado", falta: true }, web],
    comprobaciones: [
      { ...firmas, detalle: "Falta el certificado del emisor", tipo: "invalido" },
      { ...confianza, detalle: "No se puede llegar hasta ella", tipo: "duda" },
      nombre,
      plazo,
    ],
    aceptado: false,
    motivo: "No se puede construir la cadena hasta la raíz. Algunos navegadores obtienen la intermedia por su cuenta; otros programas, no.",
  },
];
