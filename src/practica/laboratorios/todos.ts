import type { Laboratorio } from "../laboratorio.ts";
import { adivinaElVoto } from "./adivina-el-voto.ts";
import { alguienEnMedio } from "./alguien-en-medio.ts";
import { caIntermedia } from "./ca-intermedia.ts";
import { cambiaUnMensajeCifrado } from "./cambia-un-mensaje-cifrado.ts";
import { certificadoDeWeb } from "./certificado-de-web.ts";
import { creaTuCA } from "./crea-tu-ca.ts";
import { firmaUnDocumento } from "./firma-un-documento.ts";
import { revocaUnCertificado } from "./revoca-un-certificado.ts";
import { unArchivoParaDos } from "./un-archivo-para-dos.ts";
import { unaDescargaDeFiar } from "./una-descarga-de-fiar.ts";

/** Todos los laboratorios, en el orden en que conviene hacerlos. */
export const laboratorios: Laboratorio[] = [
  firmaUnDocumento,
  cambiaUnMensajeCifrado,
  unArchivoParaDos,
  unaDescargaDeFiar,
  adivinaElVoto,
  alguienEnMedio,
  creaTuCA,
  caIntermedia,
  certificadoDeWeb,
  revocaUnCertificado,
];
