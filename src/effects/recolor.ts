import { EffectDefinition } from './types';

export const recolorEffect: EffectDefinition = {
  id: 'recolor',
  name: 'ReColor / Analog Tint',
  description: 'Adjust contrast, saturation, hue rotation, and Board of Canada warm sepia/cyan toning.',
  category: 'color',
  parameters: {
    brightness: { id: 'brightness', label: 'Brightness', type: 'slider', min: -100, max: 100, step: 1, default: 0 },
    contrast: { id: 'contrast', label: 'Contrast', type: 'slider', min: -100, max: 100, step: 1, default: 10 },
    saturation: { id: 'saturation', label: 'Saturation', type: 'slider', min: 0, max: 200, step: 1, default: 85 },
    sepia: { id: 'sepia', label: 'Analog Sepia', type: 'slider', min: 0, max: 100, step: 1, default: 40 },
    hue: { id: 'hue', label: 'Hue Rotate', type: 'slider', min: 0, max: 360, step: 1, default: 15 },
  },
  apply: (ctx, width, height, params) => {
    const imgData = ctx.getImageData(0, 0, width, height);
    const data = imgData.data;
    const b = params.brightness * 1.2;
    const c = (params.contrast + 100) / 100;
    const sat = params.saturation / 100;
    const sep = params.sepia / 100;
    const hueRad = (params.hue * Math.PI) / 180;
    const cosH = Math.cos(hueRad);
    const sinH = Math.sin(hueRad);

    for (let i = 0; i < data.length; i += 4) {
      let r = data[i];
      let g = data[i + 1];
      let bl = data[i + 2];

      // Brightness & Contrast
      r = ((r - 128) * c) + 128 + b;
      g = ((g - 128) * c) + 128 + b;
      bl = ((bl - 128) * c) + 128 + b;

      // Saturation
      const gray = 0.299 * r + 0.587 * g + 0.114 * bl;
      r = gray + sat * (r - gray);
      g = gray + sat * (g - gray);
      bl = gray + (bl - gray);

      // Sepia / Analog Warmth
      if (sep > 0) {
        const sr = (r * (1 - 0.393 * sep)) + (g * (0.769 * sep)) + (bl * (0.189 * sep));
        const sg = (r * (0.349 * sep)) + (g * (1 - 0.314 * sep)) + (bl * (0.168 * sep));
        const sb = (r * (0.272 * sep)) + (g * (0.534 * sep)) + (bl * (1 - 0.869 * sep));
        r = sr; g = sg; bl = sb;
      }

      data[i] = Math.min(255, Math.max(0, r));
      data[i + 1] = Math.min(255, Math.max(0, g));
      data[i + 2] = Math.min(255, Math.max(0, bl));
    }
    ctx.putImageData(imgData, 0, 0);
  }
};
