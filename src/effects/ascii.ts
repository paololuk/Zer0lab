import { EffectDefinition } from './types';

export const asciiEffect: EffectDefinition = {
  id: 'ascii',
  name: 'ASCII Terminal Art',
  description: 'Convert pixel luminance into monospace ASCII character matrices with phosphor tint.',
  category: 'retro',
  parameters: {
    cellSize: { id: 'cellSize', label: 'Cell Size (px)', type: 'slider', min: 4, max: 16, step: 1, default: 8 },
    amberTint: { id: 'amberTint', label: 'Amber Phosphor Glow', type: 'boolean', default: true },
  },
  apply: (ctx, width, height, params) => {
    const cellSize = params.cellSize;
    const amber = params.amberTint;
    const chars = ' .:-=+*#%@';
    
    const imgData = ctx.getImageData(0, 0, width, height);
    const data = imgData.data;

    // Fill background dark
    ctx.fillStyle = amber ? '#120a00' : '#050505';
    ctx.fillRect(0, 0, width, height);

    ctx.font = `${cellSize}px monospace`;
    ctx.textBaseline = 'top';

    for (let y = 0; y < height; y += cellSize) {
      for (let x = 0; x < width; x += cellSize) {
        let rSum = 0, gSum = 0, bSum = 0, count = 0;

        for (let cy = 0; cy < cellSize && y + cy < height; cy++) {
          for (let cx = 0; cx < cellSize && x + cx < width; cx++) {
            const idx = ((y + cy) * width + (x + cx)) * 4;
            rSum += data[idx];
            gSum += data[idx + 1];
            bSum += data[idx + 2];
            count++;
          }
        }

        const avg = (rSum + gSum + bSum) / (3 * count);
        const charIdx = Math.floor((avg / 255) * (chars.length - 1));
        const char = chars[charIdx];

        if (amber) {
          const gVal = Math.floor((avg / 255) * 220 + 35);
          ctx.fillStyle = `rgb(255, ${gVal}, 50)`;
        } else {
          ctx.fillStyle = `rgb(${avg}, ${avg}, ${avg})`;
        }

        ctx.fillText(char, x, y);
      }
    }
  }
};
