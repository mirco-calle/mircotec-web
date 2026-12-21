import type { QualityTier } from '../capability/tiers';

export interface Updatable {
  update(dt: number, elapsed: number): void;
}

export interface Disposable {
  dispose(): void;
}

export interface EngineOptions {
  canvas: HTMLCanvasElement;
  container: HTMLElement;
  tier: QualityTier;
  clearColor?: number;
  onContextLost?: () => void;
}
