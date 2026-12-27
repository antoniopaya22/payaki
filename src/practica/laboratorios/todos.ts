import type { Laboratorio } from "../laboratorio.ts";
import { caIntermedia } from "./ca-intermedia.ts";
import { certificadoDeWeb } from "./certificado-de-web.ts";
import { creaTuCA } from "./crea-tu-ca.ts";
import { firmaUnDocumento } from "./firma-un-documento.ts";
import { revocaUnCertificado } from "./revoca-un-certificado.ts";

/** Todos los laboratorios, en el orden en que conviene hacerlos. */
export const laboratorios: Laboratorio[] = [firmaUnDocumento, creaTuCA, caIntermedia, certificadoDeWeb, revocaUnCertificado];
