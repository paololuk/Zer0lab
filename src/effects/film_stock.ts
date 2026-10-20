import { EffectDefinition } from './types';

// ---------------------------------------------------------------------------
// Film Stock — emulazione pellicola PARAMETRICA (Livello A/B, "d'autore")
// ---------------------------------------------------------------------------
// Un profilo = COLORE (curva + guadagno + gamma + contrasto + temp/tinta +
// saturazione + split-tone + lift + duotone) + GRANA + HALATION.
// Niente LUT di terzi: sono NOSTRI profili.
// ---------------------------------------------------------------------------

export interface FilmParams {
  // --- colore ---
  lift: number; gain: number; gamma: number; contrast: number;
  temp: number; tint: number; sat: number;
  sTint: [number, number, number]; hTint: [number, number, number];
  duotone?: [[number, number, number], [number, number, number]];
  // --- grana ---
  grain: number;       // 0..1 quantità
  grainSize: number;   // frazione di larghezza (es. 0.0015)
  // --- halation ---
  halAmt: number;      // ~0..1.2 intensità
  halRadius: number;   // frazione di larghezza (es. 0.008)
  halTint: [number, number, number]; // moltiplicatori colore (es. [1.4,0.5,0.25])
}

export interface FilmProfile {
  id: string;
  name: string;
  family: string;
  params: FilmParams;
}

/** Trasformazione COLORE di un profilo su un pixel 0..1. */
export function applyFilmProfile(rgb: [number, number, number], p: FilmParams): [number, number, number] {
  const cl = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);
  let r = cl(rgb[0]), g = cl(rgb[1]), b = cl(rgb[2]);

  const k = p.contrast - 1;
  if (k !== 0) {
    const s = (x: number) => x * x * (3 - 2 * x);
    r += (s(r) - r) * k; g += (s(g) - g) * k; b += (s(b) - b) * k;
  }
  const ig = 1 / p.gamma;
  r = Math.pow(cl(r), ig); g = Math.pow(cl(g), ig); b = Math.pow(cl(b), ig);
  r *= p.gain; g *= p.gain; b *= p.gain;
  r *= 1 + p.temp * 0.20; b *= 1 - p.temp * 0.20;
  g *= 1 + p.tint * 0.15; r *= 1 - p.tint * 0.07; b *= 1 - p.tint * 0.07;
  const l = cl(0.299 * r + 0.587 * g + 0.114 * b);
  r = l + (r - l) * p.sat; g = l + (g - l) * p.sat; b = l + (b - l) * p.sat;
  const wS = Math.pow(1 - l, 1.5);
  const wH = Math.pow(l, 1.5);
  r *= 1 + (p.sTint[0] - 1) * wS + (p.hTint[0] - 1) * wH;
  g *= 1 + (p.sTint[1] - 1) * wS + (p.hTint[1] - 1) * wH;
  b *= 1 + (p.sTint[2] - 1) * wS + (p.hTint[2] - 1) * wH;
  r += p.lift * (1 - l); g += p.lift * (1 - l); b += p.lift * (1 - l);

  if (p.duotone) {
    const l2 = cl(0.299 * r + 0.587 * g + 0.114 * b);
    const [s, h] = p.duotone;
    r = s[0] + (h[0] - s[0]) * l2;
    g = s[1] + (h[1] - s[1]) * l2;
    b = s[2] + (h[2] - s[2]) * l2;
  }
  return [cl(r), cl(g), cl(b)];
}

// P = colore ; GH = grana + halation
const P = (
  lift: number, gain: number, gamma: number, contrast: number,
  temp: number, tint: number, sat: number,
  sTint: [number, number, number], hTint: [number, number, number],
): Omit<FilmParams, 'grain' | 'grainSize' | 'halAmt' | 'halRadius' | 'halTint'> =>
  ({ lift, gain, gamma, contrast, temp, tint, sat, sTint, hTint });

const GH = (grain: number, grainSize: number, halAmt: number, halRadius: number, halTint: [number, number, number]) =>
  ({ grain, grainSize, halAmt, halRadius, halTint });

/** ISO di base di ogni profilo (il tiraggio è in stop: ISO effettivo = base · 2^stop). */
export const BASE_ISO: Record<string, number> = {
  ambra400: 400, verde400h: 400, rosso100: 100, ambra160: 160, cine800t: 800, cine250d: 250,
  diacromo64: 64, dianeutra100: 100, scaduta90: 100, xpro200: 200, redscale100: 100,
  istantanea: 640, bn400: 400, ciano: 100, sepia: 100,
};

const STOP_FRACTIONS = ['', '⅓', '⅔'];

