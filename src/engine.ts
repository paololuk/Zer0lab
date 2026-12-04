import { effectsRegistry } from './effects/registry';
import type { EffectDefinition, EffectParameter } from './effects/types';
import { embedSecret, type SecretPayload } from './lib/steganography';
import { getScratch } from './lib/scratch';
import { ShaderSurface, type GpuLayer } from './render/ShaderSurface';
import type { FilmLook } from './render/film';
import { GPU_EFFECTS, GPU_WORTH_IT, BLEND_INDEX } from './render/shaders';

/* ------------------------------------------------------------------ */
/* Tipi                                                                */
/* ------------------------------------------------------------------ */

export interface LayerSpec {
  effectId: string;
  enabled: boolean;
  blendMode: string;
  opacity: number;
  params: Record<string, any>;
}

export interface DevState {
  enabled: boolean;
  exposure: number;
  contrast: number;
  brightness: number;
  highlights: number;
  shadows: number;
  rotation: number;
  curve: string;
}

export const DEFAULT_DEV: DevState = {
  enabled: true, exposure: 0, contrast: 0, brightness: 0,
  highlights: 0, shadows: 0, rotation: 0, curve: 'linear',
};

export interface RenderOptions {
  source: HTMLImageElement;
  stack: LayerSpec[];
  dev: DevState;
  /** 1 = risoluzione nativa. <1 per l'anteprima. */
  scale?: number;
  /** Se presente, il payload viene re-iniettato in coda alla pipeline. */
  embed?: SecretPayload | null;
  /**
   * 'auto' (default): usa la GPU se TUTTO lo stack è supportato, altrimenti
   * Canvas2D. 'canvas': forza il percorso classico. 'gpu': forza la GPU
   * (con ripiego su Canvas2D se WebGL2 o lo stack non sono supportati).
   */
  backend?: 'auto' | 'canvas' | 'gpu';
  /**
   * Finitura condivisa col Vol.2: esposizione, curva delle alte luci, dither.
   * Default: dither leggero, nessuna curva (il look storico non cambia).
   */
  film?: Partial<FilmLook>;
}

export interface RenderStats {
  scale: number;
  width: number;
  height: number;
  layers: number;
  ms: number;
  /** Quale backend ha effettivamente disegnato il frame. */
  backend: 'gpu' | 'canvas';
}

/** Limite prudenziale lato browser: Chrome desktop 16384px, Safari storicamente ~4096. */
export const MAX_CANVAS_SIDE = 16384;

/* ------------------------------------------------------------------ */
/* Blend mode                                                          */
/* ------------------------------------------------------------------ */

const COMPOSITE: Record<string, GlobalCompositeOperation> = {
  normal: 'source-over',
  multiply: 'multiply',
  screen: 'screen',
  overlay: 'overlay',
  darken: 'darken',
  lighten: 'lighten',
  'color-dodge': 'color-dodge',
  'color-burn': 'color-burn',
  difference: 'difference',
  exclusion: 'exclusion',
  // Approssimazione: 'invert' non esiste tra i composite del canvas.
  // Nota: se il layer contiene una copia della base, 'difference' non è
  // un invert ma il delta assoluto. Da rivedere insieme al modello di
  // compositing (vedi nota finale).
  invert: 'difference',
};

export function blendToComposite(mode: string): GlobalCompositeOperation {
  return COMPOSITE[mode] ?? 'source-over';
}

/* ------------------------------------------------------------------ */
/* Normalizzazione parametri                                           */
/* ------------------------------------------------------------------ */

function coerceSlider(
  key: string, p: EffectParameter, raw: unknown, scale: number, effectId: string,
): number {
  let n = Number(raw);
  if (!Number.isFinite(n)) {
    if (raw !== undefined && raw !== null) {
      console.warn(
        `[zer0lab] "${key}" di "${effectId}" non è un numero (${JSON.stringify(raw)}): uso il default ${p.default}`,
      );
    }
    n = Number(p.default);
    if (!Number.isFinite(n)) n = 0;
  }
  if (p.min !== undefined) n = Math.max(p.min, n);
  if (p.max !== undefined) n = Math.min(p.max, n);
  // I parametri dichiarati in pixel vengono scalati con la risoluzione:
  // è questo che fa combaciare anteprima ridotta ed export a piena risoluzione.
  if (p.unit === 'px' && scale !== 1) n = Math.max(1, Math.round(n * scale));
  return n;
}

/**
 * Risolve i parametri di un effetto a partire da quelli grezzi del layer:
 * applica i default dichiarati, forza il tipo corretto e scala i px.
 * Chiude anche la classe di bug `Number(x) ?? default` e i `params.x` grezzi.
 */
