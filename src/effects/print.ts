import { EffectDefinition } from './types';
import { formatStops } from './film_stock';

const num = (v: unknown, fallback: number) => {
  const n = Number(v);
  return Number.isFinite(n) ? n : fallback;
};

const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));

export function printContrast(grade: number): number {
  return 1 + (clamp(grade, 0, 5) - 2.5) * 0.18;
}

export const printEffect: EffectDefinition = {
  id: 'print',
  name: 'Stampa / Ingranditore',
  nameKey: 'print.name',
  description: 'Stampa ottica: grado carta, esposizione, caduta di luce e morbidezza della lente.',
  descriptionKey: 'print.desc',
  category: 'color',
  darkroom: true,
  parameters: {
    grade: {
      id: 'grade',
      label: 'Grado carta',
      labelKey: 'print.param.grade',
      type: 'slider',
      min: 0,
      max: 5,
      step: 0.5,
      default: 2.5,
      format: (v) => Number(v).toFixed(1),
      hint: (params) => {
        const c = printContrast(num(params.grade, 2.5));
        return `${c.toFixed(2)}× · ${c < 0.98 ? 'soft' : c > 1.02 ? 'hard' : 'normal'}`;
      },
    },
    exposure: {
      id: 'exposure',
      label: 'Esposizione (stop)',
      labelKey: 'print.param.exposure',
      type: 'slider',
      min: -3,
      max: 3,
      step: 1 / 3,
      default: 0,
      format: (v) => formatStops(Number(v) || 0),
      hint: (params) => {
        const e = clamp(num(params.exposure, 0), -3, 3);
        return `${Math.pow(2, e).toFixed(2)}×`;
      },
    },
    falloff: {
      id: 'falloff',
      label: 'Caduta di luce (%)',
      labelKey: 'print.param.falloff',
      type: 'slider',
      min: 0,
      max: 100,
      step: 1,
      default: 20,
      format: (v) => `${Math.round(Number(v))}%`,
    },
    softness: {
      id: 'softness',
      label: 'Morbidezza lente (px)',
      labelKey: 'print.param.softness',
      type: 'slider',
      min: 0,
      max: 10,
      step: 0.5,
      default: 0,
      format: (v) => `${Number(v).toFixed(1)} px`,
    },
    paper: {
      id: 'paper',
      label: 'Carta',
      labelKey: 'print.param.paper',
      type: 'select',
      default: 'neutral',
      options: [
        { label: 'Neutra', value: 'neutral', labelKey: 'print.paper.neutral' },
        { label: 'Calda', value: 'warm', labelKey: 'print.paper.warm' },
        { label: 'Fredda', value: 'cool', labelKey: 'print.paper.cool' },
      ],
    },
  },
  apply: (ctx, width, height, params) => {
    const grade = clamp(num(params.grade, 2.5), 0, 5);
    const exposure = clamp(num(params.exposure, 0), -3, 3);
    const falloff = clamp(num(params.falloff, 20), 0, 100) / 100;
    const softness = clamp(num(params.softness, 0), 0, 10);
    const paper = params.paper === 'warm' || params.paper === 'cool' ? params.paper : 'neutral';
    const contrast = printContrast(grade);
    const gain = Math.pow(2, exposure);

    if (softness > 0) {
      const blurred = ctx.getImageData(0, 0, width, height);
      const tmp = document.createElement('canvas');
      tmp.width = width;
      tmp.height = height;
      const tctx = tmp.getContext('2d');
      if (tctx) {
        tctx.putImageData(blurred, 0, 0);
        ctx.save();
        ctx.filter = `blur(${softness}px)`;
        ctx.clearRect(0, 0, width, height);
        ctx.drawImage(tmp, 0, 0);
        ctx.restore();
      }
    }

    const imgData = ctx.getImageData(0, 0, width, height);
    const px = imgData.data;
    const maxDist = Math.SQRT1_2;

    for (let y = 0; y < height; y++) {
      const v = (y + 0.5) / height;
      for (let x = 0; x < width; x++) {
        const u = (x + 0.5) / width;
        const d = Math.sqrt((u - 0.5) * (u - 0.5) + (v - 0.5) * (v - 0.5)) / maxDist;
        const vign = 1 - falloff * d * d;

        const i = (y * width + x) * 4;
        let r = clamp((px[i] / 255) * gain, 0, 1);
        let g = clamp((px[i + 1] / 255) * gain, 0, 1);
        let b = clamp((px[i + 2] / 255) * gain, 0, 1);

        r = clamp((r - 0.5) * contrast + 0.5, 0, 1);
        g = clamp((g - 0.5) * contrast + 0.5, 0, 1);
        b = clamp((b - 0.5) * contrast + 0.5, 0, 1);

        if (paper === 'warm') {
          r = Math.min(1, r * 1.04);
          b *= 0.96;
        } else if (paper === 'cool') {
          b = Math.min(1, b * 1.04);
          r *= 0.96;
        }

        px[i] = Math.round(clamp(r * vign, 0, 1) * 255);
        px[i + 1] = Math.round(clamp(g * vign, 0, 1) * 255);
        px[i + 2] = Math.round(clamp(b * vign, 0, 1) * 255);
      }
    }

    ctx.putImageData(imgData, 0, 0);
  },
};
