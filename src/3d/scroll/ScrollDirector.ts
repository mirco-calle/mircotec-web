import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';
import type { ScrollState } from './progress';

gsap.registerPlugin(ScrollTrigger);

export interface ScrollDirectorOptions {
  root: HTMLElement;
  state: ScrollState;
  onProgress: () => void;
  smooth?: boolean;
}

export class ScrollDirector {
  private lenis: Lenis | null = null;
  private tween: gsap.core.Tween | null = null;
  private rafCallback: ((time: number) => void) | null = null;
  private readonly opts: ScrollDirectorOptions;

  constructor(opts: ScrollDirectorOptions) {
    this.opts = opts;
    this.init();
  }

  private init(): void {
    if (this.opts.smooth !== false) {
      this.lenis = new Lenis({
        lerp: 0.1,
        smoothWheel: true,
      });

      this.lenis.on('scroll', () => {
        ScrollTrigger.update();
      });

      this.rafCallback = (time: number) => {
        this.lenis?.raf(time * 1000);
      };

      gsap.ticker.add(this.rafCallback);
      gsap.ticker.lagSmoothing(0);
    }

    // Use fromTo so pre-scroll before hydration does not compress progress range.
    const tween = gsap.fromTo(
      this.opts.state,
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

    this.tween = tween;
    ScrollTrigger.refresh();
    if (tween.scrollTrigger) {
      this.opts.state.progress = tween.scrollTrigger.progress;
    }
    this.opts.onProgress();
  }

  refresh(): void {
    ScrollTrigger.refresh();
  }

  dispose(): void {
    this.tween?.scrollTrigger?.kill();
    this.tween?.kill();
    this.tween = null;

    if (this.rafCallback) {
      gsap.ticker.remove(this.rafCallback);
      this.rafCallback = null;
    }

    this.lenis?.destroy();
    this.lenis = null;
  }
}
