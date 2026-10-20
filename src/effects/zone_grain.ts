import { EffectDefinition } from './types';

export const zoneGrainEffect: EffectDefinition = {
  id: 'zone_grain',
  name: 'Zone-Based Film Grain',
  description: 'Independent stochastic silver halide grain distribution for Shadows, Midtones, and Highlights.',
  category: 'texture',
  darkroom: true,
  parameters: {
    shadowsGrain: { id: 'shadowsGrain', label: 'Shadows Grain', type: 'slider', min: 0, max: 80, step: 2, default: 30 },
    midtonesGrain: { id: 'midtonesGrain', label: 'Midtones Grain', type: 'slider', min: 0, max: 80, step: 2, default: 15 },
    highlightsGrain: { id: 'highlightsGrain', label: 'Highlights Grain', type: 'slider', min: 0, max: 80, step: 2, default: 5 },
    roughness: { id: 'roughness', label: 'Grain Cluster Size', type: 'slider', min: 1, max: 3, step: 1, default: 1,
      unit: 'px'
    }
  },
  apply: (ctx, width, height, params) => {
    const sGrain = (Number(params.shadowsGrain) || 0) / 100;
    const mGrain = (Number(params.midtonesGrain) || 0) / 100;
    const hGrain = (Number(params.highlightsGrain) || 0) / 100;
    const roughness = Number(params.roughness) || 1;

    const imgData = ctx.getImageData(0, 0, width, height);
    const data = imgData.data;

    for (let y = 0; y < height; y += roughness) {
      for (let x = 0; x < width; x += roughness) {
        // Generate a shared stochastic noise value for the block
        const noise = (Math.random() - 0.5) * 255;

        for (let ry = 0; ry < roughness && (y + ry) < height; ry++) {
          for (let rx = 0; rx < roughness && (x + rx) < width; rx++) {
            const idx = ((y + ry) * width + (x + rx)) * 4;
            const r = data[idx];
            const g = data[idx + 1];
            const b = data[idx + 2];

            // Calculate luminance
            const luma = r * 0.299 + g * 0.587 + b * 0.114;

            // Determine zone weighting (smooth triangular weight functions)
            // Shadows: peak at 0, drops to 0 at 127
            // Midtones: peak at 127, drops at 0 and 255
            // Highlights: peak at 255, drops at 128
            let zoneWeight = 0;
            if (luma < 100) {
              // Shadow dominant
              const t = luma / 100; // 0 (black) to 1 (shadow limit)
              zoneWeight = sGrain * (1 - t * 0.5);
            } else if (luma >= 100 && luma < 180) {
              // Midtone dominant
              const t = (luma - 100) / 80; // 0 to 1
              zoneWeight = mGrain * (1 - Math.abs(t - 0.5) * 0.5);
            } else {
              // Highlight dominant
              const t = (luma - 180) / 75; // 0 to 1
              zoneWeight = hGrain * (0.5 + t * 0.5);
            }

            const effectiveNoise = noise * zoneWeight;

            data[idx]     = Math.min(255, Math.max(0, r + effectiveNoise));
            data[idx + 1] = Math.min(255, Math.max(0, g + effectiveNoise));
            data[idx + 2] = Math.min(255, Math.max(0, b + effectiveNoise));
          }
        }
      }
    }

    ctx.putImageData(imgData, 0, 0);
  }
};
