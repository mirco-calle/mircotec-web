---
name: deferred-canvas-hydration
description: "Carga diferida del canvas 3D en Astro: poster WebP estático como LCP, custom element vanilla que crea el canvas y hace import() dinámico del motor solo tras load + idle, visibilidad o interacción, crossfade tras el primer frame, destrucción limpia al desconectarse y degradación a poster. Actívala al insertar cualquier escena 3D en una página, al integrar el hero 3D, o cuando el canvas afecte LCP, TBT o CLS. NO la uses para el contenido del motor (threejs-vanilla-ts-engine), la detección de gama del dispositivo (webgl-mobile-fallback-adapter) ni para exportar el poster desde Blender (blender-to-glb-pipeline)."
---

## Propósito y alcance

Garantiza que el 3D nunca compita con el contenido crítico: el HTML inicial contiene solo el poster; el canvas, three.js y el GLB llegan después y se retiran limpiamente.

- **Entradas:** URL del GLB versionado, poster WebP renderizado desde `CAM_Start`, modo de hidratación.
- **Salidas:** `src/components/Hero3D.astro`, `src/3d/hydration/scene-canvas.ts` (custom element), `src/3d/scenes/<nombre>/session.ts`, estados `data-state` consumibles por CSS.

## Reglas de ingeniería innegociables

- El poster es un `<img>` dentro del HTML inicial (`loading="eager"`, `fetchpriority="high"`, `decoding="async"`, `width`/`height`, `srcset` 480/768/1280, WebP). Es el único candidato a LCP del hero.
- El contenedor reserva espacio con `aspect-ratio` y `contain: layout paint`. El canvas se superpone con `position: absolute; inset: 0`; nunca empuja el layout.
- Ningún import estático de `three`, `gsap`, `lenis` ni del motor en el JS inicial. Todo entra por `import()` dentro de `hydrate()`.
- Disparadores (el primero que ocurra, siempre después del evento `load`):
  - `visible` (por defecto): `IntersectionObserver` con `rootMargin: '200px'` + `requestIdleCallback({ timeout: 2500 })` (fallback `setTimeout` en Safari).
  - `interaction`: primer `pointerdown`, `keydown`, `touchstart` o `scroll`.
  - Si Lighthouse móvil con 3D activo supera TBT 150 ms o regresa el LCP, cambiar a `interaction`.
- La decisión de tier (`detectTier()`) ocurre antes de importar el motor. Tier `poster` ⇒ no se descarga nada 3D.
- Inicialización partida con `yieldToMain()` entre fases (crear renderer → cargar GLB → añadir escena → primer frame). Ninguna tarea > 50 ms.
- El estado pasa a `ready` solo después de renderizar el primer frame (`renderOnce()` + un `requestAnimationFrame`).
- `disconnectedCallback` destruye la sesión completa. Si el elemento se desconecta durante la carga, la sesión recién creada se destruye al terminar.
- Una sola sesión 3D activa por página. Escenas secundarias reutilizan el hero destruido o se hidratan al entrar en viewport y se destruyen al salir.
- El canvas es decorativo: `aria-hidden="true"`, sin foco. CTAs, texto e información viven en el DOM fuera del canvas.
- Sin View Transitions ni `<ClientRouter />`.

## Flujo de trabajo paso a paso

1. Colocar el poster en `src/assets/poster/<escena>.webp` (renderizado desde la cámara `CAM_Start`).
2. Crear `Hero3D.astro` con el custom element `<scene-canvas>` y el `<Image>` poster (sección 5).
3. Crear `scene-canvas.ts`. Importarlo con `<script>` en `Hero3D.astro` (Astro lo empaqueta una sola vez por página).
4. Implementar `session.ts`: crear Engine → AssetLoader → cargar GLB → añadir escena → primer frame → `engine.start()`. Devolver `{ dispose }`.
5. Añadir marcas: `performance.mark('3d:hydrate-start')` y `performance.mark('3d:first-frame')`; medir con `performance.measure('3d:ttf', ...)`.
6. Verificar en DevTools → Network que, con caché desactivada, no hay peticiones `.glb` ni chunks 3D antes del evento `load`.
7. Probar los 4 estados forzando `?tier=poster|low|mid|high` en una build con `PUBLIC_QA=1`.
8. Medir Lighthouse móvil con 3D activo (LCP, TBT, CLS) y ajustar `data-hydrate` si procede.

