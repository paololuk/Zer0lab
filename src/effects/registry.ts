import { EffectDefinition } from './types';
import { recolorEffect } from './recolor';
import { scanlineEffect } from './scanline';
import { asciiEffect } from './ascii';
import { halftoneEffect } from './halftone';
import { glitchEffect } from './glitch';
import { edgeEffect } from './edge';
import { ditherEffect } from './dither';
import { blocksEffect } from './blocks';
import { glassifyEffect } from './glassify';
import { blurOpticalEffect } from './blur_optical';
import { spatialEffect } from './spatial';
import { paperReceiptEffect } from './paper_receipt';
import { halationEffect } from './halation';
import { pixelSortEffect } from './pixel_sort';
import { zoneGrainEffect } from './zone_grain';
import { filmStockEffect } from './film_stock';
import { dodgeBurnEffect } from './dodge_burn';
import { developmentEffect } from './development';
import { printEffect } from './print';
import { bleachBypassEffect } from './bleach_bypass';

export const effectsRegistry: Record<string, EffectDefinition> = {
  recolor: recolorEffect,
  bleach_bypass: bleachBypassEffect,
  scanline: scanlineEffect,
  ascii: asciiEffect,
  halftone: halftoneEffect,
  glitch: glitchEffect,
  edge: edgeEffect,
  dither: ditherEffect,
  mosaic: blocksEffect,
  glass: glassifyEffect,
  blur_optical: blurOpticalEffect,
  spatial: spatialEffect,
  paper_receipt: paperReceiptEffect,
  halation: halationEffect,
  pixel_sort: pixelSortEffect,
  zone_grain: zoneGrainEffect,
  film_stock: filmStockEffect,
  dodge_burn: dodgeBurnEffect,
  development: developmentEffect,
  print: printEffect
};
