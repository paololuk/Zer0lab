import { EffectDefinition } from './types';

export const blurChromaticEffect: EffectDefinition = {
  id: 'blur_chromatic',
  name: 'Blur Suite & Chromatic Aberration',
  description: 'Atmospheric Gaussian softness and RGB channel split prism effect.',
  category: 'stylize',
  parameters: {
    blurRadius: {
      id: 'blurRadius',
      label: 'Gaussian Softness (Blur)',
      type: 'slider',
      min: 0,
      max: 15,
      step: 1,
      default: 0,
      unit: 'px'
    },
    chromaticShift: {
      id: 'chromaticShift',
      label: 'RGB Chromatic Split',
      type: 'slider',
      min: -20,
      max: 20,
      step: 1,
      default: 0,
      unit: 'px'
    }
  },
  apply: (ctx, width, height, params) => {
    const blurRadius = Number(params.blurRadius) || 0;
    const shift = Number(params.chromaticShift) || 0;

    if (blurRadius > 0) {
      const imgData = ctx.getImageData(0, 0, width, height);
      ctx.save();
      ctx.filter = 'blur(' + blurRadius + 'px)';
      ctx.clearRect(0, 0, width, height);
      const tempCanvas = document.createElement('canvas');
      tempCanvas.width = width;
      tempCanvas.height = height;
      const tCtx = tempCanvas.getContext('2d');
      if (tCtx) {
        tCtx.putImageData(imgData, 0, 0);
        ctx.drawImage(tempCanvas, 0, 0);
      }
      ctx.restore();
    }

    if (shift !== 0) {
      const imgData = ctx.getImageData(0, 0, width, height);
      const src = imgData.data;
      const copy = new Uint8ClampedArray(src);

      for (let y = 0; y < height; y++) {
        for (let x = 0; x < width; x++) {
          const i = (y * width + x) * 4;
          const rX = Math.min(width - 1, Math.max(0, x - shift));
          const rI = (y * width + rX) * 4;
          const bX = Math.min(width - 1, Math.max(0, x + shift));
          const bI = (y * width + bX) * 4;

          src[i]     = copy[rI];
          src[i + 1] = copy[i + 1];
          src[i + 2] = copy[bI + 2];
        }
      }
      ctx.putImageData(imgData, 0, 0);
    }
  }
};
