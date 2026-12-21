import { detectTier, type RenderTier } from './capability/detectTier';
import { QUALITY_TIERS } from './capability/tiers';
import { computeDomProgress, type ScrollState } from './scroll/progress';

class SceneCanvasElement extends HTMLElement {
  private hydrated = false;
  private disposed = false;
  private tier: RenderTier = 'poster';
  private scrollDirector: { dispose: () => void } | null = null;
  private engine: { dispose: () => void; invalidate: () => void; start: () => void; renderOnce: () => void } | null = null;
  private sceneController: { dispose: () => void; snapToScroll: () => void } | null = null;
  private cleanupListeners: (() => void) | null = null;
  private idleTimer: number | null = null;

  connectedCallback(): void {
    this.dataset.state = 'idle';

    const report = detectTier();
    this.tier = report.tier;
    this.dataset.tier = report.tier;

    if (report.tier === 'poster') {
      this.dataset.state = 'poster';
      return;
    }

    const mode = this.dataset.hydrate ?? 'interaction';
    if (mode === 'immediate') {
      void this.hydrate();
      return;
    }

    const onTrigger = () => {
      this.removeInteractionListeners();
      void this.afterLoad()
        .then(() => this.idle(200))
        .then(() => this.hydrate());
    };

    const events: (keyof WindowEventMap)[] = [
      'pointerdown',
      'keydown',
      'touchstart',
      'scroll',
      'wheel',
    ];

    const opts: AddEventListenerOptions = { passive: true, once: true };
    for (const evt of events) {
      window.addEventListener(evt, onTrigger, opts);
    }

    // Hydrate promptly after load so the Blender structure fades in behind the hero
    const scheduleAuto = () => {
      if (this.hydrated || this.disposed) return;
      this.removeInteractionListeners();
      void this.hydrate();
    };

    void this.afterLoad().then(() => {
      this.idleTimer = window.setTimeout(scheduleAuto, 180);
    });

    this.cleanupListeners = () => {
      for (const evt of events) {
        window.removeEventListener(evt, onTrigger);
      }
      if (this.idleTimer !== null) {
        window.clearTimeout(this.idleTimer);
        this.idleTimer = null;
      }
    };
  }

  disconnectedCallback(): void {
    this.disposed = true;
    this.removeInteractionListeners();
    this.scrollDirector?.dispose();
    this.scrollDirector = null;
    this.sceneController?.dispose();
    this.sceneController = null;
    this.engine?.dispose();
    this.engine = null;
  }

  private removeInteractionListeners(): void {
    this.cleanupListeners?.();
    this.cleanupListeners = null;
  }

  private afterLoad(): Promise<void> {
    if (document.readyState === 'complete') return Promise.resolve();
    return new Promise((resolve) => {
      window.addEventListener('load', () => resolve(), { once: true });
    });
  }

  private idle(timeoutMs: number): Promise<void> {
    if (typeof requestIdleCallback === 'function') {
      return new Promise((resolve) => {
        requestIdleCallback(() => resolve(), { timeout: timeoutMs });
      });
    }
    return new Promise((resolve) => setTimeout(resolve, timeoutMs));
  }

  private async hydrate(): Promise<void> {
    if (this.hydrated || this.disposed || this.tier === 'poster') return;
    this.hydrated = true;
    this.dataset.state = 'loading';

    const canvas = this.querySelector('canvas');
    if (!canvas) {
      this.dataset.state = 'poster';
      return;
    }

    const storyRoot =
      this.closest<HTMLElement>('[data-scroll-story]') ?? document.documentElement;
    const state: ScrollState = {
      progress: computeDomProgress(storyRoot),
    };

    const quality = QUALITY_TIERS[this.tier];
    const modelUrl = quality.useLowModel
      ? '/models/estructura_vol2_robot.v1.low.glb'
      : '/models/estructura_vol2_robot.v1.glb';

    try {
      const [{ ScrollDirector }, { Engine }, { StructureScene }] = await Promise.all([
        import('./scroll/ScrollDirector'),
        import('./engine/Engine'),
        import('./scenes/structure/StructureScene'),
      ]);

      if (this.disposed) return;

      const engine = new Engine({
        canvas,
        container: this,
        tier: quality,
        clearColor: 0x0a0e27,
        onContextLost: () => {
          this.dataset.state = 'poster';
        },
      });
      this.engine = engine;

      const sceneController = new StructureScene({
        scene: engine.scene,
        camera: engine.camera,
        renderer: engine.renderer,
        scrollState: state,
        modelUrl,
      });
      this.sceneController = sceneController;

      await sceneController.load(modelUrl);
      if (this.disposed) {
        sceneController.dispose();
        engine.dispose();
        return;
      }

      engine.add(sceneController);

      const onProgress = () => {
        this.dataset.progress = state.progress.toFixed(4);
        this.dataset.scrolled = state.progress > 0.04 ? 'true' : 'false';
        if (quality.renderMode === 'on-demand') {
          sceneController.snapToScroll();
          engine.invalidate();
        }
        this.dispatchEvent(
          new CustomEvent('scene:progress', {
            bubbles: true,
            detail: { progress: state.progress, tier: this.tier },
          }),
        );
      };

      this.scrollDirector = new ScrollDirector({
        root: storyRoot,
        state,
        onProgress,
        smooth: this.tier !== 'low',
      });

      engine.renderOnce();
      engine.start();
      this.dataset.state = 'ready';
    } catch (err) {
      console.error('[scene-canvas] Error inicializando escena 3D:', err);
      this.sceneController?.dispose();
      this.sceneController = null;
      this.engine?.dispose();
      this.engine = null;
      this.dataset.state = 'poster';
    }
  }
}

if (typeof customElements !== 'undefined' && !customElements.get('scene-canvas')) {
  customElements.define('scene-canvas', SceneCanvasElement);
}
