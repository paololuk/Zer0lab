import { EffectDefinition } from './types';
import { formatStops } from './film_stock';

const num = (v: unknown, fallback: number) => {
  const n = Number(v);
  return Number.isFinite(n) ? n : fallback;
};

export const dodgeBurnEffect: EffectDefinition = {
  id: 'dodge_burn',
  name: 'Dodge & Burn (maschera locale)',
  nameKey: 'dodge.name',
  description: 'Maschera ellittica morbida per schiarire (dodge) o scurire (burn) una zona, come in camera oscura.',
  descriptionKey: 'dodge.desc',
  category: 'color',
  darkroom: true,
  parameters: {
    stops: {
      id: 'stops',
      label: 'Dodge / Burn (stop)',
      labelKey: 'dodge.param.stops',
      type: 'slider',
      min: -3,
      max: 3,
      step: 1 / 3,
      default: 0,
      format: (v) => formatStops(Number(v) || 0),
      hint: (params) => {
        const s = Math.max(-3, Math.min(3, num(params.stops, 0)));
        if (s === 0) return 'box speed';
        return (s > 0 ? 'dodge ' : 'burn ') + formatStops(s);
      },
    },
    centerX: {
      id: 'centerX',
      label: 'Centro X (%)',
      labelKey: 'dodge.param.centerX',
      type: 'slider',
      min: 0,
      max: 100,
      step: 1,
      default: 50,
    },
    centerY: {
      id: 'centerY',
      label: 'Centro Y (%)',
      labelKey: 'dodge.param.centerY',
      type: 'slider',
      min: 0,
      max: 100,
      step: 1,
      default: 50,
    },
    radiusX: {
      id: 'radiusX',
      label: 'Raggio X (%)',
      labelKey: 'dodge.param.radiusX',
      type: 'slider',
      min: 2,
      max: 100,
      step: 1,
      default: 30,
    },
    radiusY: {
      id: 'radiusY',
      label: 'Raggio Y (%)',
      labelKey: 'dodge.param.radiusY',
      type: 'slider',
      min: 2,
      max: 100,
      step: 1,
      default: 30,
    },
    angle: {
      id: 'angle',
      label: 'Rotazione (°)',
      labelKey: 'dodge.param.angle',
      type: 'slider',
      min: 0,
      max: 180,
      step: 1,
      default: 0,
    },
    feather: {
      id: 'feather',
      label: 'Sfumatura (%)',
      labelKey: 'dodge.param.feather',
      type: 'slider',
      min: 0,
      max: 100,
      step: 1,
      default: 50,
    },
  },
  apply: (ctx, width, height, params) => {
    const stops = Math.max(-3, Math.min(3, num(params.stops, 0)));
    if (stops === 0) return;

    const cx = (Math.max(0, Math.min(100, num(params.centerX, 50))) / 100) * width;
    const cy = (Math.max(0, Math.min(100, num(params.centerY, 50))) / 100) * height;
    const rx = Math.max(1, (Math.max(0, Math.min(100, num(params.radiusX, 30))) / 100) * width);
    const ry = Math.max(1, (Math.max(0, Math.min(100, num(params.radiusY, 30))) / 100) * height);
    const ang = (num(params.angle, 0) * Math.PI) / 180;
    const ca = Math.cos(ang);
    const sa = Math.sin(ang);
    const feather = Math.max(0, Math.min(1, num(params.feather, 50) / 100));
    const inner = 1 - feather;

    const imgData = ctx.getImageData(0, 0, width, height);
    const d = imgData.data;

    for (let y = 0; y < height; y++) {
      const dy = y + 0.5 - cy;
      for (let x = 0; x < width; x++) {
        const dx = x + 0.5 - cx;
        const xr = dx * ca + dy * sa;
        const yr = -dx * sa + dy * ca;
        const dist = Math.sqrt((xr / rx) * (xr / rx) + (yr / ry) * (yr / ry));

        let w = 0;
        if (dist <= inner) {
          w = 1;
        } else if (dist < 1) {
          const t = (1 - dist) / Math.max(feather, 1e-4);
          w = t * t * (3 - 2 * t);
        }
        if (w <= 0) continue;

        const gain = Math.pow(2, stops * w);
        const i = (y * width + x) * 4;
        d[i] = Math.min(255, Math.max(0, d[i] * gain));
        d[i + 1] = Math.min(255, Math.max(0, d[i + 1] * gain));
        d[i + 2] = Math.min(255, Math.max(0, d[i + 2] * gain));
      }
    }

    ctx.putImageData(imgData, 0, 0);
  },
};
