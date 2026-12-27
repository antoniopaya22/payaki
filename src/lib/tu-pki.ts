// Las piezas de la PKI que se van montando en los laboratorios, en el orden en que se consiguen.
export interface Pieza {
  /** El laboratorio en el que se consigue */
  id: string;
  nombre: string;
  /** Acaba la frase «Te falta…» */
  falta: string;
  texto: string;
  /** Fila y columna en el dibujo de la portada, que es de tres por tres */
  sitio: [fila: number, columna: number];
}

export const piezas: Pieza[] = [
  { id: "firma-un-documento", nombre: "Tu clave", falta: "tu primera clave.", texto: "Con ella vas a firmar un contrato, y vas a ver qué pasa si alguien le cambia el precio.", sitio: [1, 1] },
  { id: "crea-tu-ca", nombre: "Raíz", falta: "la raíz.", texto: "Es la que manda: todo lo demás vale porque ella lo dice. Crearla son cinco minutos. Lo difícil es cuidarla veinte años.", sitio: [1, 2] },
  { id: "ca-intermedia", nombre: "Intermedia", falta: "la intermedia.", texto: "Ya tienes una raíz. Ahora toca guardarla y no volver a usarla, y para eso necesitas una CA que firme por ella.", sitio: [2, 2] },
  { id: "certificado-de-web", nombre: "Tu web", falta: "el certificado de tu web.", texto: "La intermedia ya puede firmar. Pues dale trabajo: hay una web que quiere salir con el candado.", sitio: [3, 1] },
  { id: "revoca-un-certificado", nombre: "Anulados", falta: "la lista de anulados.", texto: "Tarde o temprano alguien pierde una clave. Necesitas poder decir que ese certificado ya no vale.", sitio: [2, 3] },
  { id: "deja-entrar-a-quien-toca", nombre: "Clientes", falta: "decidir quién entra.", texto: "Quien se conecta también puede llevar certificado. Con él se entra sin contraseña, siempre que el servidor sepa a quién mirar.", sitio: [3, 2] },
  { id: "un-programa-que-durara", nombre: "Programa", falta: "firmar tu programa.", texto: "El certificado dura un mes y el programa se va a instalar durante años. Eso lo arregla un sello de tiempo.", sitio: [3, 3] },
  { id: "renueva-a-tiempo", nombre: "Renovación", falta: "que se renueve solo.", texto: "Los certificados caducan en domingo. Déjalo preparado para que nadie tenga que acordarse.", sitio: [2, 1] },
  { id: "una-pki-poscuantica", nombre: "Poscuántica", falta: "la raíz poscuántica.", texto: "La misma PKI, con algoritmos que aguanten cuando llegue un ordenador cuántico de los grandes.", sitio: [1, 3] },
];
