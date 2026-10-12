import { EffectDefinition } from './types';

export const scanlineEffect: EffectDefinition = {
  id: 'scanline',
  name: 'CRT Scanlines & Vignette',
  description: 'Simulate CRT tube display, horizontal scanlines, phosphor glow, and optical vignette.',
  category: 'texture',
  parameters: {
    intensity: { id: 'intensity', label: 'Scanline Opacity', type: 'slider', min: 0, max: 100, step: 1, default: 35 },
    spacing: { id: 'spacing', label: 'Line Spacing', type: 'slider', min: 2, max: 12, step: 1, default: 4,
      unit: 'px'
    },
    vignette: { id: 'vignette', label: 'Vignette Darkening', type: 'slider', min: 0, max: 100, step: 1, default: 60 },
  },
  apply: (ctx, width, height, params) => {
    const intensity = params.intensity / 100;
    const spacing = params.spacing;
    const vignette = params.vignette / 100;

    // Draw scanlines
    ctx.fillStyle = `rgba(0, 0, 0, ${intensity * 0.5})`;
    for (let y = 0; y < height; y += spacing) {
      ctx.fillRect(0, y, width, 1);
    }

    // Draw vignette
    if (vignette > 0) {
      const gradient = ctx.createRadialGradient(width / 2, height / 2, Math.min(width, height) * 0.3, width / 2, height / 2, Math.max(width, height) * 0.75);
      gradient.addColorStop(0, 'rgba(0, 0, 0, 0)');
      gradient.addColorStop(1, `rgba(0, 0, 0, ${vignette})`);
      ctx.fillStyle = gradient;
      ctx.fillRect(0, 0, width, height);
    }
  }
};
