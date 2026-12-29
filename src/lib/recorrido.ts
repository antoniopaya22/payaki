// El orden en que se recorre cada tema: un apartado, sus prácticas, el siguiente apartado… y al final los retos.
import type { Parada } from "../practica/avance";
import { temas } from "../practica/laboratorios/todos";
import { retos } from "../practica/retos/todos";
import { apartadosOrdenados } from "./apartados";
import { practica } from "./practicas";
import { ruta, rutaDeTema } from "./rutas";

export interface TemaDelRecorrido {
  id: string;
  numero: number;
  titulo: string;
  resumen: string;
  /** Dirección corta y estable, pensada para enlazarla desde una presentación */
  destino: string;
  paradas: Parada[];
}

/** Despacio, que hay figuras que tocar */
const minutosDeLectura = (texto = "") => Math.max(3, Math.round(texto.split(/\s+/).length / 130));

export const recorrido = async (): Promise<TemaDelRecorrido[]> => {
  const apartados = await apartadosOrdenados();
  return temas.map(({ id, titulo, resumen }, i) => ({
    id,
    numero: i + 1,
    titulo,
    resumen,
    destino: rutaDeTema(i + 1),
    paradas: [
      ...apartados
        .filter(({ data }) => data.tema === id)
        .flatMap(({ id, data, body }) => [
          { id, tipo: "Lee" as const, titulo: data.titulo, resumen: data.resumen, destino: ruta(`temas/${id}/`), minutos: minutosDeLectura(body), clave: `leido:${id}`, total: 1 },
          ...data.practicas.map(practica),
        ]),
      ...retos
        .filter(({ tema }) => tema === id)
        .map(({ id, titulo, gancho, minutos }) => ({ id: `reto-${id}`, tipo: "Reto" as const, titulo, resumen: gancho, destino: ruta(`retos/${id}/`), minutos, clave: `laboratorio:reto-${id}`, total: 1 })),
    ],
  }));
};

/** Dónde cae una página: su tema, su puesto y lo que viene después. */
export const situa = async (destino: string) => {
  const temas = await recorrido();
  const tema = temas.find(({ paradas }) => paradas.some((p) => p.destino === destino));
  if (!tema) return;
  const todas = temas.flatMap(({ paradas }) => paradas);
  const parada = todas.find((p) => p.destino === destino)!;
  return { tema, parada, puesto: tema.paradas.indexOf(parada) + 1, siguiente: todas[todas.indexOf(parada) + 1] };
};
