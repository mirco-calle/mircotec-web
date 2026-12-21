---
name: blender-glb-scroll-sections
description: >-
  Flujo completo para sitios web comerciales en Astro con animaciones 3D creadas por el usuario en Blender (.glb en assets/blender/).
  Úsala cuando el usuario entregue modelos .glb pre-animados, un logo como fuente única de estética y/o una web de referencia con secciones 100svh sincronizadas al giro/scroll.
---

# Blender GLB Scroll Sections (`Astro + Three.js Vanilla + GSAP/Lenis`)

Convierte los archivos `.glb` animados en Blender por el usuario, su logo de marca y una referencia de ritmo visual en un sitio estático Astro de alto rendimiento (`100` Lighthouse, `TBT = 0 ms`, `CLS = 0`).

---

## 1. Entradas del Usuario (Contrato de Trabajo)

1. **Modelos animados (`assets/blender/*.glb`):** exportados desde Blender con iluminación horneada y keyframes propios del usuario. **Prohibido** crear objetos 3D ficticios, simulaciones físicas inventadas o rotaciones artificiales si el `.glb` ya trae su animación.
2. **Logo de marca (`src/assets/brand/logo.webp`):** única fuente de verdad estética (fondo, superficies, textos y colores de acento/neón).
3. **Referencia opcional de composición/ritmo:** ej. secciones de altura completa (`100svh` = tamaño del giro), alternancia texto izquierda/derecha y número gigante por capítulo (`01`, `02`, `03`).
4. **Datos de negocio (`src/config/site.ts`):** NAP, WhatsApp, horarios, modalidades, FAQ y formulario.

---

## 2. Arquitectura Visual y Estructura de Secciones

1. **Paleta derivada únicamente del logo (`src/styles/tokens.css`):**
   - Extraer colores base y acentos reales de la imagen del logo manteniendo contraste WCAG 2.2 AA (`≥ 4.5:1` en texto normal, `≥ 3:1` en UI/titulares grandes).
   - No mezclar paletas heredadas ni hardcodear colores fuera de `tokens.css`.
2. **Pantalla 0 — Intro con Logo grande (`#inicio`, `min-height: 100svh; height: 100svh`):**
   - Muestra la imagen grande del logo (`loading="eager"`, `fetchpriority="high"`, elemento LCP inmediato) sobre fondo opaco (`z-index: 3`) con CTA principal accesible sin scroll.
   - Mientras el usuario está en `#inicio` (`progress < 0.08`), todos los objetos 3D permanecen ocultos.
3. **Secciones del recorrido 3D (`Hero` + `01..NN`, cada una `100svh`):**
   - `<div class="experience-band" data-scroll-story>` envuelve el escenario sticky (`position: sticky; top: 0; height: 100svh; margin-bottom: -100svh; z-index: 1; pointer-events: none;`) y las secciones `.story-section` (`z-index: 2`).
   - Al hacer scroll desde `#inicio`, aparece `#hero` con el primer `.glb` animado; luego cada capítulo (`01`, `02`, `03`) alterna posición de texto (`left`/`right`) y número gigante mientras el `.glb` asignado reproduce sus keyframes de Blender sincronizados al scroll (`end: 'bottom top'`).
4. **Secciones comerciales inferiores (`.section--below`):**
   - `Plans`, `LocalTrustFaq`, `ContactCta` y `Footer` tienen `position: relative; z-index: 4; background: var(--bg);` para cubrir limpiamente el escenario 3D al terminar el recorrido.

---

## 3. Pipeline de Optimización y Tipado GLB (`scripts/optimize-models.mjs`)

Nunca servir los `.glb` crudos de `assets/blender/` ni copiar archivos con cámaras o mallas ajenas exportadas por error.

1. **Limpieza automática en memoria con `@gltf-transform/core` + `prune()`:**
   - Eliminar cualquier cámara (`root.listCameras()`) o nodo auxiliar ajeno al modelo (`Cam_*`, `COL_*` residuales, planos de piso `Burst_Floor`, copias estáticas sin uso).
   - Normalizar nombres al patrón estricto `^(SM|INT|COL|ANC|CAM|FX|GRP)_[A-Z][A-Za-z0-9]*(_\d{2})?$` (ej. `GRP_KettlebellScrollRig`, `SM_BalonBurstA_01`) manteniendo intactos los bindings de canales de animación.
