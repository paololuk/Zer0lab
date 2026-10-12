import { EffectDefinition } from './types';

export const glitchEffect: EffectDefinition = {
  id: 'glitch',
  name: 'RGB Glitch & Shift',
  description: 'Chromatic aberration channel splitting and digital slice distortion.',
  category: 'distortion',
  parameters: {
    amount: { id: 'amount', label: 'RGB Split Offset', type: 'slider', min: 0, max: 30, step: 1, default: 12,
      unit: 'px'
    },
    slices: { id: 'slices', label: 'Noise Slices', type: 'slider', min: 0, max: 20, step: 1, default: 6 },
  },
  apply: (ctx, width, height, params) => {
    const amount = params.amount;
    const slices = params.slices;

    if (amount > 0) {
      const imgData = ctx.getImageData(0, 0, width, height);
      const data = imgData.data;
      const copy = new Uint8ClampedArray(data);

      for (let y = 0; y < height; y++) {
        for (let x = 0; x < width; x++) {
          const i = (y * width + x) * 4;
          const rTargetIdx = (y * width + Math.min(width - 1, Math.max(0, x + amount))) * 4;
          const bTargetIdx = (y * width + Math.min(width - 1, Math.max(0, x - amount))) * 4;
          
          data[i] = copy[rTargetIdx]; // Red shifted right
          data[i + 2] = copy[bTargetIdx + 2]; // Blue shifted left
        }
      }
      ctx.putImageData(imgData, 0, 0);
    }

    if (slices > 0) {
      for (let s = 0; s < slices; s++) {
        const sy = Math.floor(Math.random() * height);
        const sh = Math.floor(Math.random() * 15) + 5;
        const sxOffset = (Math.random() - 0.5) * 40;
        try {
          const sliceImg = ctx.getImageData(0, sy, width, sh);
          ctx.putImageData(sliceImg, sxOffset, sy);
        } catch (e) {}
      }
    }
  }
};
