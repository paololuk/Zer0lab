import type { EffectDefinition } from './effects/types';
import type { GpuEffect } from './render/shaders';
import { t } from './i18n';

const isHex = (v: unknown): v is string => typeof v === 'string' && /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(v);

// Nomi che in GLSL/ISF sono funzioni, keyword o uniform automatiche.
const RESERVED = new Set([
  'mix', 'clamp', 'step', 'smoothstep', 'min', 'max', 'abs', 'sign', 'floor', 'ceil', 'fract',
  'half', 'fixed', 'double', 'mod', 'pow', 'exp', 'log', 'exp2', 'log2', 'sqrt', 'inversesqrt', 'sin', 'cos', 'tan',
  'asin', 'acos', 'atan', 'radians', 'degrees', 'length', 'distance', 'dot', 'cross',
  'normalize', 'reflect', 'refract', 'faceforward', 'texture', 'textureLod', 'textureGrad',
  'texelFetch', 'textureSize', 'any', 'all', 'not', 'lessThan', 'lessThanEqual',
  'greaterThan', 'greaterThanEqual', 'equal', 'notEqual', 'input', 'output', 'filter',
  'sample', 'common', 'partition', 'active', 'inputImage', 'RENDERSIZE', 'TIME',
  'FRAMEINDEX', 'PASSINDEX', 'isf_FragNormCoord',
]);

const safeName = (id: string): string => (RESERVED.has(id) ? `${id}Value` : id);

function hexToRgb(hex: string): [number, number, number] {
  let s = hex.replace('#', '');
  if (s.length === 3) s = s.split('').map((c) => c + c).join('');
  const n = parseInt(s, 16);
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
}

function labelOf(key: string | undefined, fallback: string): string {
  return key ? t(key, undefined, fallback) : fallback;
}

/**
 * Esporta un effetto GPU a passata singola nel formato ISF (v1).
 * Restituisce `null` per effetti multi-passata, CPU o con parametri non mappabili.
 */
export function buildIsfEffect(def: EffectDefinition, gpu: GpuEffect | undefined): string | null {
  if (!gpu || gpu.passes.length !== 1 || gpu.auxFromPass !== undefined) return null;

  let code = gpu.passes[0];
  if (/\bu_aux\b/.test(code)) return null;

  const params = Object.values(def.parameters);
  const names = new Map(params.map((p) => [p.id, safeName(p.id)]));
  const inputs: Array<Record<string, unknown>> = [{ NAME: 'inputImage', TYPE: 'image' }];

  for (const p of params) {
    const label = labelOf(p.labelKey, p.label);
    const name = names.get(p.id)!;

    switch (p.type) {
      case 'slider':
        inputs.push({
          NAME: name,
          TYPE: 'float',
          LABEL: label,
          DEFAULT: Number(p.default) || 0,
          MIN: p.min ?? 0,
          MAX: p.max ?? 1,
        });
        break;

      case 'boolean':
        inputs.push({ NAME: name, TYPE: 'bool', LABEL: label, DEFAULT: !!p.default });
        code = code.replace(new RegExp(`\\bu_${p.id}\\s*>\\s*0\\.5\\b`, 'g'), name);
        break;

      case 'select': {
        const options = p.options ?? [];
        const idx = Math.max(0, options.findIndex((o) => o.value === String(p.default)));
        inputs.push({
          NAME: name,
          TYPE: 'long',
          LABEL: label,
          DEFAULT: idx,
          VALUES: options.map((_, i) => i),
          LABELS: options.map((o) => labelOf(o.labelKey, o.label)),
        });
        break;
      }

      case 'color':
        inputs.push({ NAME: name, TYPE: 'color', LABEL: label, DEFAULT: [0, 0, 0, 1] });
        code = code.replace(new RegExp(`\\bu_${p.id}\\b`, 'g'), `${name}.rgb`);
        break;

      case 'string': {
        if (!isHex(p.default)) return null;
        const [r, g, b] = hexToRgb(p.default);
        inputs.push({ NAME: name, TYPE: 'color', LABEL: label, DEFAULT: [r, g, b, 1] });
        code = code.replace(new RegExp(`\\bu_${p.id}\\b`, 'g'), `${name}.rgb`);
        break;
      }

      default:
        return null;
    }
  }

  code = code.replace(/\bu_img\b/g, 'inputImage');
  code = code.replace(/\bu_src\b/g, 'inputImage');
  code = code.replace(/\bfragColor\b/g, 'gl_FragColor');
  code = code.replace(/\bvUv\b/g, 'isf_FragNormCoord');
  code = code.replace(/\bresolution\b/g, 'RENDERSIZE');
  code = code.replace(/\btexture\(/g, 'IMG_NORM_PIXEL(');

  for (const p of params) {
    if (p.type === 'color' || p.type === 'string') continue;
    code = code.replace(new RegExp(`\\bu_${p.id}\\b`, 'g'), names.get(p.id)!);
  }

  if (/\bu_[A-Za-z0-9_]+/.test(code) || /\btexture\(/.test(code)) return null;

  const meta = {
    DESCRIPTION: def.descriptionKey ? t(def.descriptionKey, undefined, def.description) : def.description,
    CREDIT: 'Zer0lab',
    ISFVSN: '2.0',
    VSN: '1.0',
    CATEGORIES: ['Zer0lab', ...(def.darkroom ? ['Darkroom'] : [])],
    INPUTS: inputs,
  };

  return `/*${JSON.stringify(meta, null, 2)}*/\n\n${code.trim()}\n`;
}