2. **Compresión con `@gltf-transform/cli` (`--compress false` para no romper pistas de animación):**
   - Variante `high`: `--texture-compress webp --texture-size 2048 --flatten false --join false --simplify false --instance false --palette false --prune false` → `public/models/<nombre>.v1.glb`.
   - Variante `low`: `--texture-compress webp --texture-size 1024 --simplify true --simplify-ratio 0.75 --simplify-error 0.01` → `public/models/<nombre>.v1.low.glb` (≤ 25 000 tris).
3. **Generación de tipos y gate:**
   - `npm run glb:optimize && npm run glb:types && npm run glb:verify`.
   - Cada modelo validado debe cumplir ≤ 1.5 MB, ≤ 60k tris (`high`) / ≤ 25k tris (`low`), 0 cámaras, 0 luces y nombres válidos.

---

## 4. Motor 3D, Scroll e Hidratación Diferida

1. **Reproducción pura de keyframes (`src/3d/scenes/...`):**
   - Enlazar `assets.animations` con `THREE.AnimationMixer` (`LoopOnce`, `clampWhenFinished = true`, `action.play()`).
   - **Secciones guiadas por scroll:** calcular `[start, end]` real desde `track.times[0]` y `clip.duration` y evaluar con `mixer.setTime(MathUtils.lerp(start, end - 1e-4, clamp01(t)))`.
   - **Secciones disparadas por click/tap (`pointerdown`):** mantener nodos auxiliares ocultos hasta la interacción en esa sección, reiniciar con `action.reset(); action.play();` y avanzar con `mixer.update(dt)` llamando a `onWake()` hasta completar `binding.end`.
   - Mover la cámara suavemente (`MathUtils.damp`) entre paradas predefinidas por sección (`DESKTOP_STOPS` / `MOBILE_STOPS`) para encuadrar cada `.glb` en el lado opuesto al bloque de texto (aplicando las reglas de `webgl-scroll-resilience`).
2. **Carga escalonada y cero bloqueos (TBT):**
   - `scene-canvas.ts` (`data-hydrate="interaction"`): escucha `pointerdown`, `keydown`, `touchstart`, `scroll`, `wheel` (evitar `pointermove` en carga inicial) y espera `afterLoad()` + `idle(220)` antes de hidratar.
   - `session.ts`: carga primero solo el `.glb` del Hero con `await yieldToMain()` entre `fetch`, `GLTFLoader`, `parseAsync`, conversión a `MeshBasicMaterial` y primer `renderOnce()`. Carga los `.glb` de secciones posteriores bajo demanda conforme avanza `scrollState.progress`.
3. **Chunking limpio de `ScrollDirector`:**
   - Separar `ScrollState` y `computeDomProgress` en `src/3d/scroll/progress.ts` (0 dependencias) para evitar `INEFFECTIVE_DYNAMIC_IMPORT` en Vite y mantener el chunk de `GSAP + Lenis` ≤ 50 KB gzip.
4. **Limpieza completa (`dispose()`):**
   - Llamar `mixer.stopAllAction()`, `mixer.uncacheRoot(root)` y `assets.dispose()` en todos los modelos cargados antes de `engine.dispose()`, verificando `geometries === 0` y `textures === 0`.

---

## 5. Harness y Verificación Obligatoria

- **Telemetría Astro desactivada:** incluir `cross-env ASTRO_TELEMETRY_DISABLED=1` en todos los scripts `dev`, `build`, `preview`, `check`, `qa:static`, `build:qa` y en `playwright.config.ts` (`webServer.command`) para evitar fallos `EPERM` en entornos restringidos.
- **Gates obligatorios tras cada cambio:**
  1. `npm run glb:verify`
  2. `npm run qa:static` (`astro check` + `build` + `seo-lint` + `validate-jsonld` + `check-bundle` + `linkinator`)
  3. `npm run qa:lh` (5 corridas móvil + 5 escritorio: Performance/A11y/BP/SEO ≥ 95/100, LCP ≤ 2.0 s, CLS ≤ 0.05, TBT ≤ 150 ms)
  4. `npm run qa:e2e` (incluyendo test E2E de intro logo + animación por sección en scroll, `lowend` CPU 4×, `memory`, `a11y`, `reduced-motion` y `no-webgl`).
