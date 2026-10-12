import { EffectDefinition } from './types';

export const spatialEffect: EffectDefinition = {
  id: 'spatial',
  name: 'Spatial Breaks & Warps',
  description: 'Applies structural shifts, dichotomic breaks, pinch twists, and spatial warps.',
  category: 'distortion',
  parameters: {
    warpType: {
      id: 'warpType',
      label: 'Tipo di Distorsione',
      type: 'select',
      default: 'pinch',
      options: [
        { label: 'Pinch Twist', value: 'pinch' },
        { label: 'Dichotomic Split', value: 'dichotomic' },
        { label: 'Spatial Wave', value: 'wave' }
      ]
    },
    amount: {
      id: 'amount',
      label: 'Intensità / Quantità',
      type: 'slider',
      min: 1,
      max: 100,
      step: 1,
      default: 25
    },
    frequency: {
      id: 'frequency',
      label: 'Frequenza / Passo',
      type: 'slider',
      min: 2,
      max: 50,
      step: 1,
      default: 10,
      unit: 'px'
    }
  },
  apply: (ctx, width, height, params) => {
    const warpType = params.warpType || 'pinch';
    const amount = Number(params.amount ?? 25);
    const freq = Number(params.frequency ?? 10);

    const imgData = ctx.getImageData(0, 0, width, height);
    const src = imgData.data;
    const output = new Uint8ClampedArray(src);

    const cx = width / 2;
    const cy = height / 2;
    const maxDist = Math.sqrt(cx * cx + cy * cy);

    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        let srcX = x;
        let srcY = y;

        if (warpType === 'pinch') {
          const dx = x - cx;
          const dy = y - cy;
          const dist = Math.sqrt(dx * dx + dy * dy);
          if (dist < maxDist && dist > 0) {
            const factor = Math.pow(dist / maxDist, 2) * (amount / 20);
            srcX = Math.round(cx + dx * (1 + factor));
            srcY = Math.round(cy + dy * (1 + factor));
          }
        } else if (warpType === 'dichotomic') {
          const sliceSize = Math.max(5, Math.floor(height / freq));
          const sliceIndex = Math.floor(y / sliceSize);
          const shift = (sliceIndex % 2 === 0 ? 1 : -1) * (amount * 1.5);
          srcX = Math.round(x + shift);
        } else if (warpType === 'wave') {
          const wave = Math.sin((y / (freq * 2)) * Math.PI) * (amount / 2);
          srcX = Math.round(x + wave);
        }

        // Clamp coordinates
        srcX = Math.max(0, Math.min(width - 1, srcX));
        srcY = Math.max(0, Math.min(height - 1, srcY));

        const destIdx = (y * width + x) * 4;
        const srcIdx = (srcY * width + srcX) * 4;

        output[destIdx] = src[srcIdx];
        output[destIdx + 1] = src[srcIdx + 1];
        output[destIdx + 2] = src[srcIdx + 2];
        output[destIdx + 3] = src[srcIdx + 3];
      }
    }

    imgData.data.set(output);
    ctx.putImageData(imgData, 0, 0);
  }
};
