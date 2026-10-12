import { EffectDefinition } from './types';

export const glassifyEffect: EffectDefinition = {
  id: 'glassify',
  name: 'Glassify Refraction & Frost',
  description: 'Simulate light refraction, distortion, and frosted glass textures across the image.',
  category: 'artistic',
  parameters: {
    refraction: {
      id: 'refraction',
      label: 'Refraction Strength',
      type: 'slider',
      min: 2,
      max: 30,
      step: 1,
      default: 10,
      unit: 'px'
    },
    tileSize: {
      id: 'tileSize',
      label: 'Glass Cell Size',
      type: 'slider',
      min: 8,
      max: 64,
      step: 4,
      default: 24,
      unit: 'px'
    },
    frost: {
      id: 'frost',
      label: 'Frost Opacity',
      type: 'slider',
      min: 0,
      max: 100,
      step: 5,
      default: 15
    }
  },
  apply: (ctx, width, height, params) => {
    const strength = Number(params.refraction) || 10;
    const tileSize = Number(params.tileSize) || 24;
    const frost = (Number(params.frost) || 15) / 100;

    const imgData = ctx.getImageData(0, 0, width, height);
    const data = imgData.data;

    const output = ctx.createImageData(width, height);
    const outData = output.data;

    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const cellX = Math.floor(x / tileSize);
        const cellY = Math.floor(y / tileSize);
        
        // Pseudo-random offset per glass cell
        const seedX = Math.sin(cellX * 12.9898 + cellY * 78.233) * 43758.5453;
        const seedY = Math.cos(cellX * 63.7264 + cellY * 10.173) * 23421.6312;
        const offsetX = (seedX - Math.floor(seedX) - 0.5) * strength * 2;
        const offsetY = (seedY - Math.floor(seedY) - 0.5) * strength * 2;

        const srcX = Math.min(width - 1, Math.max(0, Math.floor(x + offsetX)));
        const srcY = Math.min(height - 1, Math.max(0, Math.floor(y + offsetY)));

        const srcIdx = (srcY * width + srcX) * 4;
        const destIdx = (y * width + x) * 4;

        outData[destIdx] = data[srcIdx];
        outData[destIdx + 1] = data[srcIdx + 1];
        outData[destIdx + 2] = data[srcIdx + 2];
        outData[destIdx + 3] = data[srcIdx + 3];
      }
    }

    ctx.putImageData(output, 0, 0);

    if (frost > 0) {
      ctx.fillStyle = `rgba(255, 255, 255, ${frost})`;
      ctx.fillRect(0, 0, width, height);
    }
  }
};
