# PayaKI

Web para aprender cómo funcionan los certificados, las firmas digitales y las infraestructuras de
clave pública (PKI). Es un proyecto personal con el que apoyo mis clases; no es material oficial de
ninguna institución.

La web es estática: se publica en GitHub Pages y no tiene servidor, cuentas ni analítica.

## Desarrollo

Requiere Node 22.12 o posterior.

```bash
npm install
npm run dev      # http://localhost:4321
npm run check    # tipos y contenido
npm run build    # genera dist/
```

## Añadir una lección

Crea un archivo `.mdx` en `src/content/lecciones/` con esta cabecera. El nombre del archivo será su
dirección.

```yaml
---
titulo: La cadena de confianza
resumen: Una frase que explique qué se aprende.
orden: 1
---
```

## Publicación

Cada cambio en `main` se publica solo con `.github/workflows/deploy.yml`. La primera vez hay que
elegir **GitHub Actions** como origen en *Settings → Pages*.
