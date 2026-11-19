export interface RecipeLicense {
  id: string;
  author?: string;
  source?: string;
  commercialUse?: boolean;
  redistribution?: boolean;
  attribution?: string;
}

export interface StackPreset {
  name: string;
  /** Autore dichiarato (per export e attribuzione). */
  author?: string;
  /** Licenza dichiarativa: non blocca nulla, viene solo mostrata. */
  license?: RecipeLicense;
  items: Array<{
    effectId: string;
    enabled: boolean;
    blendMode: string;
    opacity: number;
    params: Record<string, any>;
  }>;
}

export const DEFAULT_PRESETS: Record<string, StackPreset> = {
  'Cinematic Amber Sunset': {
    name: 'Cinematic Amber Sunset',
    items: [
      { effectId: 'halation', enabled: true, blendMode: 'screen', opacity: 1, params: { threshold: 180, radius: 10, intensity: 1.2, tint: 'amber' } },
      { effectId: 'recolor', enabled: true, blendMode: 'normal', opacity: 0.8, params: { colorMode: 'preset', preset: 'amber', gradientPreset: 'sunset', customColor1: '#120a00', customColor2: '#ff8c00', mix: 80, brightness: 5, contrast: 1.2 } },
      { effectId: 'blur_optical', enabled: true, blendMode: 'normal', opacity: 0.3, params: { blurRadius: 4, motionDistance: 0, motionAngle: 0, bokehAmount: 6, bokehThreshold: 190, grainIntensity: 10 } },
    ],
  },
  'Cyberpunk CRT Glitch': {
    name: 'Cyberpunk CRT Glitch',
    items: [
      { effectId: 'spatial', enabled: true, blendMode: 'normal', opacity: 1, params: { warpType: 'pinch', amount: 35, frequency: 5 } },
      { effectId: 'recolor', enabled: true, blendMode: 'screen', opacity: 0.9, params: { colorMode: 'preset', preset: 'cyberpunk', gradientPreset: 'neon', customColor1: '#0f051e', customColor2: '#00ffff', mix: 100, brightness: 0, contrast: 1.3 } },
      { effectId: 'scanline', enabled: true, blendMode: 'overlay', opacity: 0.7, params: { intensity: 50, spacing: 3, vignette: 50 } },
      { effectId: 'glitch', enabled: true, blendMode: 'normal', opacity: 0.4, params: { amount: 8, slices: 6 } },
    ],
  },
  'Thermal Receipt Scan': {
    name: 'Thermal Receipt Scan',
    items: [
      { effectId: 'paper_receipt', enabled: true, blendMode: 'multiply', opacity: 1, params: { paperStyle: 'receipt', threshold: 130, grain: 25 } },
      { effectId: 'dither', enabled: true, blendMode: 'normal', opacity: 1, params: { algorithm: 'bayer4', scale: 2, palette: 'amber', threshold: 1.0 } },
    ],
  },
};
