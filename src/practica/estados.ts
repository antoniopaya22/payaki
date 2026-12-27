// Pone el estado de cada parada en todo lo que lleve `data-clave`: listas, menú y piezas.
import { estadoDe } from "./avance.ts";

const nombres = { hecho: "hecho", medias: "a medias" };
const pinta = () => {
  for (const parada of document.querySelectorAll<HTMLElement>("[data-clave]")) {
    const estado = estadoDe(parada.dataset.clave!, Number(parada.dataset.total));
    if (estado) parada.dataset.estado = estado;
    else delete parada.dataset.estado;
    const dicho = parada.querySelector("[data-estado-dicho]");
    if (dicho) dicho.textContent = estado ? `, ${nombres[estado]}` : "";
  }
};
pinta();
document.addEventListener("avance", pinta);
// Al volver con el botón de atrás, la página puede salir de la memoria tal como estaba.
addEventListener("pageshow", (e) => e.persisted && pinta());
