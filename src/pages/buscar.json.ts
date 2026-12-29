// Todo lo que se puede encontrar con el buscador. Se descarga al abrirlo por primera vez.
import { render } from "astro:content";
import { glosario } from "../data/glosario";
import { apartadosOrdenados } from "../lib/apartados";
import { herramientas } from "../lib/herramientas";
import { recorrido } from "../lib/recorrido";
import { ruta } from "../lib/rutas";
import type { Hallazgo } from "../practica/busca";

const tipos = { Lee: "Apartado", Terminal: "Laboratorio", Fichas: "Fichas", Cuentas: "Cuentas", Reto: "Reto" };

export async function GET() {
  const temas = await recorrido();
  const paradas = temas.flatMap(({ paradas }) => paradas);
  const titulares = await Promise.all(
    (await apartadosOrdenados()).map(async (apartado) =>
      (await render(apartado)).headings.filter(({ depth }) => depth === 2).map(({ slug, text }) => ({ tipo: "Apartado", titulo: text, texto: `En «${apartado.data.titulo}»`, destino: ruta(`temas/${apartado.id}/#${slug}`) })),
    ),
  );
  const todo: Hallazgo[] = [
    ...glosario.map(({ id, nombre, definicion }) => ({ tipo: "Glosario", titulo: nombre, texto: definicion, destino: ruta(`glosario/#${id}`) })),
    ...temas.map(({ numero, titulo, resumen, destino }) => ({ tipo: "Tema", titulo: `Tema ${numero}. ${titulo}`, texto: resumen, destino })),
    ...paradas.map(({ tipo, titulo, resumen, destino }) => ({ tipo: tipos[tipo], titulo, texto: resumen, destino })),
    ...herramientas.map(({ titulo, texto, destino }) => ({ tipo: "Herramienta", titulo, texto, destino: ruta(destino) })),
    { tipo: "Herramienta", titulo: "Tu avance", texto: "Lo que llevas hecho, y cómo llevártelo a otro equipo.", destino: ruta("avance/") },
    ...titulares.flat(),
  ];
  return new Response(JSON.stringify(todo));
}
