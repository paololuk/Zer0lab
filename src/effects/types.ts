export type EffectId = 'recolor' | 'scanline' | 'ascii' | 'halftone' | 'glitch';

export interface EffectParameter {
  id: string;
  label: string;
  type: 'slider' | 'select' | 'boolean' | 'color';
  min?: number;
  max?: number;
  step?: number;
  default: any;
  options?: { label: string; value: string }[];
}

export interface EffectDefinition {
  id: EffectId;
  name: string;
  description: string;
  category: 'color' | 'texture' | 'distortion' | 'retro';
  parameters: Record<string, EffectParameter>;
  apply: (ctx: CanvasRenderingContext2D, width: number, height: number, params: Record<string, any>) => void;
}
