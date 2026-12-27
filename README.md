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
npm test         # casos del ejercicio, comprobados con OpenSSL
npm run build    # genera dist/
```

## Añadir una lección

Crea un archivo `.mdx` en `src/content/lecciones/` con esta cabecera. El nombre del archivo será su
dirección.

```yaml
---
titulo: La cadena de confianza
remate: de confianza # final del título, que se escribe en color
resumen: Una frase que explique qué se aprende.
orden: 1
---
```

Los componentes que se pueden usar dentro están en `src/components/`, y los colores, en
`src/styles/global.css`. La página [Sistema de diseño](https://antoniopaya22.github.io/payaki/diseno/)
los enseña todos.

## El ejercicio de certificados

`src/practica/` crea los casos de «¿Es válido este certificado?»:

- `caso.ts` saca un caso completo de un código de cuatro caracteres.
- `revisa.ts` hace las ocho comprobaciones y explica cada una.
- `openssl.ts` convierte el caso en certificados reales y llama a `openssl verify`. En la web se ejecuta
  con [openssl-wasm](https://github.com/engineeringstuff/openssl-wasm).

Las pruebas exigen que las tres partes coincidan en todas las variantes. Si cambias el generador,
cambiarán los casos de los códigos que ya se hayan compartido.

## Publicación

Cada cambio en `main` se publica solo con `.github/workflows/deploy.yml`. La primera vez hay que
elegir **GitHub Actions** como origen en *Settings → Pages*.
