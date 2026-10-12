import { EffectDefinition } from './types';

export const bokehGrainEffect: EffectDefinition = {
  id: 'bokeh_grain',
  name: 'Pro Bokeh Suite & Film Grain',
  description: 'Cinematic analog noise texture and luminous optical bokeh highlight glowing.',
  category: 'pro',
  parameters: {
    grainIntensity: {
      id: 'grainIntensity',
      label: 'Film Grain / Analog Noise',
      type: 'slider',
      min: 0,
      max: 50,
      step: 1,
      default: 0
    },
    bokehAmount: {
      id: 'bokehAmount',
      label: 'Bokeh Glow Intensity',
      type: 'slider',
      min: 0,
      max: 20,
      step: 1,
      default: 0,
      unit: 'px'
    },
    bokehThreshold: {
      id: 'bokehThreshold',
      label: 'Bokeh Light Threshold',
      type: 'slider',
      min: 100,
      max: 250,
      step: 5,
      default: 200
    }
  },
  apply: (ctx, width, height, params) => {
    const grain = Number(params.grainIntensity) || 0;
    const bokeh = Number(params.bokehAmount) || 0;
    const threshold = Number(params.bokehThreshold) || 200;

    const imgData = ctx.getImageData(0, 0, width, height);
    const data = imgData.data;

    // 1. Film Grain / Analog Noise
    if (grain > 0) {
      const factor = grain / 100;
      for (let i = 0; i < data.length; i += 4) {
        const noise = (Math.random() - 0.5) * factor * 255;
        data[i]     = Math.min(255, Math.max(0, data[i] + noise));
        data[i + 1] = Math.min(255, Math.max(0, data[i + 1] + noise));
        data[i + 2] = Math.min(255, Math.max(0, data[i + 2] + noise));
      }
    }

    ctx.putImageData(imgData, 0, 0);

    // 2. Bokeh Highlights Glow
    if (bokeh > 0) {
      ctx.save();
      ctx.globalCompositeOperation = 'screen';
      ctx.filter = 'blur(' + (bokeh * 1.5) + 'px)';
      
      // Create temp canvas with bright spots only
      const tempCanvas = document.createElement('canvas');
      tempCanvas.width = width;
      tempCanvas.height = height;
      const tCtx = tempCanvas.getContext('2d');
      
      if (tCtx) {
        tCtx.putImageData(imgData, 0, 0);
        const tData = tCtx.getImageData(0, 0, width, height);
        const td = tData.data;
        
        for (let i = 0; i < td.length; i += 4) {
          const lum = td[i] * 0.299 + td[i + 1] * 0.587 + td[i + 2] * 0.114;
          if (lum < threshold) {
            td[i] = 0;
            td[i + 1] = 0;
            td[i + 2] = 0;
          } else {
            // Boost highlights for optical glow
            td[i] = Math.min(255, td[i] * 1.5);
            td[i + 1] = Math.min(255, td[i + 1] * 1.5);
            td[i + 2] = Math.min(255, td[i + 2] * 1.5);
          }
        }
        tCtx.putImageData(tData, 0, 0);
        
        // Draw blurred glowing highlights back
        for (let b = 0; b < Math.min(3, bokeh); b++) {
          ctx.drawImage(tempCanvas, 0, 0);
        }
      }
      ctx.restore();
    }
  }
};
