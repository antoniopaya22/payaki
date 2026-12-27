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

const firmas: Comprobacion = { texto: "Las firmas encajan", detalle: "De la web hasta la raíz, sin huecos", tipo: "valido" };
const confianza: Comprobacion = { texto: "Te fías de la raíz", detalle: "Ya estaba en tu equipo", tipo: "valido" };
const nombre: Comprobacion = { texto: "El nombre coincide", detalle: "Vale para tienda.example", tipo: "valido" };
const plazo: Comprobacion = { texto: "Está en plazo", detalle: "Caduca dentro de 62 días", tipo: "valido" };

/** Un mismo certificado y las formas más comunes de estropearlo, de una en una. */
export const casos: Caso[] = [
  {
    id: "correcto",
    boton: "Todo correcto",
    cadena: [raiz, intermedia, web],
    comprobaciones: [firmas, confianza, nombre, plazo],
    aceptado: true,
    motivo: "Todo cuadra, así que el navegador entra sin decirte nada.",
  },
  {
    id: "caducado",
    boton: "Caducado",
    cadena: [raiz, intermedia, web],
    comprobaciones: [firmas, confianza, nombre, { ...plazo, detalle: "Caducó hace 3 días", tipo: "invalido" }],
    aceptado: false,
    motivo: "La CA solo respondía por él hasta ese día.",
  },
  {
    id: "nombre",
    boton: "Otro nombre",
    cadena: [raiz, intermedia, { ...web, nombre: "blog.example" }],
    comprobaciones: [firmas, confianza, { ...nombre, detalle: "Vale para blog.example, no para tienda.example", tipo: "invalido" }, plazo],
    aceptado: false,
    motivo: "El certificado es bueno, pero es de otra web.",
  },
  {
    id: "raiz",
    boton: "Raíz desconocida",
    cadena: [{ nombre: "CA inventada", nota: "No está en tu equipo", falta: true }, intermedia, web],
    comprobaciones: [firmas, { ...confianza, detalle: "Nadie la ha instalado en tu equipo", tipo: "invalido" }, nombre, plazo],
    aceptado: false,
    motivo: "Las firmas cuadran, pero empiezan en alguien de quien no te fías.",
  },
  {
    id: "intermedia",
    boton: "Sin intermedia",
    cadena: [raiz, { nombre: "CA intermedia", nota: "La web no la ha enviado", falta: true }, web],
    comprobaciones: [
      { ...firmas, detalle: "Falta el certificado de quien firmó el de la web", tipo: "invalido" },
      { ...confianza, detalle: "No se ha podido llegar hasta ella", tipo: "duda" },
      nombre,
      plazo,
    ],
    aceptado: false,
    motivo: "No hay camino hasta la raíz. Algunos navegadores buscan la que falta; muchos programas, no.",
  },
];
