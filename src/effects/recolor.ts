import { EffectDefinition } from './types';

export const recolorEffect: EffectDefinition = {
  id: 'recolor',
  name: 'Advanced Color Engine & Palette Pro',
  nameKey: 'recolor.name',
  description: 'Professional color grading, custom hex palettes, gradient maps, duotone mapping and precise color adjustments.',
  descriptionKey: 'recolor.desc',
  category: 'color',
  parameters: {
    colorMode: {
      id: 'colorMode',
      label: 'Color Engine Mode',
      labelKey: 'recolor.param.colorMode',
      type: 'select',
      default: 'preset',
      options: [
        { label: 'Tavolozze curate', value: 'preset', labelKey: 'recolor.mode.preset' },
        { label: 'Duotone personalizzato', value: 'custom', labelKey: 'recolor.mode.custom' },
        { label: 'Mappa gradiente', value: 'gradient', labelKey: 'recolor.mode.gradient' }
      ]
    },
    preset: {
      id: 'preset',
      label: 'Tavolozza',
      labelKey: 'recolor.param.preset',
      type: 'select',
      default: 'amber',
      options: [
        { label: 'Amber Phosphor', value: 'amber', labelKey: 'recolor.palette.amber' },
        { label: 'Terminal Green', value: 'green', labelKey: 'recolor.palette.green' },
        { label: 'Cyberpunk Neon', value: 'cyberpunk', labelKey: 'recolor.palette.cyberpunk' },
        { label: 'Synthwave Sunset', value: 'synthwave', labelKey: 'recolor.palette.synthwave' },
        { label: 'Matrix Code', value: 'matrix', labelKey: 'recolor.palette.matrix' },
        { label: 'GameBoy Classic', value: 'gameboy', labelKey: 'recolor.palette.gameboy' }
      ],
      visibleWhen: { param: 'colorMode', equals: 'preset' }
    },
    gradientPreset: {
      id: 'gradientPreset',
      label: 'Gradiente',
      labelKey: 'recolor.param.gradientPreset',
      type: 'select',
      default: 'sunset',
      options: [
        { label: 'Sunset Orange / Purple / Blue', value: 'sunset', labelKey: 'recolor.gradient.sunset' },
        { label: 'Neon Cyber / Pink / Cyan', value: 'neon', labelKey: 'recolor.gradient.neon' },
        { label: 'Bleach Bypass / Cinematic', value: 'bleach', labelKey: 'recolor.gradient.bleach' },
        { label: 'Solarized Darkroom', value: 'solarized', labelKey: 'recolor.gradient.solarized' }
      ],
      visibleWhen: { param: 'colorMode', equals: 'gradient' }
    },
    customColor1: {
      id: 'customColor1',
      label: 'Shadow / Base Color (Hex)',
      labelKey: 'recolor.param.customColor1',
      type: 'string',
      default: '#120a00',
      visibleWhen: { param: 'colorMode', equals: 'custom' }
    },
    customColor2: {
      id: 'customColor2',
      label: 'Highlight Color (Hex)',
      labelKey: 'recolor.param.customColor2',
      type: 'string',
      default: '#ff8c00',
      visibleWhen: { param: 'colorMode', equals: 'custom' }
    },
    mix: {
      id: 'mix',
      label: 'Palette Mix / Tint Intensity (%)',
      labelKey: 'recolor.param.mix',
      type: 'slider',
      min: 0,
      max: 100,
      step: 1,
      default: 100
    },
    brightness: {
      id: 'brightness',
      label: 'Brightness Adjust',
      labelKey: 'recolor.param.brightness',
      type: 'slider',
      min: -50,
      max: 50,
      step: 1,
      default: 0
    },
    contrast: {
      id: 'contrast',
      label: 'Contrast Adjust',
      labelKey: 'recolor.param.contrast',
      type: 'slider',
      min: 0.5,
      max: 2.0,
      step: 0.1,
      default: 1.0
    }
  },
  apply: (ctx, width, height, params) => {
    const colorMode = params.colorMode || 'preset';
    const preset = params.preset || 'amber';
    const gradPreset = params.gradientPreset || 'sunset';
    const hex1 = params.customColor1 || '#120a00';
    const hex2 = params.customColor2 || '#ff8c00';
    const mix = (Number(params.mix) ?? 100) / 100;
    const brightness = Number(params.brightness) || 0;
    const contrast = Number(params.contrast) || 1.0;

    const imgData = ctx.getImageData(0, 0, width, height);
    const data = imgData.data;

    const parseHex = (hex: string) => {
      let c = hex.replace('#', '');
      if (c.length === 3) c = c.split('').map(char => char + char).join('');
      const num = parseInt(c, 16);
      return [num >> 16, (num >> 8) & 255, num & 255];
    };

    // Helper for gradient multi-stop evaluation
    interface ColorStop {
      pos: number;
      rgb: number[];
    }

    const evaluateGradient = (stops: ColorStop[], t: number) => {
      t = Math.max(0, Math.min(1, t));
      let lower = stops[0];
      let upper = stops[stops.length - 1];

      for (let i = 0; i < stops.length - 1; i++) {
        if (t >= stops[i].pos && t <= stops[i + 1].pos) {
          lower = stops[i];
          upper = stops[i + 1];
          break;
        }
      }

      const span = upper.pos - lower.pos;
      const factor = span === 0 ? 0 : (t - lower.pos) / span;

      const r = Math.round(lower.rgb[0] + (upper.rgb[0] - lower.rgb[0]) * factor);
      const g = Math.round(lower.rgb[1] + (upper.rgb[1] - lower.rgb[1]) * factor);
      const b = Math.round(lower.rgb[2] + (upper.rgb[2] - lower.rgb[2]) * factor);
      return [r, g, b];
    };

    let getMappedColor = (lumNorm: number): number[] => {
      return [0, 0, 0];
    };

    if (colorMode === 'preset') {
      let shadow = [18, 10, 0];
      let high = [255, 165, 0];
      if (preset === 'amber') {
        shadow = [18, 10, 0]; high = [255, 165, 0];
      } else if (preset === 'green') {
        shadow = [0, 20, 0]; high = [0, 255, 65];
      } else if (preset === 'cyberpunk') {
        shadow = [15, 5, 30]; high = [0, 255, 255];
      } else if (preset === 'synthwave') {
        shadow = [40, 10, 50]; high = [255, 0, 128];
      } else if (preset === 'matrix') {
        shadow = [0, 5, 0]; high = [50, 255, 50];
      } else if (preset === 'gameboy') {
        shadow = [15, 56, 15]; high = [155, 188, 15];
      }
      getMappedColor = (t) => [
        Math.round(shadow[0] + (high[0] - shadow[0]) * t),
        Math.round(shadow[1] + (high[1] - shadow[1]) * t),
        Math.round(shadow[2] + (high[2] - shadow[2]) * t)
      ];
    } else if (colorMode === 'custom') {
      const c1 = parseHex(hex1);
      const c2 = parseHex(hex2);
      getMappedColor = (t) => [
        Math.round(c1[0] + (c2[0] - c1[0]) * t),
        Math.round(c1[1] + (c2[1] - c1[1]) * t),
        Math.round(c1[2] + (c2[2] - c1[2]) * t)
      ];
    } else if (colorMode === 'gradient') {
      let stops: ColorStop[] = [];
      if (gradPreset === 'sunset') {
        stops = [
          { pos: 0.0, rgb: [10, 10, 40] },   // Deep Night Blue
          { pos: 0.4, rgb: [180, 40, 100] }, // Magenta/Purple
          { pos: 0.75, rgb: [255, 140, 0] }, // Warm Orange
          { pos: 1.0, rgb: [255, 230, 150] } // Bright Sun
        ];
      } else if (gradPreset === 'neon') {
        stops = [
          { pos: 0.0, rgb: [5, 0, 20] },     // Void Violet
          { pos: 0.5, rgb: [255, 0, 128] },  // Neon Pink
          { pos: 1.0, rgb: [0, 255, 255] }   // Cyan Highlights
        ];
      } else if (gradPreset === 'bleach') {
        stops = [
          { pos: 0.0, rgb: [20, 25, 30] },   // Shadow Cyan-Gray
          { pos: 0.5, rgb: [110, 120, 130] },// Midtone Silver
          { pos: 1.0, rgb: [240, 245, 250] } // Blown Highlight
        ];
      } else if (gradPreset === 'solarized') {
        stops = [
          { pos: 0.0, rgb: [0, 43, 54] },    // Base03
          { pos: 0.5, rgb: [181, 137, 0] },  // Yellow
          { pos: 1.0, rgb: [253, 246, 227] } // Base3
        ];
      }
      getMappedColor = (t) => evaluateGradient(stops, t);
    }

    for (let i = 0; i < data.length; i += 4) {
      const origR = data[i];
      const origG = data[i + 1];
      const origB = data[i + 2];

      // Luminance
      let lum = origR * 0.299 + origG * 0.587 + origB * 0.114;

      // Apply brightness & contrast
      lum = (lum - 128) * contrast + 128 + brightness;
      lum = Math.max(0, Math.min(255, lum)) / 255;

      const mapped = getMappedColor(lum);

      // Blend with original based on mix percentage
      data[i] = Math.round(origR * (1 - mix) + mapped[0] * mix);
      data[i + 1] = Math.round(origG * (1 - mix) + mapped[1] * mix);
      data[i + 2] = Math.round(origB * (1 - mix) + mapped[2] * mix);
    }

    ctx.putImageData(imgData, 0, 0);
  }
};
