import type { Laboratorio } from "../laboratorio.ts";
import { adivinaElVoto } from "./adivina-el-voto.ts";
import { adivinaUnaClave } from "./adivina-una-clave.ts";
import { alguienEnMedio } from "./alguien-en-medio.ts";
import { arreglaUnaWeb } from "./arregla-una-web.ts";
import { auditaUnaCA } from "./audita-una-ca.ts";
import { caIntermedia } from "./ca-intermedia.ts";
import { cambiaLaClaveMaestra } from "./cambia-la-clave-maestra.ts";
import { cambiaUnMensajeCifrado } from "./cambia-un-mensaje-cifrado.ts";
import { certificadoDeWeb } from "./certificado-de-web.ts";
import { cincoContratos } from "./cinco-contratos.ts";
import { comparaCuatroFirmas } from "./compara-cuatro-firmas.ts";
import { creaTuCA } from "./crea-tu-ca.ts";
import { dejaEntrarAQuienToca } from "./deja-entrar-a-quien-toca.ts";
import { demuestraQueEsTuyo } from "./demuestra-que-es-tuyo.ts";
import { enQuienConfiaUnEquipo } from "./en-quien-confia-un-equipo.ts";
import { entraPorSsh } from "./entra-por-ssh.ts";
import { exigeUnaPolitica } from "./exige-una-politica.ts";
import { firmaUnDocumento } from "./firma-un-documento.ts";
import { hazDeKerberos } from "./haz-de-kerberos.ts";
import { quienCumpleLasNormas } from "./quien-cumple-las-normas.ts";
import { renuevaATiempo } from "./renueva-a-tiempo.ts";
import { repiteUnInicioDeSesion } from "./repite-un-inicio-de-sesion.ts";
import { respondeAUnaClaveFiltrada } from "./responde-a-una-clave-filtrada.ts";
import { revisaUnaSolicitud } from "./revisa-una-solicitud.ts";
import { revocaUnCertificado } from "./revoca-un-certificado.ts";
import { robanLaClaveDeUnaCA } from "./roban-la-clave-de-una-ca.ts";
import { unArchivoParaDos } from "./un-archivo-para-dos.ts";
import { unCertificadoCualificado } from "./un-certificado-cualificado.ts";
import { unCertificadoQueNoPediste } from "./un-certificado-que-no-pediste.ts";
import { unCodigoDeUnSoloUso } from "./un-codigo-de-un-solo-uso.ts";
import { unProgramaQueDurara } from "./un-programa-que-durara.ts";
import { unaConexionSeguraAMano } from "./una-conexion-segura-a-mano.ts";
import { unaDescargaDeFiar } from "./una-descarga-de-fiar.ts";
import { unaPasskeyPorDentro } from "./una-passkey-por-dentro.ts";
import { unaPkiPoscuantica } from "./una-pki-poscuantica.ts";

export interface Tema {
  id: string;
  titulo: string;
  resumen: string;
  laboratorios: Laboratorio[];
}

/** Los temas de toda la web, cada uno con sus laboratorios en el orden en que conviene hacerlos. */
export const temas: Tema[] = [
  {
    id: "mensaje",
    titulo: "Proteger un mensaje",
    resumen: "Que nadie lo lea, que nadie lo cambie y que se sepa quién lo envía.",
    laboratorios: [firmaUnDocumento, cambiaUnMensajeCifrado, unArchivoParaDos, unaDescargaDeFiar],
  },
  {
    id: "algoritmos",
    titulo: "Claves y algoritmos",
    resumen: "Qué hace cada algoritmo, cómo se usa bien y qué pasa cuando falla el azar.",
    laboratorios: [adivinaElVoto, alguienEnMedio, comparaCuatroFirmas, adivinaUnaClave, cambiaLaClaveMaestra],
  },
  {
    id: "certificados",
    titulo: "Certificados y autoridades",
    resumen: "Monta una autoridad de certificación y decide qué firma.",
    laboratorios: [creaTuCA, caIntermedia, certificadoDeWeb, revisaUnaSolicitud],
  },
  {
    id: "incidentes",
    titulo: "Cuando algo sale mal",
    resumen: "Claves robadas, listas que no llegan y certificados que nadie pidió.",
    laboratorios: [revocaUnCertificado, respondeAUnaClaveFiltrada, robanLaClaveDeUnaCA, auditaUnaCA, unCertificadoQueNoPediste],
  },
  {
    id: "uso",
    titulo: "Certificados en uso",
    resumen: "Conexiones seguras, equipos, programas y documentos firmados.",
    laboratorios: [unaConexionSeguraAMano, arreglaUnaWeb, enQuienConfiaUnEquipo, dejaEntrarAQuienToca, cincoContratos, unProgramaQueDurara],
  },
  {
    id: "identidad",
    titulo: "Demostrar quién eres",
    resumen: "Contraseñas, tickets, claves y códigos: qué prueba cada uno.",
    laboratorios: [repiteUnInicioDeSesion, entraPorSsh, hazDeKerberos, unaPasskeyPorDentro, unCodigoDeUnSoloUso],
  },
  {
    id: "normas",
    titulo: "Normas y confianza",
    resumen: "Lo que promete una autoridad, y cómo se comprueba que lo cumple.",
    laboratorios: [exigeUnaPolitica, quienCumpleLasNormas, unCertificadoCualificado],
  },
  {
    id: "futuro",
    titulo: "Lo que viene",
    resumen: "Certificados que se renuevan solos y algoritmos para después de los ordenadores cuánticos.",
    laboratorios: [renuevaATiempo, demuestraQueEsTuyo, unaPkiPoscuantica],
  },
];

export const laboratorios = temas.flatMap((tema) => tema.laboratorios);