export function formatStops(stop: number): string {
  const n = Math.round(Math.abs(stop) * 3);
  const whole = Math.floor(n / 3);
  const frac = n % 3;
  const body = `${whole > 0 ? whole : ''}${STOP_FRACTIONS[frac]}`;
  if (!body) return '0';
  return (stop < 0 ? '−' : '+') + body;
}

const ISO_SCALE = [
  25, 32, 40, 50, 64, 80, 100, 125, 160, 200, 250, 320, 400, 500, 640, 800,
  1000, 1250, 1600, 2000, 2500, 3200, 4000, 5000, 6400, 8000, 10000, 12800,
  16000, 20000, 25600, 32000, 40000, 51200, 64000, 80000, 102400,
];

function snapIso(value: number): number {
  if (value < ISO_SCALE[0]) return Math.max(1, Math.round(value));
  if (value > ISO_SCALE[ISO_SCALE.length - 1]) return Math.round(value / 100) * 100;
  let best = ISO_SCALE[0];
  let bestDist = Infinity;
  for (const v of ISO_SCALE) {
    const dist = Math.abs(Math.log(value / v));
    if (dist < bestDist) { bestDist = dist; best = v; }
  }
  return best;
}

export function effectiveIso(stock: string | undefined, stop: number): number {
  const base = BASE_ISO[stock ?? 'ambra400'] ?? 400;
  return snapIso(base * Math.pow(2, stop));
}

/** I 15 profili (bozza d'autore — da rifinire a occhio). */
export const FILM_PROFILES: FilmProfile[] = [
  // --- Negativi colore ---
  { id: 'ambra400', name: 'Ambra 400', family: 'Negativi', params: { ...P(0.02, 1.04, 0.98, 1.15, 0.45, 0.00, 1.15, [1.10, 0.95, 0.82], [1.08, 1.00, 0.90]), ...GH(0.25, 0.0015, 0.20, 0.005, [1.4, 0.6, 0.35]) } },
  { id: 'verde400h', name: 'Verde 400H', family: 'Negativi', params: { ...P(0.03, 1.00, 1.00, 0.98, -0.15, 0.12, 0.95, [0.96, 1.02, 1.02], [1.00, 1.02, 1.00]), ...GH(0.20, 0.0013, 0.15, 0.005, [1.3, 0.7, 0.7]) } },
  { id: 'rosso100', name: 'Rosso 100', family: 'Negativi', params: { ...P(0.00, 1.02, 1.00, 1.20, 0.10, -0.03, 1.30, [1.02, 0.99, 0.99], [1.02, 1.00, 1.00]), ...GH(0.15, 0.0012, 0.10, 0.004, [1.4, 0.6, 0.35]) } },
  { id: 'ambra160', name: 'Ambra 160', family: 'Negativi', params: { ...P(0.01, 1.02, 1.00, 1.07, 0.28, 0.00, 1.10, [1.05, 1.00, 0.93], [1.03, 1.00, 0.97]), ...GH(0.12, 0.0012, 0.06, 0.004, [1.4, 0.6, 0.4]) } },
  { id: 'cine800t', name: 'Cine Tungsteno 800', family: 'Negativi', params: { ...P(0.02, 1.00, 0.96, 1.08, -0.12, -0.05, 1.05, [0.90, 1.00, 1.10], [1.06, 0.99, 0.92]), ...GH(0.40, 0.0022, 0.95, 0.010, [1.5, 0.45, 0.20]) } },
  { id: 'cine250d', name: 'Cine Luce 250', family: 'Negativi', params: { ...P(0.01, 1.00, 1.00, 1.05, 0.06, 0.00, 1.05, [1.00, 1.00, 1.02], [1.02, 1.00, 0.99]), ...GH(0.30, 0.0020, 0.45, 0.008, [1.4, 0.55, 0.30]) } },
  // --- Diapositive ---
  { id: 'diacromo64', name: 'Dia Cromo 64', family: 'Diapositive', params: { ...P(0.00, 1.00, 1.05, 1.22, 0.05, 0.00, 1.30, [1.00, 0.98, 1.00], [1.03, 1.00, 1.00]), ...GH(0.10, 0.0011, 0.00, 0.004, [1.4, 0.6, 0.3]) } },
  { id: 'dianeutra100', name: 'Dia Neutra 100', family: 'Diapositive', params: { ...P(0.00, 1.03, 1.00, 1.12, 0.00, 0.00, 1.22, [1.00, 1.00, 1.00], [1.00, 1.00, 1.00]), ...GH(0.10, 0.0011, 0.00, 0.004, [1.4, 0.6, 0.3]) } },
  // --- Speciali / epoche ---
  { id: 'scaduta90', name: 'Scaduta 90', family: 'Speciali', params: { ...P(0.10, 0.98, 1.08, 0.85, -0.05, 0.15, 0.80, [1.00, 1.02, 0.90], [1.02, 1.03, 0.92]), ...GH(0.45, 0.0024, 0.20, 0.006, [1.4, 0.7, 0.4]) } },
  { id: 'xpro200', name: 'X-Pro 200', family: 'Speciali', params: { ...P(0.03, 1.02, 1.02, 1.35, -0.05, 0.20, 1.30, [0.90, 1.05, 1.10], [1.12, 1.05, 0.90]), ...GH(0.45, 0.0022, 0.25, 0.007, [1.4, 0.5, 0.5]) } },
  { id: 'redscale100', name: 'Redscale 100', family: 'Speciali', params: { ...P(0.02, 1.00, 1.00, 1.05, 0.80, 0.05, 1.10, [1.15, 0.90, 0.75], [1.20, 0.95, 0.70]), ...GH(0.30, 0.0020, 0.30, 0.006, [1.5, 0.5, 0.2]) } },
  { id: 'istantanea', name: 'Istantanea', family: 'Speciali', params: { ...P(0.09, 1.00, 1.05, 0.92, -0.02, 0.00, 1.10, [0.85, 0.96, 1.18], [1.12, 1.03, 0.88]), ...GH(0.18, 0.0016, 0.25, 0.006, [1.3, 0.6, 0.4]) } },
  // --- Bianco e nero ---
  { id: 'bn400', name: 'B/N 400', family: 'Bianco e nero', params: { ...P(0.00, 1.00, 1.00, 1.15, 0.00, 0.00, 0.00, [1.00, 1.00, 1.00], [1.00, 1.00, 1.00]), ...GH(0.55, 0.0022, 0.00, 0.005, [1.0, 1.0, 1.0]) } },
  // --- Processi alternativi ---
  { id: 'ciano', name: 'Ciano', family: 'Alternativi', params: { ...P(0.02, 1.00, 1.00, 1.15, -0.30, 0.05, 0.20, [1.05, 1.05, 1.25], [0.95, 1.00, 1.15]), ...GH(0.30, 0.0020, 0.00, 0.005, [1.0, 1.0, 1.0]), duotone: [[0.05, 0.14, 0.32], [0.86, 0.95, 0.99]] } },
  { id: 'sepia', name: 'Sepia d\'epoca', family: 'Alternativi', params: { ...P(0.04, 1.00, 1.02, 0.98, 0.35, 0.05, 0.15, [1.08, 1.00, 0.85], [1.06, 1.00, 0.88]), ...GH(0.35, 0.0020, 0.00, 0.005, [1.0, 1.0, 1.0]), duotone: [[0.14, 0.09, 0.05], [0.98, 0.93, 0.79]] } },
];

