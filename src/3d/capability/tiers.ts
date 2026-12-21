import type { RenderTier } from './detectTier';

export interface QualityTier {
  id: RenderTier;
  maxDpr: number;
  antialias: boolean;
  renderMode: 'continuous' | 'on-demand';
  useLowModel: boolean;
}

export const QUALITY_TIERS: Record<Exclude<RenderTier, 'poster'>, QualityTier> = {
  high: {
    id: 'high',
    maxDpr: 2,
    antialias: true,
    renderMode: 'continuous',
    useLowModel: false,
  },
  mid: {
    id: 'mid',
    maxDpr: 1.5,
    antialias: true,
    renderMode: 'continuous',
    useLowModel: false,
  },
  low: {
    id: 'low',
    maxDpr: 1,
    antialias: false,
    renderMode: 'on-demand',
    useLowModel: true,
  },
};