export function resolveParams(
  def: EffectDefinition,
  raw: Record<string, any> | undefined,
  scale = 1,
): Record<string, any> {
  const out: Record<string, any> = {};
  const src = raw ?? {};

  for (const [key, p] of Object.entries(def.parameters)) {
    const value = src[key];
    switch (p.type) {
      case 'boolean':
        out[key] = Boolean(value === undefined || value === null ? p.default : value);
        break;
      case 'select':
      case 'string':
      case 'color':
        out[key] = String(value === undefined || value === null ? p.default : value);
        break;
      default: // 'slider'
        out[key] = coerceSlider(key, p, value === undefined || value === null ? p.default : value, scale, def.id);
        break;
    }
  }

  // Chiavi non dichiarate: quasi sempre un preset scritto con nomi sbagliati.
  for (const key of Object.keys(src)) {
    if (!(key in def.parameters)) {
      console.warn(`[zer0lab] parametro sconosciuto "${key}" per l'effetto "${def.id}" — ignorato`);
    }
  }

  return out;
}

/* ------------------------------------------------------------------ */
/* Adjustments (pre-stadio, prima dello stack)                         */
/* ------------------------------------------------------------------ */

export function buildCurveLUT(curve: string): Uint8Array {
  const lut = new Uint8Array(256);
  for (let i = 0; i < 256; i++) {
    let v = i / 255;
    if (curve === 's-curve') {
      v = v < 0.5 ? 2 * v * v : 1 - Math.pow(-2 * v + 2, 2) / 2;
    } else if (curve === 'matte') {
      v = v * 0.75 + 0.15;
    } else if (curve === 'high-contrast') {
      v = Math.min(1, Math.max(0, (v - 0.5) * 1.4 + 0.5));
    }
    lut[i] = Math.min(255, Math.max(0, Math.round(v * 255)));
  }
  return lut;
}

function applyAdjustments(
  ctx: CanvasRenderingContext2D, width: number, height: number, dev: DevState,
): void {
  const imgData = ctx.getImageData(0, 0, width, height);
  const data = imgData.data;

  const expMultiplier = Math.pow(2, dev.exposure / 50);
  const contrastFactor = (259 * (dev.contrast + 255)) / (255 * (259 - dev.contrast));
  const brightOffset = dev.brightness * 1.5;
  const highlightFactor = dev.highlights / 100;
  const shadowFactor = dev.shadows / 100;
  const curveLUT = buildCurveLUT(dev.curve);

  for (let i = 0; i < data.length; i += 4) {
    let r = data[i];
    let g = data[i + 1];
    let b = data[i + 2];

    r = r * expMultiplier + brightOffset;
    g = g * expMultiplier + brightOffset;
    b = b * expMultiplier + brightOffset;

    r = contrastFactor * (r - 128) + 128;
    g = contrastFactor * (g - 128) + 128;
    b = contrastFactor * (b - 128) + 128;

    const lum = 0.299 * r + 0.587 * g + 0.114 * b;
    if (lum > 128 && highlightFactor !== 0) {
      const adj = highlightFactor * ((lum - 128) / 127) * 35;
      r += adj; g += adj; b += adj;
    } else if (lum <= 128 && shadowFactor !== 0) {
      const adj = shadowFactor * ((128 - lum) / 128) * 35;
      r += adj; g += adj; b += adj;
    }

    data[i]     = curveLUT[Math.min(255, Math.max(0, Math.round(r)))];
    data[i + 1] = curveLUT[Math.min(255, Math.max(0, Math.round(g)))];
    data[i + 2] = curveLUT[Math.min(255, Math.max(0, Math.round(b)))];
  }
  ctx.putImageData(imgData, 0, 0);
}

/* ------------------------------------------------------------------ */
/* Pipeline                                                            */
/* ------------------------------------------------------------------ */

const clamp01 = (n: number) => (Number.isFinite(n) ? Math.min(1, Math.max(0, n)) : 1);

/* ------------------------------------------------------------------ */
/* Ponte shader (GPU) — backend WebGL2 per lo stack                    */
/* ------------------------------------------------------------------ */

let _surface: ShaderSurface | null = null;
let _surfaceTried = false;
let _lastGpuError: string | null = null;

/** Crea (una sola volta) il backend GPU. null se WebGL2 non è disponibile. */
function getSurface(): ShaderSurface | null {
  if (!_surfaceTried) {
    _surfaceTried = true;
    try {
      _surface = ShaderSurface.isSupported() ? new ShaderSurface() : null;
    } catch {
      _surface = null;
    }
  }
  return _surface;
}

