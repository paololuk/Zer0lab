export type EffectId = 
  | 'recolor' 
  | 'bleach_bypass' 
  | 'scanline' 
  | 'ascii' 
  | 'halftone' 
  | 'glitch' 
  | 'edge' 
  | 'pixel_sort' 
  | 'zone_grain'
  | 'dither'
  | 'mosaic'
  | 'glass'
  | 'blur_optical'
  | 'spatial'
  | 'paper_receipt'
  | 'halation'
  | 'film_stock'
  | 'dodge_burn'
  | 'development'
  | 'print'
  | 'codetail';

export interface EffectParameter {
  id: string;
  label: string;
  type: 'slider' | 'select' | 'boolean' | 'color' | 'string';
  min?: number;
  max?: number;
  step?: number;
  default: any;
  /** Unità di riferimento per i parametri slider: 'px' = dimensione in pixel
   *  dell'immagine. L'engine li scala automaticamente con la risoluzione. */
  unit?: 'px';
  labelKey?: string;
  options?: { label: string; value: string; labelKey?: string }[];
  /** Mostra il controllo solo quando un altro parametro ha il valore indicato. */
  visibleWhen?: { param: string; equals: string | string[] };
  /** Riga di contesto sotto lo slider (es. ISO effettivo). */
  hint?: (params: Record<string, any>) => string;
  /** Formattazione del valore mostrato accanto al label. */
  format?: (value: any) => string;
  /** Campioni rapidi per i parametri colore (`string` in formato hex). */
  swatches?: string[];
}

export interface EffectDefinition {
  id: EffectId;
  name: string;
  nameKey?: string;
  description: string;
  descriptionKey?: string;
  category: 'color' | 'texture' | 'distortion' | 'retro';
  /** Strumento disponibile in modalità Camera oscura (luce rossa). */
  darkroom?: boolean;
  parameters: Record<string, EffectParameter>;
  apply: (ctx: CanvasRenderingContext2D, width: number, height: number, params: Record<string, any>) => void;
}