## Convenciones de código y arquitectura

`src/components/Hero3D.astro`:
```astro
---
import { Image } from 'astro:assets';
import poster from '../assets/poster/hero.webp';
interface Props { model: string; alt: string; hydrate?: 'visible' | 'interaction' }
const { model, alt, hydrate = 'visible' } = Astro.props;
---
<scene-canvas class="hero3d" data-model={model} data-hydrate={hydrate} data-state="idle">
  <Image
    class="hero3d__poster"
    src={poster}
    alt={alt}
    format="webp"
    quality={72}
    widths={[480, 768, 1280]}
    sizes="100vw"
    loading="eager"
    decoding="async"
    fetchpriority="high"
  />
</scene-canvas>
<script>
  import '../3d/hydration/scene-canvas';
</script>
<style is:global>
  .hero3d { position: relative; display: block; aspect-ratio: 16 / 9; contain: layout paint; background: #0b0b0c; overflow: hidden; }
  .hero3d__poster, .hero3d canvas { position: absolute; inset: 0; width: 100%; height: 100%; }
  .hero3d__poster { object-fit: cover; transition: opacity .4s ease; }
  .hero3d canvas { opacity: 0; transition: opacity .4s ease; }
  .hero3d[data-state='ready'] canvas { opacity: 1; }
  .hero3d[data-state='ready'] .hero3d__poster { opacity: 0; }
  @media (prefers-reduced-motion: reduce) { .hero3d__poster, .hero3d canvas { transition: none; } }
</style>
```

`src/3d/hydration/scene-canvas.ts`:
```ts
import { detectTier, type Tier } from '../capability/detectTier';

type State = 'idle' | 'loading' | 'ready' | 'poster' | 'fallback';
type Session = { dispose(): void };

const afterLoad = (): Promise<void> =>
  document.readyState === 'complete'
    ? Promise.resolve()
    : new Promise((resolve) => window.addEventListener('load', () => resolve(), { once: true }));

const idle = (timeout: number): Promise<void> =>
  new Promise((resolve) => {
    if ('requestIdleCallback' in window) window.requestIdleCallback(() => resolve(), { timeout });
    else setTimeout(resolve, 200);
  });

class SceneCanvas extends HTMLElement {
  private session: Session | null = null;
  private cleanups: Array<() => void> = [];

  connectedCallback(): void {
    if (this.dataset['state'] !== 'idle') return;
    const tier = detectTier();
    if (tier === 'poster') { this.setState('poster'); return; }

    const go = (): void => { this.cancelTriggers(); void this.hydrate(tier); };
    const gate = async (): Promise<void> => { await afterLoad(); await idle(2500); go(); };

    if ((this.dataset['hydrate'] ?? 'visible') === 'interaction') {
      for (const type of ['pointerdown', 'keydown', 'touchstart', 'scroll'] as const) {
        const handler = (): void => { void gate(); };
        window.addEventListener(type, handler, { once: true, passive: true });
        this.cleanups.push(() => window.removeEventListener(type, handler));
      }
    } else {
      const io = new IntersectionObserver(([e]) => { if (e?.isIntersecting) { io.disconnect(); void gate(); } }, { rootMargin: '200px' });
      io.observe(this);
      this.cleanups.push(() => io.disconnect());
    }
  }

  disconnectedCallback(): void {
    this.cancelTriggers();
    this.session?.dispose();
    this.session = null;
    this.querySelector('canvas')?.remove();
  }

  private async hydrate(tier: Exclude<Tier, 'poster'>): Promise<void> {
    const model = this.dataset['model'];
    if (!model) { this.setState('poster'); return; }
    this.setState('loading');
    performance.mark('3d:hydrate-start');
    const canvas = document.createElement('canvas');
    canvas.setAttribute('aria-hidden', 'true');
    this.append(canvas);
    try {
      const { createHeroSession } = await import('../scenes/hero/session');
      const session = await createHeroSession({ canvas, container: this, model, tier, onFallback: () => this.fallback() });
      if (!this.isConnected) { session.dispose(); return; }
      this.session = session;
      performance.mark('3d:first-frame');
      performance.measure('3d:ttf', '3d:hydrate-start', '3d:first-frame');
      this.setState('ready');
    } catch (err) {
      console.error('[3d] hidratación fallida', err);
      this.fallback();
    }
  }

  private fallback(): void {
    this.session?.dispose();
    this.session = null;
    this.querySelector('canvas')?.remove();
    this.setState('fallback');
  }

  private cancelTriggers(): void { for (const c of this.cleanups) c(); this.cleanups = []; }
  private setState(s: State): void { this.dataset['state'] = s; }
}

if (!customElements.get('scene-canvas')) customElements.define('scene-canvas', SceneCanvas);
declare global { interface HTMLElementTagNameMap { 'scene-canvas': SceneCanvas } }
```

