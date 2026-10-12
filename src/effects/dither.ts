import { EffectDefinition } from './types';

const bayer2 = [
  [0, 2],
  [3, 1]
];

const bayer4 = [
  [ 0,  8,  2, 10],
  [12,  4, 14,  6],
  [ 3, 11,  1,  9],
  [15,  7, 13,  5]
];

const bayer8 = [
  [ 0, 32,  8, 40,  2, 34, 10, 42],
  [48, 16, 56, 24, 50, 18, 58, 26],
  [12, 44,  4, 36, 14, 46,  6, 38],
  [60, 28, 52, 20, 62, 30, 54, 22],
  [ 3, 35, 11, 43,  1, 33,  9, 41],
  [51, 19, 59, 27, 49, 17, 57, 25],
  [15, 47,  7, 39, 13, 45,  5, 37],
  [63, 31, 55, 23, 61, 29, 53, 21]
];

export const ditherEffect: EffectDefinition = {
  id: 'dither',
  name: 'Dither Master Suite & Error Diffusion',
  description: 'Professional multi-matrix ordered dither (Bayer 2x2/4x4/8x8), Jarvis, Stucki, Atkinson diffusion & custom duotone palettes.',
  category: 'retro',
  parameters: {
    algorithm: {
      id: 'algorithm',
      label: 'Dither Algorithm',
      type: 'select',
      default: 'bayer4',
      options: [
        { label: 'Bayer Ordered 2x2 (Micro)', value: 'bayer2' },
        { label: 'Bayer Ordered 4x4 (Classic)', value: 'bayer4' },
        { label: 'Bayer Ordered 8x8 (Deep Reticle)', value: 'bayer8' },
        { label: 'Floyd-Steinberg Diffusion', value: 'floyd' },
        { label: 'Atkinson MacPaint (High Contrast)', value: 'atkinson' },
        { label: 'Jarvis-Judice-Ninke (Smooth)', value: 'jarvis' },
        { label: 'Stucki (Sharp Detail)', value: 'stucki' },
        { label: 'Stochastic Blue Noise', value: 'noise' }
      ]
    },
    scale: {
      id: 'scale',
      label: 'Pixel Block Size',
      type: 'slider',
      min: 1,
      max: 6,
      step: 1,
      default: 1
    },
    palette: {
      id: 'palette',
      label: 'Color Palette',
      type: 'select',
      default: 'monochrome',
      options: [
        { label: 'Monochrome Black & White', value: 'monochrome' },
        { label: 'GameBoy Classic Green', value: 'gameboy' },
        { label: 'CGA 4-Color Neon', value: 'cga' },
        { label: 'Amber Terminal Vintage', value: 'amber' },
        { label: 'Cyberpunk Synthwave', value: 'cyberpunk' },
        { label: 'Sepia Darkroom Baritata', value: 'sepia' },
        { label: 'Cyanotype Blueprint', value: 'cyanotype' }
      ]
    },
    threshold: {
      id: 'threshold',
      label: 'Diffusion / Dither Strength',
      type: 'slider',
      min: 0.1,
      max: 2.0,
      step: 0.1,
      default: 1.0
    }
  },
  apply: (ctx, width, height, params) => {
    const algorithm = params.algorithm || 'bayer4';
    const scale = Number(params.scale) || 1;
    const palette = params.palette || 'monochrome';
    const strength = Number(params.threshold) || 1.0;

    const imgData = ctx.getImageData(0, 0, width, height);
    const data = imgData.data;

    let colors = [[0,0,0], [255,255,255]];
    if (palette === 'gameboy') {
      colors = [
        [15, 56, 15],
        [48, 98, 48],
        [139, 172, 15],
        [155, 188, 15]
      ];
    } else if (palette === 'cga') {
      colors = [
        [0, 0, 0],
        [0, 255, 255],
        [255, 0, 255],
        [255, 255, 255]
      ];
    } else if (palette === 'amber') {
      colors = [
        [18, 10, 0],
        [255, 140, 0],
        [255, 200, 50]
      ];
    } else if (palette === 'cyberpunk') {
      colors = [
        [10, 5, 25],
        [255, 0, 128],
        [0, 255, 255],
        [255, 255, 0]
      ];
    } else if (palette === 'sepia') {
      colors = [
        [35, 20, 10],
        [110, 75, 45],
        [210, 175, 130],
        [245, 230, 205]
      ];
    } else if (palette === 'cyanotype') {
      colors = [
        [5, 25, 55],
        [20, 75, 135],
        [90, 160, 210],
        [200, 230, 245]
      ];
    }

    const findClosestColor = (r: number, g: number, b: number) => {
      let minDist = Infinity;
      let bestColor = colors[0];
      for (const c of colors) {
        const dr = r - c[0];
        const dg = g - c[1];
        const db = b - c[2];
        const dist = dr * dr + dg * dg + db * db;
        if (dist < minDist) {
          minDist = dist;
          bestColor = c;
        }
      }
      return bestColor;
    };

    const isDiffusion = ['floyd', 'atkinson', 'jarvis', 'stucki'].includes(algorithm);

    if (isDiffusion) {
      const w = width;
      const h = height;
      const buf = new Float32Array(w * h * 3);
      for (let i = 0; i < data.length; i += 4) {
        const idx = (i / 4) * 3;
        buf[idx] = data[i];
        buf[idx + 1] = data[i + 1];
        buf[idx + 2] = data[i + 2];
      }

      for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
          const idx = (y * w + x) * 3;
          let oldR = Math.max(0, Math.min(255, buf[idx]));
          let oldG = Math.max(0, Math.min(255, buf[idx + 1]));
          let oldB = Math.max(0, Math.min(255, buf[idx + 2]));

          const newCol = findClosestColor(oldR, oldG, oldB);
          buf[idx] = newCol[0];
          buf[idx + 1] = newCol[1];
          buf[idx + 2] = newCol[2];

          const errR = (oldR - newCol[0]) * strength;
          const errG = (oldG - newCol[1]) * strength;
          const errB = (oldB - newCol[2]) * strength;

          const distribute = (dx: number, dy: number, weight: number) => {
            const nx = x + dx;
            const ny = y + dy;
            if (nx >= 0 && nx < w && ny >= 0 && ny < h) {
              const ni = (ny * w + nx) * 3;
              buf[ni] += errR * weight;
              buf[ni + 1] += errG * weight;
              buf[ni + 2] += errB * weight;
            }
          };

          if (algorithm === 'floyd') {
            // 7/16, 3/16, 5/16, 1/16
            distribute(1, 0, 7/16);
            distribute(-1, 1, 3/16);
            distribute(0, 1, 5/16);
            distribute(1, 1, 1/16);
          } else if (algorithm === 'atkinson') {
            // 6 pixels at 1/8 each
            distribute(1, 0, 1/8);
            distribute(2, 0, 1/8);
            distribute(-1, 1, 1/8);
            distribute(0, 1, 1/8);
            distribute(1, 1, 1/8);
            distribute(0, 2, 1/8);
          } else if (algorithm === 'jarvis') {
            // Jarvis, Judice, Ninke (1/48 divisor)
            distribute(1, 0, 7/48); distribute(2, 0, 5/48);
            distribute(-2, 1, 3/48); distribute(-1, 1, 5/48); distribute(0, 1, 7/48); distribute(1, 1, 5/48); distribute(2, 1, 3/48);
            distribute(-2, 2, 1/48); distribute(-1, 2, 3/48); distribute(0, 2, 5/48); distribute(1, 2, 3/48); distribute(2, 2, 1/48);
          } else if (algorithm === 'stucki') {
            // Stucki (1/42 divisor)
            distribute(1, 0, 8/42); distribute(2, 0, 4/42);
            distribute(-2, 1, 2/42); distribute(-1, 1, 4/42); distribute(0, 1, 8/42); distribute(1, 1, 4/42); distribute(2, 1, 2/42);
            distribute(-2, 2, 1/42); distribute(-1, 2, 2/42); distribute(0, 2, 4/42); distribute(1, 2, 2/42); distribute(2, 2, 1/42);
          }
        }
      }

      for (let i = 0; i < data.length; i += 4) {
        const idx = (i / 4) * 3;
        data[i] = buf[idx];
        data[i + 1] = buf[idx + 1];
        data[i + 2] = buf[idx + 2];
        data[i + 3] = 255;
      }
    } else {
      // Ordered Bayer or Stochastic Noise
      for (let y = 0; y < height; y += scale) {
        for (let x = 0; x < width; x += scale) {
          let rSum = 0, gSum = 0, bSum = 0, count = 0;
          for (let dy = 0; dy < scale && y + dy < height; dy++) {
            for (let dx = 0; dx < scale && x + dx < width; dx++) {
              const idx = ((y + dy) * width + (x + dx)) * 4;
              rSum += data[idx];
              gSum += data[idx + 1];
              bSum += data[idx + 2];
              count++;
            }
          }
          if (count === 0) continue;
          const avgR = rSum / count;
          const avgG = gSum / count;
          const avgB = bSum / count;
          const lum = avgR * 0.299 + avgG * 0.587 + avgB * 0.114;

          let offset = 0;
          if (algorithm === 'bayer2') {
            const bX = Math.floor(x / scale) % 2;
            const bY = Math.floor(y / scale) % 2;
            offset = (bayer2[bY][bX] / 4 - 0.5) * 64 * strength;
          } else if (algorithm === 'bayer4') {
            const bX = Math.floor(x / scale) % 4;
            const bY = Math.floor(y / scale) % 4;
            offset = (bayer4[bY][bX] / 16 - 0.5) * 64 * strength;
          } else if (algorithm === 'bayer8') {
            const bX = Math.floor(x / scale) % 8;
            const bY = Math.floor(y / scale) % 8;
            offset = (bayer8[bY][bX] / 64 - 0.5) * 64 * strength;
          } else if (algorithm === 'noise') {
            offset = (Math.random() - 0.5) * 64 * strength;
          }

          const adjustedLum = Math.max(0, Math.min(255, lum + offset));
          const colorIdx = Math.floor((adjustedLum / 255) * (colors.length - 0.001));
          const c = colors[Math.max(0, Math.min(colors.length - 1, colorIdx))];

          for (let dy = 0; dy < scale && y + dy < height; dy++) {
            for (let dx = 0; dx < scale && x + dx < width; dx++) {
              const idx = ((y + dy) * width + (x + dx)) * 4;
              data[idx] = c[0];
              data[idx + 1] = c[1];
              data[idx + 2] = c[2];
            }
          }
        }
      }
    }

    ctx.putImageData(imgData, 0, 0);
  }
};
