/** Dirección interna que respeta la carpeta en la que GitHub Pages sirve la web. */
export const ruta = (destino = "") => import.meta.env.BASE_URL + destino;
