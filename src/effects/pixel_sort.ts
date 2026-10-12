import { EffectDefinition } from './types';

export const pixelSortEffect: EffectDefinition = {
  id: 'pixel_sort',
  name: 'Luminance Pixel Sorting',
  description: 'Extremist vertical pixel sorting waterfall cascading by luminance threshold.',
  category: 'distortion',
  parameters: {
    threshold: { id: 'threshold', label: 'Luma Threshold', type: 'slider', min: 20, max: 240, step: 5, default: 120 },
    intensity: { id: 'intensity', label: 'Sort Length', type: 'slider', min: 10, max: 200, step: 5, default: 60,
      unit: 'px'
    },
  },
  apply: (ctx, width, height, params) => {
    const threshold = params.threshold;
    const maxLen = params.intensity;
    const imgData = ctx.getImageData(0, 0, width, height);
    const data = imgData.data;

    for (let x = 0; x < width; x += 2) {
      let y = 0;
      while (y < height) {
        while (y < height) {
          const idx = (y * width + x) * 4;
          const luma = data[idx] * 0.299 + data[idx + 1] * 0.587 + data[idx + 2] * 0.114;
          if (luma >= threshold) break;
          y++;
        }
        
        let startY = y;
        while (y < height && (y - startY) < maxLen) {
          const idx = (y * width + x) * 4;
          const luma = data[idx] * 0.299 + data[idx + 1] * 0.587 + data[idx + 2] * 0.114;
          if (luma < threshold) break;
          y++;
        }
        let endY = y;

        if (endY - startY > 4) {
          const segmentPixels: { r: number; g: number; b: number; a: number; luma: number }[] = [];
          for (let sy = startY; sy < endY; sy++) {
            const idx = (sy * width + x) * 4;
            const r = data[idx];
            const g = data[idx+1];
            const b = data[idx+2];
            const a = data[idx+3];
            segmentPixels.push({ r, g, b, a, luma: r*0.299 + g*0.587 + b*0.114 });
          }

          segmentPixels.sort((p1, p2) => p1.luma - p2.luma);

          for (let sy = startY; sy < endY; sy++) {
            const p = segmentPixels[sy - startY];
            const idx = (sy * width + x) * 4;
            data[idx] = p.r;
            data[idx+1] = p.g;
            data[idx+2] = p.b;
            data[idx+3] = p.a;
            if (x + 1 < width) {
              const idx2 = (sy * width + (x + 1)) * 4;
              data[idx2] = p.r;
              data[idx2+1] = p.g;
              data[idx2+2] = p.b;
              data[idx2+3] = p.a;
            }
          }
        }
        y++;
      }
    }

    ctx.putImageData(imgData, 0, 0);
  }
};