`src/3d/scenes/hero/session.ts` (contrato; el contenido de escena lo aportan las demás skills):
```ts
import { Engine } from '../../engine/Engine';
import { AssetLoader } from '../../loaders/AssetLoader';
import { TIERS, type ActiveTier } from '../../capability/tiers';
import { HERO_NODES } from '../../generated/hero.nodes';
import { yieldToMain } from '../../../lib/yield';
import type { Disposable } from '../../engine/types';

export interface HeroSessionOptions {
  canvas: HTMLCanvasElement;
  container: HTMLElement;
  model: string;
  tier: ActiveTier;
  onFallback: () => void;
}

export async function createHeroSession(o: HeroSessionOptions): Promise<Disposable> {
  const cfg = TIERS[o.tier];
  const engine = new Engine({ canvas: o.canvas, container: o.container, tier: cfg, onContextLost: o.onFallback });
  const loader = new AssetLoader(engine.renderer);
  await yieldToMain();
  const url = o.model.replace(/\.glb$/, `${cfg.modelSuffix}.glb`);
  const assets = await loader.load(url, HERO_NODES);
  await yieldToMain();
  engine.scene.add(assets.root);
  // Posicionar la cámara con assets.get('CAM_Start') y registrar updatables de escena aquí.
  engine.renderOnce();
  await new Promise<void>((r) => requestAnimationFrame(() => r()));
  engine.start();
  return {
    dispose(): void {
      engine.stop();
      assets.dispose();
      loader.dispose();
      engine.dispose();
    },
  };
}
```

## Antipatrones prohibidos

- Poster como `background-image`, cargado por JS o con `loading="lazy"`.
- `import * as THREE`/`import { Engine }` estático en `scene-canvas.ts` o en cualquier script de página.
- Crear el `<canvas>` en el HTML del servidor (el navegador lo trata como candidato LCP) o sin `aspect-ratio` en el contenedor.
- Hidratar antes de `load`, o sin `requestIdleCallback`/fallback; bloquear con `await` largos sin `yieldToMain()`.
- Mostrar el canvas antes del primer frame (parpadeo negro).
- No destruir la sesión en `disconnectedCallback` ni tras `webglcontextlost`.
- Varios `WebGLRenderer` simultáneos para varias secciones.
- Texto, CTA o navegación solo dentro del canvas; canvas con `tabindex`.
- Usar `client:visible` o islas de framework para esto.
- Ocultar el poster con `display: none` (provoca CLS); usar opacidad.

## Checklist de validación (Definition of Done)

- [ ] El elemento LCP en Lighthouse/DevTools es el `<img>` poster (nunca el `<canvas>`).
- [ ] Network con caché desactivada: 0 peticiones a `.glb` o chunks 3D antes del evento `load`.
- [ ] Lighthouse móvil con el 3D activo: LCP ≤ 2.0 s, TBT ≤ 150 ms, CLS ≤ 0.05.
- [ ] CLS = 0 en la transición poster → canvas.
- [ ] `performance.getEntriesByName('3d:ttf')` registrado; ≤ 4 s en 4G simulado, CPU 4× más lenta.
- [ ] Con `?tier=poster`, `prefers-reduced-motion: reduce`, `saveData` o sin WebGL2: `data-state="poster"` y 0 bytes 3D descargados.
- [ ] Eliminar el elemento del DOM durante la carga no deja canvas, loop ni contexto vivos (`renderer.info.memory` = 0).
- [ ] Simular `webglcontextlost` (`WEBGL_lose_context.loseContext()`): estado `fallback`, poster visible, sin errores en consola.
- [ ] Tab con teclado: el foco nunca entra al canvas; todos los CTA son alcanzables.
