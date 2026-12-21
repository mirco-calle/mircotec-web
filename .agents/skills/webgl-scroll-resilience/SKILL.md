---
name: webgl-scroll-resilience
description: >-
  Garantiza que las animaciones 3D sincronizadas al scroll funcionen siempre en localhost preview, producción (Cloudflare Pages) y laptops/móviles reales sin quedar bloqueadas en modo poster ni desfasarse si el usuario hace scroll antes de hidratar.
  Úsala siempre al configurar detectTier, PerformanceGuard, ScrollDirector (GSAP ScrollTrigger) o servidores Astro preview.
---

# WebGL Scroll Resilience (Producción, Preview y Pre-Scroll)

Evita que la escena 3D se quede estática (`data-state="poster"`) o desfasada respecto a las secciones al pasar de desarrollo (`?tier=high`) a `npm run preview` o producción en Cloudflare.

---

## 1. Regla de `ScrollDirector` para Pre-Scroll (`gsap.fromTo`)

**Problema:** si el usuario hace scroll antes de que termine la hidratación asíncrona de Three.js + GLB, `scrollState.progress` ya es `> 0` (ej. `0.22`). Si `ScrollDirector` usa `gsap.to(this.state, { progress: 1 })`, GSAP captura ese valor actual como punto inicial (`from = 0.22`) y comprime todo el recorrido en `[0.22, 1]`, adelantando o congelando los modelos en secciones incorrectas.

**Solución obligatoria (`src/3d/scroll/ScrollDirector.ts`):**
```ts
const tween = gsap.fromTo(
  this.state,
  { progress: 0 },
  {
    progress: 1,
    ease: 'none',
    onUpdate: this.opts.onProgress,
    scrollTrigger: {
      trigger: this.opts.root,
      start: 'top top',
      end: 'bottom top',
      scrub: 0.4,
      invalidateOnRefresh: true,
    },
  },
);

ScrollTrigger.refresh();
if (tween.scrollTrigger) {
  this.state.progress = tween.scrollTrigger.progress;
}
this.opts.onProgress();
```

---

## 2. Detección WebGL2 Resiliente (`probeWebGL2`) sin Falsos `'poster'`

**Problema:** en portátiles Windows/macOS con GPU híbrida, drivers antiguos o aceleración parcial, `canvas.getContext('webgl2', { failIfMajorPerformanceCaveat: true })` puede devolver `null` aunque WebGL2 sí funcione. En `preview` o Cloudflare (donde `?tier=high` está desactivado), el sitio caía silenciosamente a `'poster'` sin animación.

**Solución obligatoria (`src/3d/capability/detectTier.ts`):**
1. Probar primero `webgl2` con `{ failIfMajorPerformanceCaveat: true }` (`'hardware'`).
2. Si falla, probar `webgl2` sin `caveat` (`'software'`):
   - Si no existe (`'none'`, ej. `--disable-3d-apis`), devolver `'poster'`.
   - Si existe por software (`'software'`), degradar a tier `'low'` (`on-demand`, texturas `1024px`) en lugar de apagar las animaciones.
3. Respetar `prefers-reduced-motion: reduce`, `saveData`, `2g/3g` y `<= 2` núcleos / `<= 2 GB` RAM como límites reales hacia `'poster'`.

---

## 3. Sin Bloqueo Permanente en `sessionStorage`

**Problema:** persistir `'poster'` en `sessionStorage` (`3d-tier-cap`) tras un pico puntual de frame time (`> 22 ms` durante compilación de shaders o carga de GLB) dejaba la pestaña de `http://localhost:4321/` o producción bloqueada sin 3D incluso tras recargar.

**Solución obligatoria (`src/3d/scenes/.../session.ts`):**
- `PerformanceGuard` puede degradar en memoria `high -> mid -> low` (`on-demand`) durante la sesión actual.
- **Prohibido** persistir `'poster'` en `sessionStorage` o apagar el `<canvas>` por un pico temporal de FPS.

---

## 4. Servidor `astro preview` en Local y Despliegue en Cloudflare

- **Lockfile de Astro 7:** `astro preview` impide levantar una segunda instancia si otra quedó viva en `4321` (incluso con otro `--port`).
  - Para reemplazar un preview anterior: `npx astro preview --force` (o `npx astro preview stop` antes).
  - En `playwright.config.ts`, usar siempre `--force` en `webServer.command`.
- **Checklist antes de subir a Cloudflare Pages:**
  1. `npm run build` + `npx astro preview --force` y probar en `http://localhost:4321/` **sin** `?tier=...`.
  2. Verificar en consola que `document.querySelector('scene-canvas').dataset.state === 'ready'` tras hacer scroll.
  3. Subir `dist/` (`npx wrangler pages deploy dist --project-name=<proyecto>` o build command `npm run build`, output `dist`, `NODE_VERSION = 22`).
