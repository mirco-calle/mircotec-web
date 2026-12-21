# MircoTec Web

Sitio estático en **Astro** (`output: 'static'`, cero frameworks UI) preparado para animaciones 3D creadas en **Blender** y sincronizadas al scroll con **Three.js + GSAP ScrollTrigger + Lenis**.

## Entradas del flujo

1. Coloca tu logo de marca en `src/assets/brand/logo.webp` y actualiza `src/styles/tokens.css` con la paleta exacta del logo (WCAG 2.2 AA).
2. Coloca tus modelos animados exportados desde Blender en `assets/blender/*.glb`.
3. Actualiza `src/config/site.ts` con los capítulos y datos reales.

## Comandos principales

```bash
npm run dev           # Servidor de desarrollo
npm run build         # Build estático en dist/
npm run preview       # Preview local (con --force para Astro 7)
npm run check         # Verificación de tipos Astro/TypeScript
npm run glb:optimize  # Limpia y optimiza assets/blender/*.glb -> public/models/
npm run glb:types     # Genera src/3d/generated/models.ts
npm run glb:verify    # Valida tamaño, tris, cámaras y nombres
npm run qa:static     # check + build
```
