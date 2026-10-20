import { EffectDefinition } from './types';

export const bleachBypassEffect: EffectDefinition = {
  id: 'bleach_bypass',
  name: 'Chemical Bleach Bypass',
  description: 'Simulates the aggressive film silver retention process: high contrast, desaturated hues, and crushed metallic shadows.',
  category: 'color',
  darkroom: true,
  parameters: {
    amount: { id: 'amount', label: 'Silver Retention (%)', type: 'slider', min: 0, max: 100, step: 1, default: 80 },
    contrast: { id: 'contrast', label: 'Silver Contrast', type: 'slider', min: 1.0, max: 2.5, step: 0.1, default: 1.5 },
    vignette: { id: 'vignette', label: 'Edge Burning', type: 'slider', min: 0, max: 100, step: 1, default: 35 }
  },
  apply: (ctx, width, height, params) => {
    const amount = (Number(params.amount) ?? 80) / 100;
    const contrast = Number(params.contrast) || 1.5;
    const vignette = (Number(params.vignette) ?? 35) / 100;

    const imgData = ctx.getImageData(0, 0, width, height);
    const data = imgData.data;
    const cx = width / 2;
    const cy = height / 2;
    const maxDist = Math.sqrt(cx * cx + cy * cy);

    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const idx = (y * width + x) * 4;
        const r = data[idx];
        const g = data[idx+1];
        const b = data[idx+2];

        // Convert to grayscale (luminance)
        const luma = r * 0.299 + g * 0.587 + b * 0.114;

        // Bleach bypass formula: blend normal color with high-contrast B&W
        // B&W high contrast layer
        let bw = (luma - 128) * contrast + 128;
        bw = Math.max(0, Math.min(255, bw));

        // Overlay blend mode simulation between color and high-contrast B&W
        let br = bw < 128 ? (2 * bw * r) / 255 : 255 - (2 * (255 - bw) * (255 - r)) / 255;
        let bg = bw < 128 ? (2 * bw * g) / 255 : 255 - (2 * (255 - bw) * (255 - g)) / 255;
        let bb = bw < 128 ? (2 * bw * b) / 255 : 255 - (2 * (255 - bw) * (255 - b)) / 255;

        // Desaturate slightly during bleach bypass
        const gray = br * 0.299 + bg * 0.587 + bb * 0.114;
        br = gray + (br - gray) * 0.6;
        bg = gray + (bg - gray) * 0.6;
        bb = gray + (bb - gray) * 0.6;

        // Vignette
        if (vignette > 0) {
          const dx = x - cx;
          const dy = y - cy;
          const dist = Math.sqrt(dx * dx + dy * dy);
          const factor = 1 - (dist / maxDist) * vignette * 0.7;
          br *= factor;
          bg *= factor;
          bb *= factor;
        }

        // Mix with original based on amount
        data[idx]   = Math.round(r * (1 - amount) + br * amount);
        data[idx+1] = Math.round(g * (1 - amount) + bg * amount);
        data[idx+2] = Math.round(b * (1 - amount) + bb * amount);
      }
    }

    ctx.putImageData(imgData, 0, 0);
  }
};