/** True se in questo browser la GPU è utilizzabile. */
export function gpuAvailable(): boolean {
  return getSurface() !== null;
}

/** Ultimo errore del percorso GPU (per diagnostica), o null. */
export function lastGpuError(): string | null {
  return _lastGpuError;
}

/**
 * Un layer è eseguibile su GPU se l'effetto ha uno shader in GPU_EFFECTS, il
 * blend mode è supportato e i suoi parametri sono di tipo gestibile
 * (slider / boolean / select). `worthIt` = almeno un effetto "pesante".
 */
const GPU_PARAM_TYPES = new Set(['slider', 'boolean', 'select', 'string', 'color']);

function gpuSupport(stack: LayerSpec[]): { capable: boolean; worthIt: boolean } {
  let worth = false;
  for (const layer of stack) {
    if (!layer.enabled) continue;
    const def = effectsRegistry[layer.effectId];
    if (!def || !GPU_EFFECTS[layer.effectId]) return { capable: false, worthIt: false };
    if (!(layer.blendMode in BLEND_INDEX)) return { capable: false, worthIt: false };
    for (const p of Object.values(def.parameters)) {
      if (!GPU_PARAM_TYPES.has(p.type)) return { capable: false, worthIt: false };
    }
    if (GPU_WORTH_IT.has(layer.effectId)) worth = true;
  }
  // Stack vuoto = niente di incompatibile: la GPU può comunque servire alla
  // finitura film (esposizione/ACES/dither), che vive solo lì.
  return { capable: true, worthIt: worth };
}

function renderStackGpu(
  target: HTMLCanvasElement,
  opts: RenderOptions,
  scale: number,
  surface: ShaderSurface,
): RenderStats {
  const t0 = performance.now();
  const { dev } = opts;

  const w = Math.max(1, Math.round(opts.source.width * scale));
  const h = Math.max(1, Math.round(opts.source.height * scale));
  const rotated = dev.rotation === 90 || dev.rotation === 270;
  const cw = rotated ? h : w;
  const ch = rotated ? w : h;

  // Base + adjustments restano su Canvas2D (un solo passaggio); poi tutto lo
  // stack dei layer gira sulla GPU.
  const base = getScratch(10, cw, ch);
  const bctx = base.ctx;
  bctx.setTransform(1, 0, 0, 1, 0, 0);
  bctx.globalAlpha = 1;
  bctx.globalCompositeOperation = 'source-over';
  bctx.filter = 'none';
  bctx.clearRect(0, 0, cw, ch);
  bctx.save();
  bctx.translate(cw / 2, ch / 2);
  bctx.rotate((dev.rotation * Math.PI) / 180);
  bctx.imageSmoothingEnabled = true;
  bctx.imageSmoothingQuality = 'high';
  bctx.drawImage(opts.source, -w / 2, -h / 2, w, h);
  bctx.restore();
  if (dev.enabled) applyAdjustments(bctx, cw, ch, dev);

  // Compila (una volta) i programmi GPU e prepara i layer.
  const layers: GpuLayer[] = [];
  for (const layer of opts.stack) {
    if (!layer.enabled) continue;
    const def = effectsRegistry[layer.effectId];
    surface.compileEffect(layer.effectId, Object.values(def.parameters));
    layers.push({
      id: layer.effectId,
      params: resolveParams(def, layer.params, scale),
      blend: layer.blendMode,
      opacity: clamp01(layer.opacity ?? 1),
    });
  }

  surface.setFilm(opts.film);
  surface.renderStack(base.canvas, layers, cw, ch);
  surface.present(cw, ch);

  // Il canvas di destinazione resta 2D (serve a istogramma ed export).
  const ctx = target.getContext('2d', { willReadFrequently: true });
  if (!ctx) throw new Error('Canvas 2D non disponibile');
  if (target.width !== cw || target.height !== ch) {
    target.width = cw;
    target.height = ch;
  }
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = 'source-over';
  ctx.filter = 'none';
  ctx.clearRect(0, 0, cw, ch);
  ctx.drawImage(surface.canvas, 0, 0);

  if (opts.embed) {
    try {
      embedSecret(ctx, cw, ch, opts.embed);
    } catch (e) {
      console.error('[zer0lab] embedding LSB fallito:', e);
    }
  }

  return { scale, width: cw, height: ch, layers: layers.length, ms: performance.now() - t0, backend: 'gpu' };
}

/**
 * Dispatcher pubblico: prova la GPU (se lo stack è supportato), altrimenti
 * ripiega su Canvas2D senza mai fallire.
 */
