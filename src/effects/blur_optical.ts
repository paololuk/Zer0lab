import { EffectDefinition } from './types';

export const blurOpticalEffect: EffectDefinition = {
  id: 'blur_optical',
  name: 'Pro Optical Blur & Atmosphere Suite',
  description: 'Unified cinematic suite: Gaussian softness, directional Motion Blur, optical Bokeh highlights, and analog Film Grain.',
  category: 'texture',
  parameters: {
    blurRadius: {
      id: 'blurRadius',
      label: 'Gaussian Softness',
      type: 'slider',
      min: 0,
      max: 100,
      step: 1,
      default: 4,
      unit: 'px'
    },
    motionDistance: {
      id: 'motionDistance',
      label: 'Motion Blur Trail',
      type: 'slider',
      min: 0,
      max: 30,
      step: 1,
      default: 0,
      unit: 'px'
    },
    motionAngle: {
      id: 'motionAngle',
      label: 'Motion Angle (deg)',
      type: 'slider',
      min: 0,
      max: 360,
      step: 15,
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
    },
    grainIntensity: {
      id: 'grainIntensity',
      label: 'Analog Film Grain',
      type: 'slider',
      min: 0,
      max: 50,
      step: 1,
      default: 0
    }
  },
  apply: (ctx, width, height, params) => {
    const blurRadius = Number(params.blurRadius) || 0;
    const motionDist = Number(params.motionDistance) || 0;
    const motionAngle = Number(params.motionAngle) || 0;
    const bokeh = Number(params.bokehAmount) || 0;
    const threshold = Number(params.bokehThreshold) || 200;
    const grain = Number(params.grainIntensity) || 0;

    // 1. Gaussian Softness
    if (blurRadius > 0) {
      const src = document.createElement('canvas');
      src.width = width;
      src.height = height;
      src.getContext('2d')!.putImageData(ctx.getImageData(0, 0, width, height), 0, 0);

      // Il blur CSS sfuma anche verso il trasparente: senza riempimento i bordi
      // si scuriscono (molto visibile con raggi alti). Replichiamo i pixel del
      // bordo in un canvas più grande e poi ritagliamo al centro.
      const pad = Math.ceil(blurRadius * 3);
      const tw = width + pad * 2;
      const th = height + pad * 2;
      const tmp = document.createElement('canvas');
      tmp.width = tw;
      tmp.height = th;
      const tctx = tmp.getContext('2d');
      if (tctx) {
        tctx.drawImage(src, pad, pad);
        tctx.drawImage(src, 0, 0, 1, height, 0, pad, pad, height);
        tctx.drawImage(src, width - 1, 0, 1, height, tw - pad, pad, pad, height);
        tctx.drawImage(src, 0, 0, width, 1, pad, 0, width, pad);
        tctx.drawImage(src, 0, height - 1, width, 1, pad, th - pad, width, pad);
        tctx.drawImage(src, 0, 0, 1, 1, 0, 0, pad, pad);
        tctx.drawImage(src, width - 1, 0, 1, 1, tw - pad, 0, pad, pad);
        tctx.drawImage(src, 0, height - 1, 1, 1, 0, th - pad, pad, pad);
        tctx.drawImage(src, width - 1, height - 1, 1, 1, tw - pad, th - pad, pad, pad);

        ctx.save();
        ctx.filter = 'blur(' + blurRadius + 'px)';
        ctx.clearRect(0, 0, width, height);
        ctx.drawImage(tmp, -pad, -pad);
        ctx.restore();
      }
    }

    // 2. Motion Blur (Directional Trail)
    if (motionDist > 0) {
      const rad = (motionAngle * Math.PI) / 180;
      const cos = Math.cos(rad);
      const sin = Math.sin(rad);
      
      const imgData = ctx.getImageData(0, 0, width, height);
      const src = imgData.data;
      const copy = new Uint8ClampedArray(src);
      const samples = Math.min(15, motionDist);

      for (let y = 0; y < height; y++) {
        for (let x = 0; x < width; x++) {
          let rSum = 0, gSum = 0, bSum = 0, count = 0;
          
          for (let s = 0; s <= samples; s++) {
            const t = s / samples;
            const sampleX = Math.round(x - cos * motionDist * t);
            const sampleY = Math.round(y - sin * motionDist * t);
            
            if (sampleX >= 0 && sampleX < width && sampleY >= 0 && sampleY < height) {
              const idx = (sampleY * width + sampleX) * 4;
              rSum += copy[idx];
              gSum += copy[idx + 1];
              bSum += copy[idx + 2];
              count++;
            }
          }

          if (count > 0) {
            const i = (y * width + x) * 4;
            src[i]     = rSum / count;
            src[i + 1] = gSum / count;
            src[i + 2] = bSum / count;
          }
        }
      }
      ctx.putImageData(imgData, 0, 0);
    }

    // 3. Bokeh Highlights Glow
    if (bokeh > 0) {
      const imgData = ctx.getImageData(0, 0, width, height);
      ctx.save();
      ctx.globalCompositeOperation = 'screen';
      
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
            td[i] = 0; td[i + 1] = 0; td[i + 2] = 0;
          } else {
            td[i] = Math.min(255, td[i] * 1.6);
            td[i + 1] = Math.min(255, td[i + 1] * 1.6);
            td[i + 2] = Math.min(255, td[i + 2] * 1.6);
          }
        }
        tCtx.putImageData(tData, 0, 0);
        
        tCtx.filter = 'blur(' + (bokeh * 2) + 'px)';
        const blurredBokeh = document.createElement('canvas');
        blurredBokeh.width = width;
        blurredBokeh.height = height;
        const bCtx = blurredBokeh.getContext('2d');
        if (bCtx) {
          bCtx.drawImage(tempCanvas, 0, 0);
          ctx.drawImage(blurredBokeh, 0, 0);
        }
      }
      ctx.restore();
    }

    // 4. Analog Film Grain
    if (grain > 0) {
      const imgData = ctx.getImageData(0, 0, width, height);
      const data = imgData.data;
      const factor = grain / 100;
      for (let i = 0; i < data.length; i += 4) {
        const noise = (Math.random() - 0.5) * factor * 255;
        data[i]     = Math.min(255, Math.max(0, data[i] + noise));
        data[i + 1] = Math.min(255, Math.max(0, data[i + 1] + noise));
        data[i + 2] = Math.min(255, Math.max(0, data[i + 2] + noise));
      }
      ctx.putImageData(imgData, 0, 0);
    }
  }
};
