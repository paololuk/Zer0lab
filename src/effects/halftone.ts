import { EffectDefinition } from './types';

export const halftoneEffect: EffectDefinition = {
  id: 'halftone',
  name: 'CMYK Halftone Dots',
  description: 'Classic newspaper and print dot-screen frequency filter.',
  category: 'texture',
  parameters: {
    dotSize: { id: 'dotSize', label: 'Max Dot Radius', type: 'slider', min: 2, max: 10, step: 1, default: 4,
      unit: 'px'
    },
    frequency: { id: 'frequency', label: 'Grid Spacing', type: 'slider', min: 4, max: 20, step: 1, default: 8,
      unit: 'px'
    },
  },
  apply: (ctx, width, height, params) => {
    const dotSize = params.dotSize;
    const freq = params.frequency;
    
    const imgData = ctx.getImageData(0, 0, width, height);
    const data = imgData.data;

    ctx.fillStyle = '#f4f0eb';
    ctx.fillRect(0, 0, width, height);
    ctx.fillStyle = '#111111';

    for (let y = 0; y < height; y += freq) {
      for (let x = 0; x < width; x += freq) {
        let rSum = 0, gSum = 0, bSum = 0, count = 0;
        for (let cy = 0; cy < freq && y + cy < height; cy++) {
          for (let cx = 0; cx < freq && x + cx < width; cx++) {
            const idx = ((y + cy) * width + (x + cx)) * 4;
            rSum += data[idx];
            gSum += data[idx + 1];
            bSum += data[idx + 2];
            count++;
          }
        }
        const avg = (rSum + gSum + bSum) / (3 * count);
        const radius = (1 - avg / 255) * dotSize;
        if (radius > 0.5) {
          ctx.beginPath();
          ctx.arc(x + freq / 2, y + freq / 2, radius, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
  }
};
