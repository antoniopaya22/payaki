<img src="public/logo.svg" alt="PayaKI" width="260">

Web para aprender cómo funcionan los certificados, las firmas digitales y las infraestructuras de
clave pública (PKI). Es un proyecto personal con el que apoyo mis clases; no es material oficial de
ninguna institución.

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
tema: certificados # uno de los de src/practica/laboratorios/todos.ts
practicas: [ca-intermedia, que-campo-miro] # laboratorios, fichas y cuentas
---
```

Los componentes que se pueden usar dentro están en `src/components/`, y los colores, en
`src/styles/global.css`. La página [Sistema de diseño](https://antoniopaya22.github.io/payaki/diseno/)
enseña los principales. Para contar un protocolo mensaje a mensaje está `Conversacion.astro`.

Cada práctica tiene que estar en un solo apartado, y detrás de la que le deja los archivos. Lo comprueban
las pruebas.

## El recorrido y el avance

`src/lib/recorrido.ts` junta los apartados, sus prácticas y los retos en el orden en que se hacen. De ahí
salen la página de temas, el menú lateral y lo que toca después de cada cosa. Las piezas de «Tu PKI», en la
portada, están en `src/lib/tu-pki.ts`.

Lo que hace cada persona se guarda en su navegador (`guardado.ts`) y `avance.ts` lo interpreta. Desde la
página «Tu avance» se puede descargar y llevar a otro equipo.

## El ejercicio de certificados

`src/practica/` crea los casos de «¿Es válido este certificado?»:

- `caso.ts` saca un caso completo de un código de cuatro caracteres.
- `revisa.ts` hace las ocho comprobaciones y explica cada una.
- `openssl.ts` convierte el caso en certificados reales y llama a `openssl verify`. En la web se ejecuta
  con [openssl-wasm](https://github.com/engineeringstuff/openssl-wasm).

Las pruebas exigen que las tres partes coincidan en todas las variantes. Si cambias el generador,
cambiarán los casos de los códigos que ya se hayan compartido.

## Los laboratorios

Cada laboratorio es un archivo de `src/practica/laboratorios/`, apuntado en su tema en
`todos.ts`. Un paso lleva la orden que lo resuelve y una función que mira los archivos y la salida, no lo
que se ha escrito: vale cualquier forma de llegar al resultado. Si algo está mal, la función devuelve la
explicación.

La terminal (`consola.ts`) junta [just-bash](https://github.com/vercel-labs/just-bash) y OpenSSL en un
worker. No hay red ni contraseñas por teclado.

Las pruebas ejecutan la solución de cada paso y los errores típicos de `pruebas/torpezas.ts`. Al añadir
un laboratorio, añade también los suyos.

## Los retos

Están en `src/practica/retos/`. Un reto trae unos archivos y un problema, sin pasos. Se resuelve
contestando a una pregunta o dejando los archivos bien, y las pistas solo salen si se piden. La respuesta
no va en la página, va su huella.

Las pruebas exigen que la solución funcione, que al abrirlo no esté resuelto y que los errores típicos de
`pruebas/torpezas-en-retos.ts` se expliquen.

### Los que son en Python

Los de `retos/python.ts` dan un programa que funciona y tiene un fallo de seguridad. `cambios` es el arreglo,
y `prueba` es un trozo de Python que usa las funciones de quien lo resuelve y se queja con `assert`.

Python es [Pyodide](https://pyodide.org). `python/integracion.mjs` lo deja en `public/python/` al arrancar, junto con
`cryptography`, que descarga la primera vez y comprueba con su huella. `src/practica/python.ts` ejecuta el
programa, recorta los errores para que señalen la línea que toca y explica lo que en un navegador no se puede hacer.

## El simulacro

`src/practica/preguntas.ts` tiene las preguntas. La primera respuesta es la buena, y al salir se cambian de orden.
Cada una apunta al apartado donde está explicada, y de ahí sale su tema. `simulacro.ts` las sortea (una por tema
como poco, y antes las que no han salido) y las corrige. Las pruebas vigilan que todos los apartados tengan alguna
y que la buena no se adivine por ser la más larga.

## El lector de certificados

`src/practica/lector.ts` recibe lo que se pegue (PEM, un archivo binario, un paquete o una solicitud), se lo
pasa a OpenSSL y cuenta el resultado: `campos()` va campo por campo, `avisos()` dice en qué fijarse y
`cuentaCadena()`, quién firma a quién. Todo se hace en el navegador. Si llega una clave privada, se borra sin leerla.

## Las fichas y las cuentas

- `barajas.ts` tiene las fichas: una situación, la respuesta y su porqué. Las falladas vuelven a salir y se
  quedan apuntadas para el repaso.
- `cuentas.ts` inventa ejercicios con números pequeños y explica cada solución con los suyos. Las pruebas
  resuelven 300 casos de cada tipo.

## El modo clase

`src/components/Clase.astro` enseña un apartado figura a figura, a pantalla completa, para proyectarlo. No hay que
preparar nada: coge la cabecera, las figuras (`.figura`) y las tablas que ya tenga el apartado, y busca la letra más
grande con la que cabe cada una. Se entra con el botón del apartado, desde `/clase/` o con `?clase=0` en la dirección.

## Sin conexión

La web se puede instalar. `sin-conexion/integracion.mjs` escribe `sw.js` al construirla, con la lista de
archivos que se guardan. Las páginas se piden siempre a la red y solo salen del almacén si no hay
conexión; OpenSSL y Python se guardan la primera vez que se usan. En desarrollo está desactivado.

## Publicación

Cada cambio en `main` se publica solo con `.github/workflows/deploy.yml`. La primera vez hay que
elegir **GitHub Actions** como origen en *Settings → Pages*.
