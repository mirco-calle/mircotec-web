---
name: threejs-vanilla-ts-engine
description: "Motor Three.js puro, modular y orientado a clases en TypeScript estricto: Engine (renderer, cámara, escena, loop, resize, pausa por visibilidad), contrato Updatable/Disposable, pipeline de render intercambiable y limpieza completa de memoria WebGL con dispose(). Actívala al crear o modificar el núcleo 3D, el bucle de render, el renderer, el manejo de resize/DPR, o cuando haya fugas de memoria, context lost o consumo alto de GPU/batería. NO la uses para cargar GLB (typed-3d-nodes-loader), scroll (gsap-lenis-scroll-choreography), shaders (glsl-shaders-postprocessing), detección de dispositivo (webgl-mobile-fallback-adapter) ni para React Three Fiber (prohibido en este stack)."
---

## Propósito y alcance

Entrega un núcleo 3D mínimo, sin dependencias de framework, que se monta cuando se le pide, respeta presupuestos y libera hasta el último recurso al destruirse.

- **Entradas:** `HTMLCanvasElement`, contenedor, `QualityTier` (de webgl-mobile-fallback-adapter), escena construida por otras skills.
- **Salidas:** `src/3d/engine/{Engine.ts,dispose.ts,types.ts}` y escenas que implementan `Updatable`/`Disposable`.

## Reglas de ingeniería innegociables

- TypeScript `strict` + `noUncheckedIndexedAccess` + `exactOptionalPropertyTypes` + `verbatimModuleSyntax`. `any` prohibido.
- Importar solo con nombres: `import { Scene, WebGLRenderer } from 'three'`. Addons desde `three/addons/...`. Prohibidos `import * as THREE` y `three/examples/jsm/...`.
- Instalar `three` y `@types/three` con la misma versión menor (`npm ls three @types/three`).
- Tiempo con `Timer` (core desde r179). `Clock` está deprecado desde r183: prohibido.
- Un solo `WebGLRenderer` vivo por página. Un canvas nuevo por cada instancia de `Engine`; nunca reutilizar un canvas tras `forceContextLoss()`.
- `renderer.setPixelRatio(Math.min(devicePixelRatio, tier.maxDpr))`; `setSize(w, h, false)` (el tamaño CSS lo controla el contenedor).
- Escenas horneadas: `NoToneMapping`, sin luces dinámicas, sin sombras (`shadowMap.enabled = false`). `PCFSoftShadowMap` está deprecado desde r182.
- Loop: `renderer.setAnimationLoop`. Se detiene si el contenedor sale del viewport (`IntersectionObserver`) o la pestaña se oculta (`Timer.connect(document)`). Modo `on-demand` para tier `low`.
- Cero allocations por frame: prohibido `new Vector3/Quaternion/Color` dentro de `update()`. Reutilizar temporales.
- `dispose()` libera: loop, observers, listeners, geometrías, materiales, texturas, render targets, pipeline, `renderer.dispose()` y `renderer.forceContextLoss()`. Tras `dispose()`, `renderer.info.memory.geometries` y `.textures` = 0.
- `preserveDrawingBuffer: false`, `stencil: false`, `alpha: false` (canvas opaco; el poster cubre hasta el primer frame).
- Estado de depuración solo bajo `import.meta.env.DEV` o `PUBLIC_QA === '1'`.

## Flujo de trabajo paso a paso

1. Instalar: `npm i three && npm i -D @types/three`. Verificar `"strict": true` en tsconfig.
2. Crear `types.ts`, `dispose.ts` y `Engine.ts` (sección 5).
3. Cada escena es una clase `XxxScene implements Updatable, Disposable` con su `Group` raíz; la añade a `engine.scene` y se registra con `engine.add(this)`.
4. Primer frame: `engine.renderOnce()` antes de `engine.start()`, para que el host haga el crossfade poster → canvas.
5. Con `postprocessing` activo, inyectar un `RenderPipeline` con `engine.setPipeline()` (ver glsl-shaders-postprocessing).
6. Test de ciclo de vida: montar → desmontar 5 veces seguidas; `renderer.info.memory` vuelve a 0 y no aparece ningún warning de contexto en consola.
7. `npx astro check` y `npm run build`; verificar con `check-bundle.mjs` que el motor está en un chunk lazy.

## Convenciones de código y arquitectura

