/** Dirección interna que respeta la carpeta en la que GitHub Pages sirve la web. */
export const ruta = (destino = "") => import.meta.env.BASE_URL + destino;
/** Un tema se enlaza por su número, que es el mismo que el de su presentación. */
export const rutaDeTema = (numero: number) => ruta(`tema/${numero}/`);
