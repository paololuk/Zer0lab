import { EffectDefinition } from './types';

export const codetailEffect: EffectDefinition = {
  id: 'codetail',
  name: 'CodeTail Generative Engine (Vol. 3)',
  description: 'Procedural Code-Cocktails: algorithmic generative textures, flow fields, cellular automata, and procedural noise mixers.',
  category: 'retro',
  parameters: {
    drink: {
      id: 'drink',
      label: 'Codetail Recipe (Drink)',
      type: 'select',
      default: 'perlin_flow',
      options: [
        { label: 'Perlin Noise Flow Field', value: 'perlin_flow' },
        { label: 'Cellular Automata Matrix', value: 'cellular_automata' },
        { label: 'Cyber Grid Glitch', value: 'cyber_grid' },
        { label: 'Plasma Liquid Waves', value: 'plasma_waves' }
      ]
    },
    intensity: {
      id: 'intensity',
      label: 'Algorithmic Mix / Intensity (%)',
      type: 'slider',
      min: 10,
      max: 100,
      step: 1,
      default: 60
    },
    scale: {
      id: 'scale',
      label: 'Pattern Scale / Frequency',
      type: 'slider',
      min: 5,
      max: 50,
      step: 1,
      default: 20
    },
    tint: {
      id: 'tint',
      label: 'Color Hue Shift (deg)',
      type: 'slider',
      min: 0,
      max: 360,
      step: 1,
      default: 45
    }
  },
  apply: (ctx, width, height, params) => {
    const drink = params.drink || 'perlin_flow';
    const intensity = (Number(params.intensity) || 60) / 100;
    const scale = Number(params.scale) || 20;
    const tint = Number(params.tint) || 45;

    const imgData = ctx.getImageData(0, 0, width, height);
    const data = imgData.data;

    // Simple pseudo-random hash generator for procedural generation without heavy deps
    const pseudoNoise = (x: number, y: number) => {
      const n = Math.sin(x * 12.9898 + y * 78.233) * 43758.5453123;
      return n - Math.floor(n);
    };

    const cR = Math.sin((tint / 180) * Math.PI) * 127 + 128;
    const cG = Math.cos((tint / 180) * Math.PI) * 127 + 128;
    const cB = Math.sin(((tint + 90) / 180) * Math.PI) * 127 + 128;

    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const idx = (y * width + x) * 4;
        let factor = 0;

        if (drink === 'perlin_flow') {
          const nx = x / scale;
          const ny = y / scale;
          factor = (Math.sin(nx) + Math.cos(ny) + pseudoNoise(nx, ny)) * 0.5;
        } else if (drink === 'cellular_automata') {
          const gx = Math.floor(x / scale);
          const gy = Math.floor(y / scale);
          factor = pseudoNoise(gx, gy) > 0.6 ? 1.0 : 0.0;
        } else if (drink === 'cyber_grid') {
          const gx = x % scale < 2 ? 1.0 : 0.0;
          const gy = y % scale < 2 ? 1.0 : 0.0;
          factor = Math.max(gx, gy);
        } else if (drink === 'plasma_waves') {
          factor = Math.sin(x / scale) * Math.cos(y / scale);
        }

        const origR = data[idx];
        const origG = data[idx + 1];
        const origB = data[idx + 2];

        const genR = Math.min(255, factor * cR);
        const genG = Math.min(255, factor * cG);
        const genB = Math.min(255, factor * cB);

        data[idx] = Math.round(origR * (1 - intensity) + genR * intensity);
        data[idx + 1] = Math.round(origG * (1 - intensity) + genG * intensity);
        data[idx + 2] = Math.round(origB * (1 - intensity) + genB * intensity);
      }
    }

    ctx.putImageData(imgData, 0, 0);
  }
};