```
src/3d/
  engine/{Engine.ts,dispose.ts,types.ts}
  capability/{tiers.ts,detectTier.ts}     # webgl-mobile-fallback-adapter
  loaders/{AssetLoader.ts,nodes.ts}       # typed-3d-nodes-loader
  scenes/<nombre>/{<Nombre>Scene.ts,session.ts}
  scroll/ shaders/ physics/ generated/
```

`src/3d/engine/types.ts`:
```ts
import type { QualityTier } from '../capability/tiers';

export interface Updatable { update(dt: number, elapsed: number): void }
export interface Disposable { dispose(): void }
export interface RenderPipeline extends Disposable {
  render(dt: number): void;
  setSize(width: number, height: number): void;
}
export interface EngineOptions {
  canvas: HTMLCanvasElement;
  container: HTMLElement;
  tier: QualityTier;
  clearColor?: number;
  onContextLost?: () => void;
}
```

`src/3d/engine/dispose.ts`:
```ts
import { Texture, ShaderMaterial } from 'three';
import type { BufferGeometry, InstancedMesh, Material, Object3D } from 'three';

interface Renderable extends Object3D { geometry: BufferGeometry; material: Material | Material[] }
const isRenderable = (o: Object3D): o is Renderable => 'geometry' in o && 'material' in o;

export function disposeMaterial(m: Material): void {
  for (const v of Object.values(m as unknown as Record<string, unknown>)) if (v instanceof Texture) v.dispose();
  if (m instanceof ShaderMaterial) {
    for (const u of Object.values(m.uniforms)) if (u.value instanceof Texture) u.value.dispose();
  }
  m.dispose();
}

export function disposeObject(root: Object3D): void {
  root.traverse((o) => {
    if (!isRenderable(o)) return;
    o.geometry.dispose();
    for (const m of Array.isArray(o.material) ? o.material : [o.material]) disposeMaterial(m);
    if ((o as InstancedMesh).isInstancedMesh) (o as InstancedMesh).dispose();
  });
  root.clear();
}
```

`src/3d/engine/Engine.ts`:
```ts
import { NoToneMapping, PerspectiveCamera, Scene, SRGBColorSpace, Timer, WebGLRenderer } from 'three';
import { disposeObject } from './dispose';
import type { Disposable, EngineOptions, RenderPipeline, Updatable } from './types';

export class Engine implements Disposable {
  readonly scene = new Scene();
  readonly camera = new PerspectiveCamera(40, 1, 0.1, 100);
  readonly renderer: WebGLRenderer;

  private readonly timer = new Timer();
  private readonly updatables = new Set<Updatable>();
  private readonly resizeObserver: ResizeObserver;
  private readonly viewObserver: IntersectionObserver;
  private pipeline: RenderPipeline | null = null;
  private wantsRun = false;
  private inView = true;
  private rafId = 0;
  private disposed = false;

  constructor(private readonly opts: EngineOptions) {
    const { canvas, container, tier } = opts;
    this.renderer = new WebGLRenderer({
      canvas,
      alpha: false,
      stencil: false,
      powerPreference: 'high-performance',
      antialias: tier.antialias && !tier.postprocessing,
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, tier.maxDpr));
    this.renderer.outputColorSpace = SRGBColorSpace;
    this.renderer.toneMapping = NoToneMapping;
    this.renderer.shadowMap.enabled = false;
    this.renderer.setClearColor(opts.clearColor ?? 0x0b0b0c);
    this.timer.connect(document);

    canvas.addEventListener('webglcontextlost', this.onContextLost);
    this.resizeObserver = new ResizeObserver((entries) => {
      const r = entries[0]?.contentRect;
      if (r && r.width > 0 && r.height > 0) this.resize(r.width, r.height);
    });
    this.resizeObserver.observe(container);
    this.viewObserver = new IntersectionObserver((entries) => {
      this.inView = entries.at(-1)?.isIntersecting ?? true;
      this.syncLoop();
    });
    this.viewObserver.observe(container);
  }

  add(u: Updatable): void { this.updatables.add(u); }
  remove(u: Updatable): void { this.updatables.delete(u); }
  setPipeline(p: RenderPipeline | null): void { this.pipeline?.dispose(); this.pipeline = p; }

  start(): void { this.wantsRun = true; this.syncLoop(); }
  stop(): void {
    this.wantsRun = false;
    this.syncLoop();
    if (this.rafId) { cancelAnimationFrame(this.rafId); this.rafId = 0; }
  }

  /** Modo on-demand: pedir un frame (scroll, pointer). No-op en modo continuous. */
  invalidate(): void {
    if (this.disposed || this.opts.tier.renderMode === 'continuous' || this.rafId) return;
    this.rafId = requestAnimationFrame((t) => { this.rafId = 0; this.frame(t); });
  }

  renderOnce(dt = 0): void {
    if (this.pipeline) this.pipeline.render(dt);
    else this.renderer.render(this.scene, this.camera);
  }

  resize(width: number, height: number): void {
    this.renderer.setSize(width, height, false);
    this.pipeline?.setSize(width, height);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    if (!this.wantsRun || this.opts.tier.renderMode === 'on-demand') this.renderOnce();
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.stop();
    this.resizeObserver.disconnect();
    this.viewObserver.disconnect();
    this.opts.canvas.removeEventListener('webglcontextlost', this.onContextLost);
    this.updatables.clear();
    this.setPipeline(null);
    disposeObject(this.scene);
    this.timer.disconnect();
    this.timer.dispose();
    this.renderer.dispose();
    this.renderer.forceContextLoss();
  }

  private syncLoop(): void {
    const run = this.wantsRun && this.inView && !this.disposed;
    if (this.opts.tier.renderMode === 'continuous') this.renderer.setAnimationLoop(run ? this.frame : null);
    else if (run) this.invalidate();
  }

  private readonly frame = (timestamp: number): void => {
    this.timer.update(timestamp);
    const dt = Math.min(this.timer.getDelta(), 0.1);
    const elapsed = this.timer.getElapsed();
    for (const u of this.updatables) u.update(dt, elapsed);
    this.renderOnce(dt);
  };

  private readonly onContextLost = (e: Event): void => {
    e.preventDefault();
    this.opts.onContextLost?.();
  };
}
```

