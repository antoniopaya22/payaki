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
    id: "introduccion",
    titulo: "Introducción a la criptografía",
    resumen: "De los primeros cifrados a los algoritmos actuales: qué protege cada mecanismo y cómo se combinan.",
    laboratorios: [cambiaUnMensajeCifrado, unArchivoParaDos, unaDescargaDeFiar],
  },
  {
    id: "pki",
    titulo: "Infraestructura de clave pública (PKI)",
    resumen: "Quién acredita a quién pertenece una clave, qué contiene un certificado, cómo se valida y cómo se revoca.",
    laboratorios: [creaTuCA, revisaUnaSolicitud, caIntermedia, certificadoDeWeb, revocaUnCertificado, respondeAUnaClaveFiltrada],
  },
  {
    id: "algoritmos",
    titulo: "Algoritmos de criptografía de clave pública",
    resumen: "RSA, curvas elípticas, Diffie-Hellman y ElGamal: cómo funcionan, qué los hace seguros y cuál elegir.",
    laboratorios: [adivinaElVoto, alguienEnMedio],
  },
  {
    id: "protocolos",
    titulo: "Protocolos de autenticación",
    resumen: "Cómo se demuestra una identidad y cómo lo hacen TLS, SSH y Kerberos, mensaje a mensaje.",
    laboratorios: [repiteUnInicioDeSesion, unaConexionSeguraAMano, entraPorSsh, hazDeKerberos],
  },
  {
    id: "firmas",
    titulo: "Firmas digitales",
    resumen: "Crear, verificar y validar una firma, conservar su validez en el tiempo y elegir el algoritmo.",
    laboratorios: [firmaUnDocumento, cincoContratos, unProgramaQueDurara, comparaCuatroFirmas],
  },
  {
    id: "claves",
    titulo: "Gestión de claves",
    resumen: "Generación, distribución, almacenamiento, rotación y revocación: la vida completa de una clave.",
    laboratorios: [adivinaUnaClave, cambiaLaClaveMaestra],
  },
  {
    id: "politicas",
    titulo: "Políticas y prácticas de certificación (CP/CPS)",
    resumen: "Qué se compromete a hacer una CA, cómo se documenta y se audita, y qué normas se aplican.",
    laboratorios: [exigeUnaPolitica, quienCumpleLasNormas, unCertificadoCualificado],
  },
  {
    id: "seguridad",
    titulo: "Seguridad en la infraestructura de clave pública",
    resumen: "Amenazas y vulnerabilidades de una PKI, medidas de protección, auditoría y monitorización.",
    laboratorios: [robanLaClaveDeUnaCA, auditaUnaCA, unCertificadoQueNoPediste],
  },
  {
    id: "integracion",
    titulo: "Integración de PKI en sistemas y aplicaciones",
    resumen: "Planificar una PKI e integrarla en Windows, Linux, servicios web y programas propios.",
    laboratorios: [enQuienConfiaUnEquipo, arreglaUnaWeb, dejaEntrarAQuienToca],
  },
  {
    id: "tendencias",
    titulo: "Retos y tendencias en autenticación y PKI",
    resumen: "Autenticación sin contraseña y basada en el riesgo, automatización, criptografía poscuántica e identidad descentralizada.",
    laboratorios: [unaPasskeyPorDentro, unCodigoDeUnSoloUso, renuevaATiempo, demuestraQueEsTuyo, unaPkiPoscuantica],
  },
];

export const laboratorios = temas.flatMap((tema) => tema.laboratorios);
