---
name: gsap-lenis-scroll-choreography
description: "Coreografía de scroll para escenas 3D: Lenis para scroll suave sincronizado con el ticker de GSAP, ScrollTrigger con scrub que escribe un ScrollState único, cámara guiada por curva desde empties CAM_/ANC_ del GLB, capítulos de texto con transform/opacity, gsap.matchMedia para prefers-reduced-motion y limpieza completa. Actívala al crear historias de scroll, cámaras que siguen el scroll, secciones pinned o reveals sincronizados con el canvas. NO la uses para animaciones triviales de hover/reveal sin 3D (usar CSS), para físicas (rapier-3d-physics-interactions) ni para el loop de render (threejs-vanilla-ts-engine)."
---

## Propósito y alcance

Convierte el scroll en un único número (`progress` 0..1) que gobierna cámara y capítulos, con suavizado, accesibilidad y destrucción limpia.

- **Entradas:** contenedor de scroll (`[data-scroll-story]`), waypoints `CAM_*`/`ANC_*` del GLB, `Engine`.
- **Salidas:** `src/3d/scroll/{ScrollDirector.ts,CameraPath.ts}`, CSS de escenario sticky, capítulos de texto.

## Reglas de ingeniería innegociables

- Paquetes: `gsap` (3.13+, plugins incluidos, gratis) y `lenis` (no `@studio-freight/lenis`). Se cargan solo con `import()` dentro del chunk 3D, nunca en el JS inicial. Presupuesto: GSAP + ScrollTrigger + Lenis ≤ 50 KB gzip.
- Un solo `Lenis` y un solo ticker: `autoRaf: false` y `gsap.ticker.add(t => lenis.raf(t * 1000))`; `gsap.ticker.lagSmoothing(0)` mientras esté activo y restaurar al destruir.
- `lenis.on('scroll', ScrollTrigger.update)` es obligatorio.
- El scroll solo escribe `ScrollState.progress`. El `Engine` lee ese estado en `update()`; GSAP no anima objetos Three.js directamente.
- Escenario con `position: sticky` + contenedor de altura `calc(var(--chapters) * 100svh)`. `pin: true` de ScrollTrigger prohibido (agrega spacers y CLS).
- Solo animar `transform` y `opacity` en DOM. `will-change` solo durante la animación.
- Toda la lógica va dentro de `gsap.matchMedia()`; con `prefers-reduced-motion: reduce` no se crea Lenis ni ScrollTrigger y el contenido queda estático y legible.
- Scroll táctil nativo: no activar `syncTouch`.
- Contenido de capítulos presente y legible en el HTML sin JS. Nunca iniciar el H1 o el LCP con `opacity: 0`.
- `ScrollTrigger.config({ ignoreMobileResize: true })` y unidades `svh`/`lvh` (nunca `vh` para el escenario).
- Tras cargar el GLB y `document.fonts.ready`, llamar `ScrollTrigger.refresh()` una vez.
- `dispose()` revierte todo: `matchMedia.revert()`, `ScrollTrigger.kill()`, `lenis.destroy()`, `ticker.remove()`.

## Flujo de trabajo paso a paso

1. Instalar: `npm i gsap lenis`.
2. Maquetar la historia en HTML semántico:
   ```html
   <section data-scroll-story style="--chapters:4">
     <div class="stage"><scene-canvas …></scene-canvas></div>
     <article data-chapter>…</article> <!-- ×4, cada uno ocupa 100svh -->
   </section>
   ```
3. Definir waypoints en Blender: `CAM_01…CAM_NN` (posición de cámara) y `ANC_Look01…` (puntos de mira), numerados en orden.
4. Crear `CameraPath` a partir de esos nodos (vía `assets.get`) y registrarlo en `engine.add()`.
5. Crear `ScrollDirector` con `onProgress: () => engine.invalidate()`.
6. Capítulos de texto: opacidad/transform por tramo de `progress`, calculados con `gsap.utils.clamp`/`mapRange` dentro del mismo `onUpdate`, o con `ScrollTrigger` por capítulo (`scrub: true`).
7. Llamar `ScrollTrigger.refresh()` tras el primer frame y tras `document.fonts.ready`.
8. Probar: scroll con rueda, teclado (Space, PageDown, End), anclas `#id`, rotación de pantalla, `prefers-reduced-motion`.
9. Medir INP y TBT durante el scroll (DevTools → Performance, CPU 4×).

## Convenciones de código y arquitectura