export function renderStack(target: HTMLCanvasElement, opts: RenderOptions): RenderStats {
  const scale = opts.scale ?? 1;
  const backend = opts.backend ?? 'auto';
  const surface = backend === 'canvas' ? null : getSurface();
  if (surface) {
    const sup = gpuSupport(opts.stack);
    // La finitura film (esposizione/ACES/dither) esiste solo sulla GPU:
    // se è accesa, la GPU serve anche quando lo stack da solo non la giustifica.
    const filmRichiedeGpu = !!opts.film && opts.film.tonemap === 'aces';
    const useGpu = backend === 'gpu' ? sup.capable : sup.capable && (sup.worthIt || filmRichiedeGpu);
    if (useGpu) {
      try {
        return renderStackGpu(target, opts, scale, surface);
      } catch (err) {
        _lastGpuError = String((err as Error)?.message ?? err);
        console.error('[zer0lab] GPU non disponibile per questo stack, ripiego su Canvas2D:', err);
      }
    }
  }
  return renderStackCpu(target, opts);
}

/* ------------------------------------------------------------------ */
/* Pipeline Canvas2D (percorso classico / fallback)                    */
/* ------------------------------------------------------------------ */

/**
 * Renderizza base + adjustments + stack su `target` con Canvas2D.
 * `scale` è l'unica cosa che distingue anteprima ed export.
 */
function renderStackCpu(target: HTMLCanvasElement, opts: RenderOptions): RenderStats {
  const t0 = performance.now();
  const ctx = target.getContext('2d', { willReadFrequently: true });
  if (!ctx) throw new Error('Canvas 2D non disponibile');

  const scale = opts.scale ?? 1;
  const { dev } = opts;

  const w = Math.max(1, Math.round(opts.source.width * scale));
  const h = Math.max(1, Math.round(opts.source.height * scale));
  const rotated = dev.rotation === 90 || dev.rotation === 270;
  const cw = rotated ? h : w;
  const ch = rotated ? w : h;

  if (target.width !== cw || target.height !== ch) {
    target.width = cw;
    target.height = ch;
  } else {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
    ctx.filter = 'none';
    ctx.clearRect(0, 0, cw, ch);
  }

  // 1. Base + rotazione
  ctx.save();
  ctx.clearRect(0, 0, cw, ch);
  ctx.translate(cw / 2, ch / 2);
  ctx.rotate((dev.rotation * Math.PI) / 180);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(opts.source, -w / 2, -h / 2, w, h);
  ctx.restore();

  // 2. Adjustments
  if (dev.enabled) applyAdjustments(ctx, cw, ch, dev);

  // 3. Stack
  let layers = 0;
  for (const layer of opts.stack) {
    if (!layer.enabled) continue;
    const def = effectsRegistry[layer.effectId];
    if (!def) {
      console.warn(`[zer0lab] effectId non risolto: "${layer.effectId}" — layer saltato`);
      continue;
    }

    const scratch = getScratch(0, cw, ch);
    scratch.ctx.drawImage(target, 0, 0);

    const params = resolveParams(def, layer.params, scale);
    try {
      def.apply(scratch.ctx, cw, ch, params);
    } catch (err) {
      console.error(`[zer0lab] errore nell'effetto "${layer.effectId}":`, err);
      continue;
    }

    ctx.save();
    ctx.globalAlpha = clamp01(layer.opacity ?? 1);
    ctx.globalCompositeOperation = blendToComposite(layer.blendMode);
    ctx.drawImage(scratch.canvas, 0, 0);
    ctx.restore();

    layers++;
  }

  // 4. LSB in coda
  if (opts.embed) {
    try {
      embedSecret(ctx, cw, ch, opts.embed);
    } catch (e) {
      console.error('[zer0lab] embedding LSB fallito:', e);
    }
  }

  return { scale, width: cw, height: ch, layers, ms: performance.now() - t0, backend: 'canvas' };
}

/* ------------------------------------------------------------------ */
/* Istogramma                                                          */
/* ------------------------------------------------------------------ */

export function computeHistogram(src: HTMLCanvasElement, side = 512) {
  const sw = Math.max(1, Math.min(side, src.width));
  const sh = Math.max(1, Math.min(side, src.height));
  const s = getScratch(9, sw, sh);
  s.ctx.clearRect(0, 0, sw, sh);
  s.ctx.drawImage(src, 0, 0, sw, sh);

  const d = s.ctx.getImageData(0, 0, sw, sh).data;
  const r = new Array(256).fill(0);
  const g = new Array(256).fill(0);
  const b = new Array(256).fill(0);
  for (let i = 0; i < d.length; i += 4) {
    r[d[i]]++;
    g[d[i + 1]]++;
    b[d[i + 2]]++;
  }
  return { r, g, b };
}
