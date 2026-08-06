import { EffectDefinition } from './types';
import { recolorEffect } from './recolor';
import { scanlineEffect } from './scanline';
import { asciiEffect } from './ascii';
import { halftoneEffect } from './halftone';
import { glitchEffect } from './glitch';

export const effectRegistry: Record<string, EffectDefinition> = {
  recolor: recolorEffect,
  scanline: scanlineEffect,
  ascii: asciiEffect,
  halftone: halftoneEffect,
  glitch: glitchEffect,
};
