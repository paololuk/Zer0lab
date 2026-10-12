import { EffectDefinition } from './types';

const CHARSETS: Record<string, string> = {
  standard: ' .:-=+*#%@',
  blocks: '  ▂▃▄▅▆▇█',
  simple: ' .-+*#@',
  binary: ' 01',
  dense: ' /\\_\#$@&%*+~.-',
  minimal: ' .',
  retro: ' .:-=+#@',
  symbols: ' ░▒▓█'
};

export const asciiEffect: EffectDefinition = {
  id: 'ascii',
  name: 'ASCII ArtKit Studio',
  description: 'Professional ASCII conversion engine with Edge Detection, color sampling, and typographic control.',
  category: 'retro',
  parameters: {
    colorMode: {
      id: 'colorMode',
      label: 'ASCII Color Mode',
      type: 'select',
      default: 'original',
      options: [
        { label: 'Original Image Colors', value: 'original' },
        { label: 'Amber Phosphor', value: 'amber' },
        { label: 'Matrix Green', value: 'matrix' },
        { label: 'Cyberpunk Neon', value: 'cyberpunk' },
        { label: 'Monochrome White', value: 'mono' }
      ]
    },
    charset: { 
      id: 'charset', 
      label: 'Character Sequence', 
      type: 'select', 
      default: 'standard',
      options: [
        { label: 'Standard', value: 'standard' },
        { label: 'Blocks', value: 'blocks' },
        { label: 'Simple', value: 'simple' },
        { label: 'Binary', value: 'binary' },
        { label: 'Dense', value: 'dense' },
        { label: 'Minimal', value: 'minimal' },
        { label: 'Retro', value: 'retro' },
        { label: 'Symbols', value: 'symbols' }
      ]
    },
    fontFamily: {
      id: 'fontFamily',
      label: 'Font Family',
      type: 'select',
      default: 'monospace',
      options: [
        { label: 'Monospace', value: 'monospace' },
        { label: 'Courier New', value: 'Courier New' },
        { label: 'Consolas', value: 'Consolas' },
        { label: 'Lucida Console', value: 'Lucida Console' }
      ]
    },
    fontSize: { 
      id: 'fontSize', 
      label: 'Base Font Size', 
      type: 'slider', 
      min: 6, 
      max: 24, 
      step: 1, 
      default: 10,
      unit: 'px'
    },
    fontScale: {
      id: 'fontScale',
      label: 'Font Scale',
      type: 'slider',
      min: 0.5,
      max: 2.0,
      step: 0.05,
      default: 1.0
    },
    charSpacing: {
      id: 'charSpacing',
      label: 'Character Spacing',
      type: 'slider',
      min: 0.5,
      max: 2.0,
      step: 0.05,
      default: 1.0
    },
    lineHeight: {
      id: 'lineHeight',
      label: 'Line Height',
      type: 'slider',
      min: 0.5,
      max: 2.0,
      step: 0.05,
      default: 1.0
    },
    contrast: {
      id: 'contrast',
      label: 'Contrast',
      type: 'slider',
      min: 0.1,
      max: 3.0,
      step: 0.1,
      default: 1.0
    },
    brightness: {
      id: 'brightness',
      label: 'Brightness',
      type: 'slider',
      min: -100,
      max: 100,
      step: 1,
      default: 0
    },
    invert: {
      id: 'invert',
      label: 'Invert Luminance',
      type: 'boolean',
      default: false
    },
    edgeDetection: {
      id: 'edgeDetection',
      label: 'Enable Edge Detection',
      type: 'boolean',
      default: false
    },
    edgeThreshold: {
      id: 'edgeThreshold',
      label: 'Edge Threshold',
      type: 'slider',
      min: 5,
      max: 150,
      step: 1,
      default: 40
    },
    overlayOriginal: {
      id: 'overlayOriginal',
      label: 'Overlay Original',
      type: 'boolean',
      default: false
    },
    overlayOpacity: {
      id: 'overlayOpacity',
      label: 'Overlay Opacity (%)',
      type: 'slider',
      min: 0,
      max: 100,
      step: 5,
      default: 20
    }
  },
  apply: (ctx, width, height, params) => {
    const colorMode = params.colorMode || 'original';
    const charsetKey = params.charset || 'standard';
    const chars = CHARSETS[charsetKey] || CHARSETS.standard;
    const fontFamily = params.fontFamily || 'monospace';
    const baseSize = Number(params.fontSize) || 10;
    const fontScale = Number(params.fontScale) || 1.0;
    const actualFontSize = Math.max(4, Math.round(baseSize * fontScale));
    
    const charSpacing = Number(params.charSpacing) || 1.0;
    const lineHeight = Number(params.lineHeight) || 1.0;
    
    const contrast = Number(params.contrast) || 1.0;
    const brightness = Number(params.brightness) || 0;
    const invert = Boolean(params.invert);
    
    const edgeDetection = Boolean(params.edgeDetection);
    const edgeThreshold = Number(params.edgeThreshold) || 40;

    const overlayOriginal = Boolean(params.overlayOriginal);
    const overlayOpacity = (Number(params.overlayOpacity) || 20) / 100;

    const imgData = ctx.getImageData(0, 0, width, height);
    const data = imgData.data;

    // Process grayscale & edge detection
    const gray = new Float32Array(width * height);
    for (let i = 0; i < data.length; i += 4) {
      gray[i / 4] = data[i] * 0.299 + data[i + 1] * 0.587 + data[i + 2] * 0.114;
    }

    let processedGray = new Float32Array(width * height);

    if (edgeDetection) {
      const gxKernel = [-1, 0, 1, -2, 0, 2, -1, 0, 1];
      const gyKernel = [-1, -2, -1, 0, 0, 0, 1, 2, 1];

      for (let y = 0; y < height; y++) {
        for (let x = 0; x < width; x++) {
          if (y === 0 || y === height - 1 || x === 0 || x === width - 1) {
            processedGray[y * width + x] = 0;
            continue;
          }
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
          let mag = Math.sqrt(pixelX * pixelX + pixelY * pixelY);
          if (mag < edgeThreshold) {
            mag = 0;
          } else {
            mag = Math.min(255, mag * 1.5);
          }
          processedGray[y * width + x] = mag;
        }
      }
    } else {
      processedGray.set(gray);
    }

    // Draw dark background for ASCII art
    ctx.fillStyle = colorMode === 'original' ? '#050505' : (colorMode === 'amber' ? '#120a00' : (colorMode === 'matrix' ? '#000f00' : '#0a0a0a'));
    ctx.fillRect(0, 0, width, height);

    ctx.font = `${actualFontSize}px ${fontFamily}`;
    ctx.textBaseline = 'top';

    const charWidth = actualFontSize * 0.6 * charSpacing;
    const stepY = actualFontSize * lineHeight;

    for (let y = 0; y < height; y += stepY) {
      for (let x = 0; x < width; x += charWidth) {
        let sum = 0, count = 0;
        let rSum = 0, gSum = 0, bSum = 0;
        const sampleXEnd = Math.min(width, x + charWidth);
        const sampleYEnd = Math.min(height, y + stepY);

        for (let sy = Math.floor(y); sy < sampleYEnd; sy++) {
          for (let sx = Math.floor(x); sx < sampleXEnd; sx++) {
            const pixelIdx = sy * width + sx;
            sum += processedGray[pixelIdx];
            const dataIdx = pixelIdx * 4;
            rSum += data[dataIdx];
            gSum += data[dataIdx + 1];
            bSum += data[dataIdx + 2];
            count++;
          }
        }

        if (count === 0) continue;

        let avg = sum / count;

        if (!edgeDetection) {
          avg += brightness;
          avg = 128 + (avg - 128) * contrast;
          avg = Math.max(0, Math.min(255, avg));
        }

        if (invert) {
          avg = 255 - avg;
        }

        const charIdx = Math.floor((avg / 255) * (chars.length - 1));
        const char = chars[Math.min(Math.max(0, charIdx), chars.length - 1)];

        if (colorMode === 'original') {
          const r = Math.round(rSum / count);
          const g = Math.round(gSum / count);
          const b = Math.round(bSum / count);
          ctx.fillStyle = `rgb(${r}, ${g}, ${b})`;
        } else if (colorMode === 'amber') {
          const val = Math.floor((avg / 255) * 200 + 55);
          ctx.fillStyle = `rgb(255, ${Math.floor(val * 0.85)}, 40)`;
        } else if (colorMode === 'matrix') {
          const val = Math.floor((avg / 255) * 200 + 55);
          ctx.fillStyle = `rgb(40, ${val}, 40)`;
        } else if (colorMode === 'cyberpunk') {
          const val = Math.floor((avg / 255) * 200 + 55);
          ctx.fillStyle = `rgb(0, ${val}, 255)`;
        } else {
          // mono
          const val = Math.round(avg);
          ctx.fillStyle = `rgb(${val}, ${val}, ${val})`;
        }

        ctx.fillText(char, Math.round(x), Math.round(y));
      }
    }

    // Optional Overlay Original with proper globalAlpha blending
    if (overlayOriginal && overlayOpacity > 0) {
      const tempCanvas = document.createElement('canvas');
      tempCanvas.width = width;
      tempCanvas.height = height;
      const tCtx = tempCanvas.getContext('2d');
      if (tCtx) {
        tCtx.putImageData(imgData, 0, 0);
        ctx.save();
        ctx.globalAlpha = overlayOpacity;
        ctx.drawImage(tempCanvas, 0, 0);
        ctx.restore();
      }
    }
  }
};