`src/3d/scroll/ScrollDirector.ts`:
```ts
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';
import 'lenis/dist/lenis.css';
import type { Disposable } from '../engine/types';

export interface ScrollState { progress: number }

export interface ScrollDirectorOptions {
  root: HTMLElement;
  onProgress: () => void;
}

export class ScrollDirector implements Disposable {
  readonly state: ScrollState = { progress: 0 };
  private readonly mm = gsap.matchMedia();

  constructor(private readonly opts: ScrollDirectorOptions) {
    gsap.registerPlugin(ScrollTrigger);
    ScrollTrigger.config({ ignoreMobileResize: true });
    this.mm.add('(prefers-reduced-motion: no-preference)', () => this.enable());
  }

  private enable(): () => void {
    const lenis = new Lenis({ autoRaf: false, anchors: true });
    lenis.on('scroll', ScrollTrigger.update);
    const tick = (time: number): void => lenis.raf(time * 1000);
    gsap.ticker.add(tick);
    gsap.ticker.lagSmoothing(0);

    const tween = gsap.to(this.state, {
      progress: 1,
      ease: 'none',
      onUpdate: this.opts.onProgress,
      scrollTrigger: {
        trigger: this.opts.root,
        start: 'top top',
        end: 'bottom bottom',
        scrub: 0.6,
        invalidateOnRefresh: true,
      },
    });

    void document.fonts.ready.then(() => ScrollTrigger.refresh());

    return () => {
      tween.scrollTrigger?.kill();
      tween.kill();
      gsap.ticker.remove(tick);
      gsap.ticker.lagSmoothing(500, 33);
      lenis.destroy();
    };
  }

  dispose(): void { this.mm.revert(); }
}
```

`src/3d/scroll/CameraPath.ts`:
```ts
import { CatmullRomCurve3, MathUtils, Vector3 } from 'three';
import type { Object3D, PerspectiveCamera } from 'three';
import type { Updatable } from '../engine/types';
import type { ScrollState } from './ScrollDirector';

const worldPositions = (nodes: readonly Object3D[]): Vector3[] =>
  nodes.map((n) => n.getWorldPosition(new Vector3()));

export class CameraPath implements Updatable {
  private readonly position: CatmullRomCurve3;
  private readonly target: CatmullRomCurve3;
  private readonly p = new Vector3();
  private readonly t = new Vector3();
  private current = 0;

  constructor(
    private readonly camera: PerspectiveCamera,
    cams: readonly Object3D[],
    looks: readonly Object3D[],
    private readonly state: ScrollState,
  ) {
    this.position = new CatmullRomCurve3(worldPositions(cams), false, 'centripetal');
    this.target = new CatmullRomCurve3(worldPositions(looks), false, 'centripetal');
  }

  update(dt: number): void {
    this.current = MathUtils.damp(this.current, this.state.progress, 6, dt);
    this.position.getPointAt(this.current, this.p);
    this.target.getPointAt(this.current, this.t);
    this.camera.position.copy(this.p);
    this.camera.lookAt(this.t);
  }
}
```

CSS del escenario:
```css
[data-scroll-story] { height: calc(var(--chapters) * 100svh); position: relative; }
[data-scroll-story] .stage { position: sticky; top: 0; height: 100svh; }
[data-chapter] { height: 100svh; display: grid; align-content: center; padding-inline: var(--space-4); }
@media (prefers-reduced-motion: reduce) {
  [data-scroll-story] { height: auto; }
  [data-scroll-story] .stage { position: relative; height: auto; }
  [data-chapter] { height: auto; padding-block: var(--space-5); }
}
```

## Antipatrones prohibidos

- `pin: true` para fijar el canvas; usar sticky.
- Dos instancias de Lenis, `autoRaf: true` junto con el ticker de GSAP, o `requestAnimationFrame` propio para Lenis.
- Olvidar `lenis.on('scroll', ScrollTrigger.update)` o `lagSmoothing(0)` (scroll con saltos).
- Animar objetos de Three.js con `gsap.to(mesh.position…)` desde ScrollTrigger (dos fuentes de verdad).
- Animar `top/left/width/height/margin` o aplicar `filter: blur()` en elementos grandes.
- Escenario con `100vh` en móvil (la barra del navegador cambia el alto).
- Contenido solo visible tras la animación; texto con `opacity: 0` en el HTML inicial.
- Ignorar `prefers-reduced-motion` o dejar Lenis activo con movimiento reducido.
- Crear ScrollTriggers en cada hidratación sin `kill()`/`revert()` al desmontar.
- Importar GSAP/Lenis en componentes de páginas sin 3D.
- `scrub: true` sin suavizado en cámaras (movimiento a tirones): usar `scrub: 0.5–1` y `MathUtils.damp`.

## Checklist de validación (Definition of Done)

- [ ] GSAP + ScrollTrigger + Lenis ausentes del JS inicial; chunk total ≤ 50 KB gzip (`check-bundle.mjs`).
- [ ] Con `prefers-reduced-motion: reduce`: no existe instancia de Lenis, `ScrollTrigger.getAll().length === 0`, el texto es legible y el canvas permanece en poster.
- [ ] `ScrollTrigger.getAll().length` vuelve a 0 tras `dispose()`; tras 5 ciclos montar/desmontar el scroll sigue sin duplicarse (una sola instancia de Lenis, sin doble velocidad).
- [ ] Scroll con rueda, teclado (Space/PageDown/End) y anclas `#id` llega a cada capítulo sin saltos.
- [ ] Rotar el dispositivo y redimensionar no desfasa la cámara (se llama `refresh` tras fuentes y primer frame).
- [ ] CLS = 0 durante todo el scroll; INP ≤ 200 ms con CPU 4× más lenta.
- [ ] 60 fps en tier `mid` y frames solo bajo scroll en tier `low` (`renderer.info.render.frame`).
- [ ] Todo capítulo es legible con JS desactivado.
