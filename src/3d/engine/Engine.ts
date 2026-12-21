import {
  ACESFilmicToneMapping,
  PerspectiveCamera,
  Scene,
  SRGBColorSpace,
  Timer,
  WebGLRenderer,
} from 'three';
import { disposeObject } from './dispose';
import type { Disposable, EngineOptions, Updatable } from './types';

export class Engine implements Disposable {
  readonly scene = new Scene();
  readonly camera = new PerspectiveCamera(38, 1, 0.5, 220);
  readonly renderer: WebGLRenderer;

  private readonly opts: EngineOptions;
  private readonly timer = new Timer();
  private readonly updatables = new Set<Updatable>();
  private readonly resizeObserver: ResizeObserver;
  private readonly viewObserver: IntersectionObserver;
  private wantsRun = false;
  private inView = true;
  private rafId = 0;
  private disposed = false;

  constructor(opts: EngineOptions) {
    this.opts = opts;
    const { canvas, container, tier } = opts;

    this.renderer = new WebGLRenderer({
      canvas,
      alpha: true,
      stencil: false,
      powerPreference: 'high-performance',
      antialias: tier.antialias,
      preserveDrawingBuffer: false,
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, tier.maxDpr));
    this.renderer.outputColorSpace = SRGBColorSpace;
    this.renderer.toneMapping = ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.32;
    this.renderer.shadowMap.enabled = false;
    this.renderer.setClearColor(0x000000, 0);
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

    const rect = container.getBoundingClientRect();
    if (rect.width > 0 && rect.height > 0) {
      this.resize(rect.width, rect.height);
    }
  }

  add(u: Updatable): void {
    this.updatables.add(u);
  }

  remove(u: Updatable): void {
    this.updatables.delete(u);
  }

  start(): void {
    this.wantsRun = true;
    this.syncLoop();
  }

  stop(): void {
    this.wantsRun = false;
    this.syncLoop();
    if (this.rafId) {
      cancelAnimationFrame(this.rafId);
      this.rafId = 0;
    }
  }

  /** On-demand render request (used in low tier). No-op in continuous mode. */
  invalidate(): void {
    if (this.disposed || this.opts.tier.renderMode === 'continuous' || this.rafId) return;
    this.rafId = requestAnimationFrame((t) => {
      this.rafId = 0;
      this.frame(t);
    });
  }

  renderOnce(): void {
    if (this.disposed) return;
    this.renderer.render(this.scene, this.camera);
  }

  resize(width: number, height: number): void {
    this.renderer.setSize(width, height, false);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    if (!this.wantsRun || this.opts.tier.renderMode === 'on-demand') {
      this.renderOnce();
    }
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.stop();
    this.resizeObserver.disconnect();
    this.viewObserver.disconnect();
    this.opts.canvas.removeEventListener('webglcontextlost', this.onContextLost);
    this.updatables.clear();
    disposeObject(this.scene);
    this.timer.disconnect();
    this.timer.dispose();
    this.renderer.dispose();
    this.renderer.forceContextLoss();
  }

  private syncLoop(): void {
    const run = this.wantsRun && this.inView && !this.disposed;
    if (this.opts.tier.renderMode === 'continuous') {
      this.renderer.setAnimationLoop(run ? this.frame : null);
    } else if (run) {
      this.invalidate();
    }
  }

  private readonly frame = (timestamp: number): void => {
    this.timer.update(timestamp);
    const dt = Math.min(this.timer.getDelta(), 0.1);
    const elapsed = this.timer.getElapsed();
    for (const u of this.updatables) u.update(dt, elapsed);
    this.renderOnce();
  };

  private readonly onContextLost = (e: Event): void => {
    e.preventDefault();
    this.opts.onContextLost?.();
  };
}
