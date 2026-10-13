import { EffectDefinition } from './types';

// ---------------------------------------------------------------------------
// Film Stock — emulazione pellicola PARAMETRICA (Livello A/B, "d'autore")
// ---------------------------------------------------------------------------
// Un profilo = una trasformazione colore (curva + guadagno + temperatura/tinta
// + saturazione + split-tone + lift). Niente LUT di terzi: sono NOSTRI profili.
// È la parte "colore" del profilo; la grana e la halation si aggiungono come
// layer separati (lo stack non-distruttivo).
// ---------------------------------------------------------------------------

export interface FilmParams {
  lift: number;      // solleva le ombre (faded/expired)
  gain: number;      // esposizione/guadagno
  gamma: number;     // curva di gamma
  contrast: number;  // forza della S-curve (1 = neutra)
  temp: number;      // -1 freddo .. +1 caldo (R/B)
  tint: number;      // -1 verde .. +1 magenta (G)
  sat: number;       // saturazione (0 = B/N)
  sTint: [number, number, number]; // tinta nelle ombre (moltiplicatori)
  hTint: [number, number, number]; // tinta nelle luci (moltiplicatori)
  /** Duotone pieno (per processi alternativi): [ombra, luce] in 0..1. Se presente,
   *  la luminanza viene mappata tra i due colori (sostituisce sat/tinte). */
  duotone?: [[number, number, number], [number, number, number]];
}

export interface FilmProfile {
  id: string;
  name: string;
  family: string;
  params: FilmParams;
}

/** Trasformazione colore di un profilo su un pixel 0..1. */
export function applyFilmProfile(rgb: [number, number, number], p: FilmParams): [number, number, number] {
  const cl = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);
  let r = cl(rgb[0]), g = cl(rgb[1]), b = cl(rgb[2]);

  // S-curve (contrasto)
  const k = p.contrast - 1;
  if (k !== 0) {
    const s = (x: number) => x * x * (3 - 2 * x);
    r += (s(r) - r) * k; g += (s(g) - g) * k; b += (s(b) - b) * k;
  }
  // gamma
  const ig = 1 / p.gamma;
  r = Math.pow(cl(r), ig); g = Math.pow(cl(g), ig); b = Math.pow(cl(b), ig);
  // guadagno
  r *= p.gain; g *= p.gain; b *= p.gain;
  // temperatura / tinta
  r *= 1 + p.temp * 0.20; b *= 1 - p.temp * 0.20;
  g *= 1 + p.tint * 0.15; r *= 1 - p.tint * 0.07; b *= 1 - p.tint * 0.07;
  // saturazione attorno alla luminanza
  const l = cl(0.299 * r + 0.587 * g + 0.114 * b);
  r = l + (r - l) * p.sat; g = l + (g - l) * p.sat; b = l + (b - l) * p.sat;
  // split-tone (tinta distinta in ombre e luci)
  const wS = Math.pow(1 - l, 1.5);
  const wH = Math.pow(l, 1.5);
  r *= 1 + (p.sTint[0] - 1) * wS + (p.hTint[0] - 1) * wH;
  g *= 1 + (p.sTint[1] - 1) * wS + (p.hTint[1] - 1) * wH;
  b *= 1 + (p.sTint[2] - 1) * wS + (p.hTint[2] - 1) * wH;
  // lift ombre
  r += p.lift * (1 - l); g += p.lift * (1 - l); b += p.lift * (1 - l);

  // duotone (processi alternativi): mappa la luminanza tra due colori
  if (p.duotone) {
    const l2 = cl(0.299 * r + 0.587 * g + 0.114 * b);
    const [s, h] = p.duotone;
    r = s[0] + (h[0] - s[0]) * l2;
    g = s[1] + (h[1] - s[1]) * l2;
    b = s[2] + (h[2] - s[2]) * l2;
  }

  return [cl(r), cl(g), cl(b)];
}

const P = (
  lift: number, gain: number, gamma: number, contrast: number,
  temp: number, tint: number, sat: number,
  sTint: [number, number, number], hTint: [number, number, number],
): FilmParams => ({ lift, gain, gamma, contrast, temp, tint, sat, sTint, hTint });

