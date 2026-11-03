import { EffectDefinition } from './types';

export const edgeEffect: EffectDefinition = {
  id: 'edge',
  name: 'Sobel Edge Detection',
  description: 'Extract high-contrast structural outlines and contours using Sobel gradient convolution.',
  category: 'texture',
  parameters: {
    threshold: {
      id: 'threshold',
      label: 'Edge Threshold',
      type: 'slider',
      min: 0,
      max: 200,
      step: 1,
      default: 60
    },
    invert: {
      id: 'invert',
      label: 'Invert (Dark Edges)',
      type: 'boolean',
      default: false
    },
    glow: {
      id: 'glow',
      label: 'Neon Glow Intensity',
      type: 'slider',
      min: 0,
      max: 10,
      step: 1,
      default: 2,
      unit: 'px'
    },
    color: {
      id: 'color',
      label: 'Edge Color',
      type: 'string',
      default: '#ffd928',
      swatches: ['#ffd928', '#22e6ff', '#b6ff2e', '#ff2e88', '#ffffff', '#ff3b30']
    }
  },
  apply: (ctx, width, height, params) => {
    const threshold = Number(params.threshold) || 60;
    const invert = Boolean(params.invert);
    const glow = Number(params.glow) || 2;
    const hex = String(params.color ?? '#ffd928');
    const m = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(hex);
    let er = 255, eg = 217, eb = 40;
    if (m) {
      let h = m[1];
      if (h.length === 3) h = h.split('').map((c) => c + c).join('');
      const n = parseInt(h, 16);
      er = (n >> 16) & 255; eg = (n >> 8) & 255; eb = n & 255;
    }

    const imgData = ctx.getImageData(0, 0, width, height);
    const src = imgData.data;
    const output = ctx.createImageData(width, height);
    const dst = output.data;

    // Il bordo di 1 px non viene calcolato dal kernel: va riempito col fondo,
    // altrimenti resta trasparente.
    const bg = invert ? 255 : 0;
    for (let i = 0; i < dst.length; i += 4) {
      dst[i] = bg; dst[i + 1] = bg; dst[i + 2] = bg; dst[i + 3] = 255;
    }

    // Convert to grayscale first
    const gray = new Float32Array(width * height);
    for (let i = 0; i < src.length; i += 4) {
      gray[i / 4] = src[i] * 0.299 + src[i + 1] * 0.587 + src[i + 2] * 0.114;
    }

    // Sobel kernels
    const gxKernel = [-1, 0, 1, -2, 0, 2, -1, 0, 1];
    const gyKernel = [-1, -2, -1, 0, 0, 0, 1, 2, 1];

    for (let y = 1; y < height - 1; y++) {
      for (let x = 1; x < width - 1; x++) {
        let pixelX = 0;
        let pixelY = 0;

        for (let ky = -1; ky <= 1; ky++) {
          for (let kx = -1; kx <= 1; kx++) {
            const idx = (y + ky) * width + (x + kx);
            const val = gray[idx];
            const kIdx = (ky + 1) * 3 + (kx + 1);
            pixelX += val * gxKernel[kIdx];
            pixelY += val * gyKernel[kIdx];
          }
        }

        let magnitude = Math.sqrt(pixelX * pixelX + pixelY * pixelY);
        
        if (magnitude < threshold) {
          magnitude = invert ? 255 : 0;
        } else {
          magnitude = invert ? 0 : Math.min(255, magnitude);
        }

        const outIdx = (y * width + x) * 4;
        
        // Amber / Studio phosphor styling: l'intensità del bordo modula
        // TUTTI i canali. Con R e B fissi il fondo diventava rosso.
        if (invert) {
          dst[outIdx] = magnitude;     // R
          dst[outIdx + 1] = magnitude; // G
          dst[outIdx + 2] = magnitude; // B
        } else {
          const k = magnitude / 255;
          dst[outIdx] = Math.round(er * k);       // R
          dst[outIdx + 1] = Math.round(eg * k);   // G
          dst[outIdx + 2] = Math.round(eb * k);   // B
        }
        dst[outIdx + 3] = 255;         // Alpha
      }
    }

    ctx.putImageData(output, 0, 0);

    // Apply glow effect if requested
    if (glow > 0) {
      ctx.save();
      ctx.filter = `blur(${glow}px)`;
      ctx.globalCompositeOperation = 'screen';
      ctx.drawImage(ctx.canvas, 0, 0);
      ctx.restore();
    }
  }
};