const HT = 185; // soglia alte luci per la halation

export const filmStockEffect: EffectDefinition = {
  id: 'film_stock',
  name: 'Film Stock (emulazione pellicola)',
  description: 'Profili pellicola parametrici: colore + grana + halation. Negativo, diapositiva, expired, cross-process, B/N, processi alternativi.',
  category: 'color',
  darkroom: true,
  parameters: {
    stock: {
      id: 'stock',
      label: 'Profilo pellicola',
      type: 'select',
      default: 'ambra400',
      options: FILM_PROFILES.map((p) => ({ label: `${p.name} — ${p.family}`, value: p.id })),
    },
    intensity: { id: 'intensity', label: 'Intensità profilo (%)', type: 'slider', min: 0, max: 100, step: 1, default: 100 },
    tiraggio: {
      id: 'tiraggio', label: 'Tiraggio (push/pull)', type: 'slider', min: -3, max: 3, step: 1 / 3, default: 0,
      format: (v) => formatStops(Number(v) || 0),
      hint: (params) => {
        const stop = Math.max(-3, Math.min(3, Number(params.tiraggio) || 0));
        const iso = effectiveIso(params.stock, stop);
        const mode = stop === 0 ? 'box speed' : (stop > 0 ? 'push ' : 'pull ') + formatStops(stop);
        return `ISO ${iso} · ${mode}`;
      },
    },
    grain: { id: 'grain', label: 'Grana (%)', type: 'slider', min: 0, max: 200, step: 5, default: 100 },
    halation: { id: 'halation', label: 'Halation (%)', type: 'slider', min: 0, max: 200, step: 5, default: 100 },
  },
  apply: (ctx, width, height, params) => {
    let prof = FILM_PROFILES[0];
    const found = FILM_PROFILES.find((p) => p.id === params.stock);
    if (found) prof = found;
    const p = prof.params;

    const mix = Math.min(1, Math.max(0, (Number(params.intensity) ?? 100) / 100));
    const halMul = Math.min(2, Math.max(0, (Number(params.halation) ?? 100) / 100));
    const push = Math.max(-3, Math.min(3, Number(params.tiraggio) || 0));

    // TIRAGGIO (push/pull): più contrasto, più grana, saturazione e alte luci che sfondano.
    const grainPush = Math.max(0, 1 + Math.max(push, 0) * 0.30 + Math.min(push, 0) * 0.30);
    const grainMul = Math.min(2, Math.max(0, (Number(params.grain) ?? 100) / 100)) * grainPush;
    const pp: FilmParams = { ...p, contrast: p.contrast + push * 0.12, sat: Math.max(0, p.sat * (1 + push * 0.06)) };
    const blow = Math.max(0, push) * 0.13;
    const smooth = (x: number) => { const t = Math.min(1, Math.max(0, (x - 0.6) / 0.4)); return t * t * (3 - 2 * t); };

    const imgData = ctx.getImageData(0, 0, width, height);
    const d = imgData.data;
    const cl = (x: number) => (x < 0 ? 0 : x > 255 ? 255 : x);

    // 1) COLORE (+ tiraggio)
    for (let i = 0; i < d.length; i += 4) {
      let o = applyFilmProfile([d[i] / 255, d[i + 1] / 255, d[i + 2] / 255], pp);
      if (blow > 0) o = [o[0] + blow * smooth(o[0]), o[1] + blow * smooth(o[1]), o[2] + blow * smooth(o[2])];
      d[i]     = cl(d[i]     * (1 - mix) + o[0] * 255 * mix);
      d[i + 1] = cl(d[i + 1] * (1 - mix) + o[1] * 255 * mix);
      d[i + 2] = cl(d[i + 2] * (1 - mix) + o[2] * 255 * mix);
    }

    // 2) HALATION (alone attorno alle alte luci)
    const amt = p.halAmt * halMul;
    if (amt > 0.001) {
      const R = Math.max(1, Math.round(p.halRadius * width));
      const hl = new Float32Array(width * height * 3);
      for (let i = 0, k = 0; i < d.length; i += 4, k += 3) {
        const luma = d[i] * 0.299 + d[i + 1] * 0.587 + d[i + 2] * 0.114;
        if (luma > HT) {
          const f = (luma - HT) / (255 - HT);
          hl[k] = d[i] * f; hl[k + 1] = d[i + 1] * f; hl[k + 2] = d[i + 2] * f;
        }
      }
      const bl = new Float32Array(width * height * 3);
      for (let y = 0; y < height; y++) {
        for (let x = 0; x < width; x++) {
          let rS = 0, gS = 0, bS = 0, n = 0;
          for (let dy = -R; dy <= R; dy++) {
            const ny = y + dy; if (ny < 0 || ny >= height) continue;
            for (let dx = -R; dx <= R; dx++) {
              const nx = x + dx; if (nx < 0 || nx >= width) continue;
              const k = (ny * width + nx) * 3;
              rS += hl[k]; gS += hl[k + 1]; bS += hl[k + 2]; n++;
            }
          }
          const k = (y * width + x) * 3;
          bl[k] = rS / n; bl[k + 1] = gS / n; bl[k + 2] = bS / n;
        }
      }
      for (let i = 0, k = 0; i < d.length; i += 4, k += 3) {
        const gR = bl[k] * p.halTint[0] * amt;
        const gG = bl[k + 1] * p.halTint[1] * amt;
        const gB = bl[k + 2] * p.halTint[2] * amt;
        if (gR > 1 || gG > 1 || gB > 1) {
          d[i] = cl(d[i] + gR); d[i + 1] = cl(d[i + 1] + gG); d[i + 2] = cl(d[i + 2] + gB);
        }
      }
    }

    // 3) GRANA
    const gAmt = p.grain * grainMul;
    if (gAmt > 0.001) {
      const B = Math.max(1, Math.round(p.grainSize * width));
      for (let by = 0; by < height; by += B) {
        for (let bx = 0; bx < width; bx += B) {
          const noise = (Math.random() - 0.5) * 255 * gAmt * 0.16;
          const yEnd = Math.min(by + B, height), xEnd = Math.min(bx + B, width);
          for (let y = by; y < yEnd; y++) {
            let i = (y * width + bx) * 4;
            for (let x = bx; x < xEnd; x++, i += 4) {
              const l = (d[i] * 0.299 + d[i + 1] * 0.587 + d[i + 2] * 0.114) / 255;
              const w = 0.4 + 0.6 * (1 - Math.abs(2 * l - 1));
              const n = noise * w;
              d[i] = cl(d[i] + n); d[i + 1] = cl(d[i + 1] + n); d[i + 2] = cl(d[i + 2] + n);
            }
          }
        }
      }
    }

    ctx.putImageData(imgData, 0, 0);
  },
};
