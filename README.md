<img src="public/logo.svg" alt="PayaKI" width="260">

Plataforma web para aprender y practicar PKI: certificados, firmas digitales, TLS y gestión de claves.
Incluye temas explicados, laboratorios con OpenSSL en el navegador, retos y un simulacro de examen. Es un
proyecto personal con el que apoyo mis clases; no es material oficial de ninguna institución.

La web es estática: se publica en GitHub Pages y no tiene servidor, cuentas ni analítica.

## Desarrollo

Requiere Node 22.18 o posterior.

```bash
npm install
npm run dev      # http://localhost:4321
npm run check    # tipos y contenido
npm test         # ejercicios y laboratorios, comprobados con OpenSSL
npm run build    # genera dist/
```

## Añadir un apartado

Crea un archivo `.mdx` en `src/content/apartados/` con esta cabecera. El nombre del archivo será su
dirección.

```yaml
---
titulo: La cadena de confianza
remate: de confianza # final del título, que se escribe en color
resumen: Una frase que explique qué se aprende.
orden: 1 # posición en el recorrido, sin huecos
tema: pki # uno de los de src/practica/laboratorios/todos.ts
practicas: [ca-intermedia, que-campo-miro] # laboratorios, fichas y ejercicios de cálculo
---
```

Los componentes que se pueden usar dentro están en `src/components/`, y los colores, en
`src/styles/global.css`. La página [Sistema de diseño](https://antoniopaya22.github.io/payaki/diseno/)
muestra los principales. Para representar un protocolo mensaje a mensaje se utiliza `Protocolo.astro`, que
indica también qué tiene cada parte y puede incluir varios casos y una pregunta intermedia.

Las cuentas de las figuras interactivas están en `src/practica/figuras.ts`, con sus pruebas. Hay dos figuras que
se pueden reutilizar: `Efectos.astro`, en la que se marcan opciones y se ve qué ocurre en cada situación (los cálculos
están en `src/practica/efectos.ts`), y `Clasifica.astro`, un mapa que se completa al colocar cada cosa en su sitio. La primera vez que
aparece en un texto un término del glosario, se enlaza con su definición. Para que se reconozca uno nuevo,
añádele `busca` en `src/data/glosario.ts`.

En el modo clase, cada figura debe caber entera en la pantalla. Si es larga, ponle `data-ancha`, o `data-dos` y
divide su contenido en dos `data-lado`, que al proyectar se colocan uno junto al otro.

Cada práctica debe estar en un solo apartado y después de la que genera los archivos que necesita. Las
pruebas lo comprueban.

## Los temas

Son diez, en el mismo orden que las presentaciones de clase, y se definen en `src/practica/laboratorios/todos.ts`.
Cada uno tiene una dirección fija por su número (`/tema/3/`), para poder enlazarlo desde una diapositiva.

## El recorrido y el avance

`src/lib/recorrido.ts` reúne los apartados, sus prácticas y los retos en el orden recomendado. A partir de
él se generan la página de temas, el menú lateral y el enlace al paso siguiente. Las piezas de «Tu PKI», en la
portada, están en `src/lib/tu-pki.ts`.

El avance de cada persona se guarda en su navegador (`guardado.ts`) y `avance.ts` lo interpreta. Desde la
página «Tu avance» se puede descargar y llevar a otro equipo. Las fichas falladas vuelven al cabo de 1, 3, 7 y
21 días (`ESPERA`, en `avance.ts`).

## El ejercicio de certificados

`src/practica/` crea los casos de «¿Es válido este certificado?»:

- `caso.ts` genera un caso completo a partir de un código de cuatro caracteres.
- `revisa.ts` hace las ocho comprobaciones y explica cada una.
- `openssl.ts` convierte el caso en certificados reales y llama a `openssl verify`. En la web se ejecuta
  con [openssl-wasm](https://github.com/engineeringstuff/openssl-wasm).

Las pruebas exigen que las tres partes coincidan en todas las variantes. Si cambias el generador,
cambiarán los casos de los códigos que ya se hayan compartido.

## Los laboratorios

Cada laboratorio es un archivo de `src/practica/laboratorios/`, asignado a su tema en
`todos.ts`. Cada paso incluye la orden que lo resuelve y una función que comprueba los archivos y la salida,
no la orden escrita, por lo que se acepta cualquier forma de obtener el resultado. Si hay un error, la función
devuelve la explicación.

La terminal (`consola.ts`) combina [just-bash](https://github.com/vercel-labs/just-bash) y OpenSSL en un
worker. No tiene acceso a la red ni admite contraseñas por teclado. Con `plano: true`, el laboratorio
dibuja en ella quién firma a quién (`plano.ts`). No se activa en los que consisten en averiguarlo.

Las pruebas ejecutan la solución de cada paso y los errores típicos de `pruebas/torpezas.ts`. Al añadir
un laboratorio, añade también los suyos.

## Los retos

Están en `src/practica/retos/`. Un reto plantea un problema sobre unos archivos, sin pasos guiados. Se
resuelve respondiendo a una pregunta o corrigiendo los archivos, y las pistas solo se muestran si se solicitan.
La página no incluye la respuesta, sino su huella.

Las pruebas exigen que la solución funcione, que al abrirlo no esté resuelto y que los errores típicos de
`pruebas/torpezas-en-retos.ts` se expliquen.

### Retos en Python

Los de `retos/python.ts` presentan un programa que funciona, pero tiene un fallo de seguridad. `cambios` es la
corrección y `prueba`, un fragmento de Python que comprueba con `assert` las funciones de la solución.

Python es [Pyodide](https://pyodide.org). `python/integracion.mjs` lo copia en `public/python/` al arrancar, junto con
`cryptography`, que se descarga la primera vez y se verifica con su huella. `src/practica/python.ts` ejecuta el
programa, ajusta los errores para que indiquen la línea correcta y explica las limitaciones del navegador.

## El simulacro

`src/practica/preguntas.ts` tiene las preguntas. La primera respuesta es la correcta, y el orden se cambia al
mostrarlas. Cada una indica el apartado que la explica, que determina su tema. `simulacro.ts` las selecciona (al
menos una por tema, con prioridad para las que no han aparecido) y las corrige. Las pruebas comprueban que todos los
apartados tengan alguna y que la correcta no se pueda deducir por su longitud.

## El lector de certificados

`src/practica/lector.ts` recibe un certificado (PEM, archivo binario, paquete o solicitud), lo analiza con
OpenSSL y explica el resultado: `campos()` describe cada campo, `avisos()` señala los aspectos relevantes y
`cuentaCadena()`, las relaciones de firma. Todo el proceso se realiza en el navegador. Si llega una clave privada, se borra sin leerla.

## Las fichas y los ejercicios de cálculo

- `barajas.ts` contiene las fichas: una situación, su respuesta y la explicación. Las falladas vuelven a
  aparecer y quedan guardadas para el repaso.
- `cuentas.ts` genera ejercicios con números pequeños y explica cada solución con sus valores. Las pruebas
  resuelven 300 casos de cada tipo.

## El modo clase

`src/components/Clase.astro` muestra un apartado figura a figura, a pantalla completa, para proyectarlo. No
requiere preparación: utiliza la cabecera, las figuras (`.figura`) y las tablas del apartado, y ajusta la letra al
mayor tamaño posible en cada una. Se abre con el botón del apartado, desde `/clase/` o con `?clase=0` en la dirección.

## Sin conexión

La web se puede instalar. `sin-conexion/integracion.mjs` escribe `sw.js` al construirla, con la lista de
archivos que se guardan. Las páginas se solicitan siempre a la red y solo se obtienen de la copia guardada si
no hay conexión; OpenSSL y Python se guardan la primera vez que se usan. En desarrollo está desactivado.

## Publicación

Cada cambio en `main` se publica de forma automática con `.github/workflows/deploy.yml`. La primera vez hay que
elegir **GitHub Actions** como origen en *Settings → Pages*.
