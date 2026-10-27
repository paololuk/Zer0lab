import { EffectDefinition } from './types';

const num = (v: unknown, fallback: number) => {
  const n = Number(v);
  return Number.isFinite(n) ? n : fallback;
};

const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));

export function developmentFactor(time: number, temperature: number, agitation: number): number {
  const t = clamp(time, 0, 30);
  const temp = clamp(temperature, 15, 25);
  const agit = clamp(agitation, 0, 100) / 100;
  return (t / 8) * Math.pow(2, (temp - 20) / 10) * (0.6 + 0.8 * agit);
}

const hash = (x: number, y: number) => {
  const s = Math.sin(x * 12.9898 + y * 78.233) * 43758.5453;
  return s - Math.floor(s);
};

export const developmentEffect: EffectDefinition = {
  id: 'development',
  name: 'Sviluppo (tempo/temperatura)',
  nameKey: 'development.name',
  description: 'Sviluppo a tempo: tempo, temperatura e agitazione cambiano densità, contrasto e grana. 8 s · 20 °C · 50% = nominale.',
  descriptionKey: 'development.desc',
  category: 'color',
  darkroom: true,
  parameters: {
    time: {
      id: 'time',
      label: 'Tempo di sviluppo (s)',
      labelKey: 'development.param.time',
      type: 'slider',
      min: 0,
      max: 30,
      step: 0.5,
      default: 8,
      format: (v) => `${Number(v).toFixed(1)} s`,
      hint: (params) => {
        const d = developmentFactor(
          num(params.time, 8),
          num(params.temperature, 20),
          num(params.agitation, 50),
        );
        const status = Math.abs(d - 1) < 0.05 ? 'nominal' : d > 1 ? 'over' : 'under';
        return `${d.toFixed(2)}× · ${status}`;
      },
    },
    temperature: {
      id: 'temperature',
      label: 'Temperatura (°C)',
      labelKey: 'development.param.temperature',
      type: 'slider',
      min: 15,
      max: 25,
      step: 0.5,
      default: 20,
      format: (v) => `${Number(v).toFixed(1)} °C`,
    },
    agitation: {
      id: 'agitation',
      label: 'Agitazione (%)',
      labelKey: 'development.param.agitation',
      type: 'slider',
      min: 0,
      max: 100,
      step: 1,
      default: 50,
      format: (v) => `${Math.round(Number(v))}%`,
    },
  },
  apply: (ctx, width, height, params) => {
    const d = developmentFactor(
      num(params.time, 8),
      num(params.temperature, 20),
      num(params.agitation, 50),
    );
    const k = clamp(d - 1, -0.75, 1.5);
    if (Math.abs(k) < 1e-4) return;

    const contrast = 1 + 0.35 * k;
    const gamma = 1 + 0.25 * k;
    const grain = 0.07 * Math.max(0, k);

    const imgData = ctx.getImageData(0, 0, width, height);
    const px = imgData.data;

    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const i = (y * width + x) * 4;

        let r = px[i] / 255;
        let g = px[i + 1] / 255;
        let b = px[i + 2] / 255;

        r = Math.pow(clamp((r - 0.5) * contrast + 0.5, 0, 1), gamma);
        g = Math.pow(clamp((g - 0.5) * contrast + 0.5, 0, 1), gamma);
        b = Math.pow(clamp((b - 0.5) * contrast + 0.5, 0, 1), gamma);

        if (grain > 0) {
          const l = r * 0.299 + g * 0.587 + b * 0.114;
          const w = 0.4 + 0.6 * (1 - Math.abs(2 * l - 1));
          const n = (hash(x, y) - 0.5) * grain * w;
          r = clamp(r + n, 0, 1);
          g = clamp(g + n, 0, 1);
          b = clamp(b + n, 0, 1);
        }

        px[i] = Math.round(r * 255);
        px[i + 1] = Math.round(g * 255);
        px[i + 2] = Math.round(b * 255);
      }
    }

    ctx.putImageData(imgData, 0, 0);
  },
};
