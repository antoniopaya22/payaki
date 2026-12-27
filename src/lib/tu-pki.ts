// Las piezas de la PKI que se van montando en los laboratorios, en el orden en que se consiguen.
export interface Pieza {
  /** El laboratorio en el que se consigue */
  id: string;
  nombre: string;
  /** Cómo se llama en el título del inicio */
  entera: string;
  texto: string;
  /** Fila y columna en el dibujo de la portada, que es de tres por tres */
  sitio: [fila: number, columna: number];
}

export const piezas: Pieza[] = [
  { id: "firma-un-documento", nombre: "Tu clave", entera: "tu clave", texto: "Crearás un par de claves, firmarás un contrato y comprobarás qué ocurre cuando alguien modifica el importe.", sitio: [1, 1] },
  { id: "crea-tu-ca", nombre: "Raíz", entera: "la CA raíz", texto: "Es el origen de la confianza: todos los certificados que emitas dependerán de ella. Crearla lleva unos minutos; protegerla es lo importante.", sitio: [1, 2] },
  { id: "ca-intermedia", nombre: "Intermedia", entera: "la CA intermedia", texto: "La raíz debe guardarse sin conexión y usarse lo mínimo. La intermedia emitirá los certificados en su nombre.", sitio: [2, 2] },
  { id: "certificado-de-web", nombre: "Tu web", entera: "el certificado de tu web", texto: "Lo emitirás con la CA intermedia y comprobarás la cadena completa, como haría un navegador.", sitio: [3, 1] },
  { id: "revoca-un-certificado", nombre: "Revocados", entera: "la lista de revocación", texto: "Si alguien pierde el control de una clave, su certificado debe dejar de aceptarse antes de que caduque.", sitio: [2, 3] },
  { id: "deja-entrar-a-quien-toca", nombre: "Clientes", entera: "el acceso de clientes", texto: "Quien se conecta también puede identificarse con un certificado. Configurarás a quién se permite el acceso, sin contraseñas.", sitio: [3, 2] },
  { id: "un-programa-que-durara", nombre: "Programa", entera: "la firma de tu programa", texto: "El certificado caduca mucho antes de que el programa deje de usarse. Un sello de tiempo mantiene la validez de la firma.", sitio: [3, 3] },
  { id: "renueva-a-tiempo", nombre: "Renovación", entera: "la renovación automática", texto: "Un certificado caducado interrumpe el servicio. Prepararás su renovación para que no dependa de que alguien la recuerde.", sitio: [2, 1] },
  { id: "una-pki-poscuantica", nombre: "Poscuántica", entera: "la raíz poscuántica", texto: "La misma PKI, con algoritmos preparados para resistir a un ordenador cuántico.", sitio: [1, 3] },
];