## Antipatrones prohibidos

- `import * as THREE from 'three'`, rutas `three/examples/jsm`, `THREE.Clock`, `PCFSoftShadowMap`.
- `requestAnimationFrame` propio sin cancelar, o loop corriendo con la pestaña oculta o el canvas fuera de pantalla.
- `setPixelRatio(window.devicePixelRatio)` sin tope; `setSize(w, h)` sin `false` (pisa el CSS y provoca CLS).
- `MeshStandardMaterial` + luces/sombras en tiempo real para escenas horneadas; tone mapping sobre texturas horneadas.
- `new Vector3()` o `scene.traverse()` dentro de `update()`.
- Más de un `WebGLRenderer` por página; crear un renderer por componente.
- Listeners (`resize`, `scroll`, `pointermove`, `visibilitychange`) sin su `removeEventListener` en `dispose()`.
- Dispose parcial: liberar mallas pero no texturas, `ShaderMaterial.uniforms`, render targets ni `renderer`.
- Singletons globales con estado mutable; clases con `static` que retienen la escena.
- `preserveDrawingBuffer: true`, `alpha: true` sin necesidad, `antialias: true` junto con `EffectComposer`.
- Exponer `window.__engine` en producción.

## Checklist de validación (Definition of Done)

- [ ] `npx astro check` sin errores; `grep -rn "import \* as THREE" src/` sin resultados; `grep -rn "THREE.Clock\|new Clock" src/` sin resultados.
- [ ] Montar/desmontar 5 veces: `renderer.info.memory.geometries === 0` y `textures === 0` tras cada `dispose()`.
- [ ] DevTools → Memory: sin crecimiento sostenido de heap ni de «WebGL contexts» tras 5 ciclos.
- [ ] Loop detenido (0 frames) con el canvas fuera del viewport y con la pestaña en segundo plano (verificado con `renderer.info.render.frame`).
- [ ] Tier `low`: render solo bajo demanda; `renderer.info.render.frame` no avanza sin scroll ni pointer.
- [ ] Resize del contenedor no provoca CLS (0.00) ni canvas borroso (DPR ≤ tope del tier).
- [ ] Draw calls ≤ 40 y triángulos ≤ presupuesto del tier (`renderer.info.render`).
- [ ] El motor vive en un chunk lazy (no figura en el JS inicial de `check-bundle.mjs`).