/** I 15 profili (bozza d'autore — da rifinire a occhio). */
export const FILM_PROFILES: FilmProfile[] = [
  // --- Negativi colore ---
  { id: 'ambra400', name: 'Ambra 400', family: 'Negativi', params: P(0.02, 1.04, 0.98, 1.15, 0.45, 0.00, 1.15, [1.10, 0.95, 0.82], [1.08, 1.00, 0.90]) },
  { id: 'verde400h', name: 'Verde 400H', family: 'Negativi', params: P(0.03, 1.00, 1.00, 0.98, -0.15, 0.12, 0.95, [0.96, 1.02, 1.02], [1.00, 1.02, 1.00]) },
  { id: 'rosso100', name: 'Rosso 100', family: 'Negativi', params: P(0.00, 1.02, 1.00, 1.20, 0.10, -0.03, 1.30, [1.02, 0.99, 0.99], [1.02, 1.00, 1.00]) },
  { id: 'ambra160', name: 'Ambra 160', family: 'Negativi', params: P(0.01, 1.02, 1.00, 1.07, 0.28, 0.00, 1.10, [1.05, 1.00, 0.93], [1.03, 1.00, 0.97]) },
  { id: 'cine800t', name: 'Cine Tungsteno 800', family: 'Negativi', params: P(0.02, 1.00, 0.96, 1.08, -0.12, -0.05, 1.05, [0.90, 1.00, 1.10], [1.06, 0.99, 0.92]) },
  { id: 'cine250d', name: 'Cine Luce 250', family: 'Negativi', params: P(0.01, 1.00, 1.00, 1.05, 0.06, 0.00, 1.05, [1.00, 1.00, 1.02], [1.02, 1.00, 0.99]) },
  // --- Diapositive ---
  { id: 'diacromo64', name: 'Dia Cromo 64', family: 'Diapositive', params: P(0.00, 1.00, 1.05, 1.22, 0.05, 0.00, 1.30, [1.00, 0.98, 1.00], [1.03, 1.00, 1.00]) },
  { id: 'dianeutra100', name: 'Dia Neutra 100', family: 'Diapositive', params: P(0.00, 1.03, 1.00, 1.12, 0.00, 0.00, 1.22, [1.00, 1.00, 1.00], [1.00, 1.00, 1.00]) },
  // --- Speciali / epoche ---
  { id: 'scaduta90', name: 'Scaduta 90', family: 'Speciali', params: P(0.10, 0.98, 1.08, 0.85, -0.05, 0.15, 0.80, [1.00, 1.02, 0.90], [1.02, 1.03, 0.92]) },
  { id: 'xpro200', name: 'X-Pro 200', family: 'Speciali', params: P(0.03, 1.02, 1.02, 1.35, -0.05, 0.20, 1.30, [0.90, 1.05, 1.10], [1.12, 1.05, 0.90]) },
  { id: 'redscale100', name: 'Redscale 100', family: 'Speciali', params: P(0.02, 1.00, 1.00, 1.05, 0.80, 0.05, 1.10, [1.15, 0.90, 0.75], [1.20, 0.95, 0.70]) },
  { id: 'istantanea', name: 'Istantanea', family: 'Speciali', params: P(0.09, 1.00, 1.05, 0.92, -0.02, 0.00, 1.10, [0.85, 0.96, 1.18], [1.12, 1.03, 0.88]) },
  // --- Bianco e nero ---
  { id: 'bn400', name: 'B/N 400', family: 'Bianco e nero', params: P(0.00, 1.00, 1.00, 1.15, 0.00, 0.00, 0.00, [1.00, 1.00, 1.00], [1.00, 1.00, 1.00]) },
  // --- Processi alternativi ---
  { id: 'ciano', name: 'Ciano', family: 'Alternativi', params: { ...P(0.02, 1.00, 1.00, 1.15, -0.30, 0.05, 0.20, [1.05, 1.05, 1.25], [0.95, 1.00, 1.15]), duotone: [[0.05, 0.14, 0.32], [0.86, 0.95, 0.99]] } },
  { id: 'sepia', name: 'Sepia d\'epoca', family: 'Alternativi', params: { ...P(0.04, 1.00, 1.02, 0.98, 0.35, 0.05, 0.15, [1.08, 1.00, 0.85], [1.06, 1.00, 0.88]), duotone: [[0.14, 0.09, 0.05], [0.98, 0.93, 0.79]] } },
];

export const filmStockEffect: EffectDefinition = {
  id: 'film_stock',
  name: 'Film Stock (emulazione pellicola)',
  description: 'Profili pellicola parametrici: negativo, diapositiva, expired, cross-process, B/N, processi alternativi.',
  category: 'color',
  parameters: {
    stock: {
      id: 'stock',
      label: 'Profilo pellicola',
      type: 'select',
      default: 'ambra400',
      options: FILM_PROFILES.map((p) => ({ label: `${p.name} — ${p.family}`, value: p.id })),
    },
    intensity: {
      id: 'intensity',
      label: 'Intensità profilo (%)',
      type: 'slider',
      min: 0, max: 100, step: 1, default: 100,
    },
  },
  apply: (ctx, width, height, params) => {
    let prof = FILM_PROFILES[0];
    const found = FILM_PROFILES.find((p) => p.id === params.stock);
    if (found) prof = found;
    const mix = Math.min(1, Math.max(0, (Number(params.intensity) ?? 100) / 100));

    const imgData = ctx.getImageData(0, 0, width, height);
    const d = imgData.data;
    for (let i = 0; i < d.length; i += 4) {
      const out = applyFilmProfile([d[i] / 255, d[i + 1] / 255, d[i + 2] / 255], prof.params);
      d[i]     = Math.round((d[i]     / 255 * (1 - mix) + out[0] * mix) * 255);
      d[i + 1] = Math.round((d[i + 1] / 255 * (1 - mix) + out[1] * mix) * 255);
      d[i + 2] = Math.round((d[i + 2] / 255 * (1 - mix) + out[2] * mix) * 255);
    }
    ctx.putImageData(imgData, 0, 0);
  },
};
