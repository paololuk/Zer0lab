import { EffectDefinition } from './types';

export const halationEffect: EffectDefinition = {
  id: 'halation',
  name: 'Cinematic Film Halation & Glow',
  description: 'Simulates traditional analog film halation where bright highlights bleed soft red/orange organic glows.',
  category: 'texture',
  darkroom: true,
  parameters: {
    threshold: {
      id: 'threshold',
      label: 'Highlight Threshold',
      type: 'slider',
      min: 120,
      max: 250,
      step: 1,
      default: 200
    },
    radius: {
      id: 'radius',
      label: 'Glow Radius',
      type: 'slider',
      min: 2,
      max: 20,
      step: 1,
      default: 8,
      unit: 'px'
    },
    intensity: {
      id: 'intensity',
      label: 'Halation Intensity',
      type: 'slider',
      min: 0.1,
      max: 2.0,
      step: 0.1,
      default: 1.0
    },
    tint: {
      id: 'tint',
      label: 'Halation Tone',
      type: 'select',
      default: 'classic',
      options: [
        { label: 'Classic Red Film (800T)', value: 'classic' },
        { label: 'Warm Amber Glow', value: 'amber' },
        { label: 'Sunset Magenta', value: 'magenta' }
      ]
    }
  },
  apply: (ctx, width, height, params) => {
    const threshold = Number(params.threshold) || 200;
    const radius = Number(params.radius) || 8;
    const intensity = Number(params.intensity) || 1.0;
    const tint = params.tint || 'classic';

    const imgData = ctx.getImageData(0, 0, width, height);
    const data = imgData.data;

    const highlightData = new Uint8ClampedArray(data.length);
    for (let i = 0; i < data.length; i += 4) {
      const r = data[i];
      const g = data[i + 1];
      const b = data[i + 2];
      const lum = r * 0.299 + g * 0.587 + b * 0.114;
      if (lum > threshold) {
        const factor = (lum - threshold) / (255 - threshold);
        highlightData[i] = r * factor;
        highlightData[i + 1] = g * factor;
        highlightData[i + 2] = b * factor;
        highlightData[i + 3] = 255;
      }
    }

    const blurred = new Uint8ClampedArray(highlightData.length);
    const rInt = Math.max(1, Math.round(radius));

    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        let rSum = 0, gSum = 0, bSum = 0, count = 0;
        for (let dy = -rInt; dy <= rInt; dy++) {
          const ny = y + dy;
          if (ny < 0 || ny >= height) continue;
          for (let dx = -rInt; dx <= rInt; dx++) {
            const nx = x + dx;
            if (nx < 0 || nx >= width) continue;
            const idx = (ny * width + nx) * 4;
            rSum += highlightData[idx];
            gSum += highlightData[idx + 1];
            bSum += highlightData[idx + 2];
            count++;
          }
        }
        const bIdx = (y * width + x) * 4;
        blurred[bIdx] = rSum / count;
        blurred[bIdx + 1] = gSum / count;
        blurred[bIdx + 2] = bSum / count;
        blurred[bIdx + 3] = 255;
      }
    }

    let tintR = 1.4, tintG = 0.6, tintB = 0.3;
    if (tint === 'amber') {
      tintR = 1.4; tintG = 0.9; tintB = 0.1;
    } else if (tint === 'magenta') {
      tintR = 1.5; tintG = 0.4; tintB = 1.2;
    }

    for (let i = 0; i < data.length; i += 4) {
      const gR = blurred[i] * tintR * intensity;
      const gG = blurred[i + 1] * tintG * intensity;
      const gB = blurred[i + 2] * tintB * intensity;

      if (gR > 1 || gG > 1 || gB > 1) {
        const origR = data[i];
        const origG = data[i + 1];
        const origB = data[i + 2];

        data[i] = Math.min(255, origR + gR);
        data[i + 1] = Math.min(255, origG + gG);
        data[i + 2] = Math.min(255, origB + gB);
      }
    }

    ctx.putImageData(imgData, 0, 0);
  }
};
