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

Cada práctica tiene que estar en un solo apartado; lo comprueban las pruebas.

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

## Las fichas y las cuentas

- `barajas.ts` tiene las fichas: una situación, la respuesta y su porqué. Las falladas vuelven a salir.
- `cuentas.ts` inventa ejercicios con números pequeños y explica cada solución con los suyos. Las pruebas
  resuelven 300 casos de cada tipo.

## Sin conexión

La web se puede instalar. `sin-conexion/integracion.mjs` escribe `sw.js` al construirla, con la lista de
archivos que se guardan. Las páginas se piden siempre a la red y solo salen del almacén si no hay
conexión; OpenSSL se guarda la primera vez que se usa. En desarrollo está desactivado.

## Publicación

Cada cambio en `main` se publica solo con `.github/workflows/deploy.yml`. La primera vez hay que
elegir **GitHub Actions** como origen en *Settings → Pages*.
