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

interface PassPart {
  preamble: string;
  body: string;
}

function splitMain(src: string): PassPart | null {
  const m = /void\s+main\s*\(\s*\)\s*\{/.exec(src);
  if (!m) return null;

  const open = src.indexOf('{', m.index);
  let depth = 0;
  for (let i = open; i < src.length; i++) {
    const ch = src[i];
    if (ch === '{') depth++;
    else if (ch === '}') {
      depth--;
      if (depth === 0) {
        return { preamble: src.slice(0, m.index).trim(), body: src.slice(open + 1, i) };
      }
    }
  }
  return null;
}

/**
 * Esporta un effetto GPU in ISF 2.0. Le passate multiple diventano un unico
 * shader con PASSINDEX e target `z0_p0`, `z0_p1`, ...; la v1 (una passata)
 * resta senza PASSES.
 */
export function buildIsfEffect(def: EffectDefinition, gpu: GpuEffect | undefined): string | null {
  if (!gpu || gpu.passes.length === 0) return null;

  const parts = gpu.passes.map(splitMain);
  if (parts.some((p) => !p)) return null;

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
        break;
      case 'string': {
        if (!isHex(p.default)) return null;
        const [r, g, b] = hexToRgb(p.default);
        inputs.push({ NAME: name, TYPE: 'color', LABEL: label, DEFAULT: [r, g, b, 1] });
        break;
      }
      default:
        return null;
    }
  }

  const multi = gpu.passes.length > 1;
  const targetOf = (i: number) => `z0_p${i}`;
  const auxTarget = gpu.auxFromPass !== undefined
    ? (gpu.auxFromPass > 0 ? targetOf(gpu.auxFromPass - 1) : null)
    : null;
  if (gpu.auxFromPass !== undefined && !auxTarget) return null;

  const transform = (src: string, prev: string, aux: string | null): string | null => {
    let s = src;
    s = s.replace(/\bu_img\b/g, prev);
    s = s.replace(/\bu_src\b/g, 'inputImage');
    if (gpu.auxFromPass !== undefined) {
      if (!aux) return null;
      s = s.replace(/\bu_aux\b/g, aux);
    }
    s = s.replace(/\bfragColor\b/g, 'gl_FragColor');
    s = s.replace(/\bvUv\b/g, 'isf_FragNormCoord');
    s = s.replace(/\bresolution\b/g, 'RENDERSIZE');
    s = s.replace(/\btexture\(/g, 'IMG_NORM_PIXEL(');
    return s;
  };

  const transformed = parts.map((p, i) => {
    const prev = i === 0 ? 'inputImage' : targetOf(i - 1);
    const preamble = transform(p!.preamble, prev, auxTarget);
    const body = transform(p!.body, prev, auxTarget);
    return preamble === null || body === null ? null : { preamble, body };
  });
  if (transformed.some((p) => !p)) return null;

  let code: string;
  if (!multi) {
    const p = transformed[0]!;
    code = (p.preamble ? p.preamble + '\n' : '') + `void main() {\n${p.body}\n}`;
  } else {
    const unique = Array.from(new Set(transformed.map((p) => p!.preamble).filter(Boolean)));
    const preambles = unique.filter((p) => !unique.some((q) => q !== p && q.startsWith(p)));

    const branches = transformed.map((p, i) => {
      const kw = i === 0 ? 'if' : 'else if';
      return `  ${kw} (PASSINDEX == ${i}) {\n${p!.body}\n  }`;
    }).join('\n');

    code = (preambles.length ? preambles.join('\n') + '\n' : '') + `void main() {\n${branches}\n}`;
  }

  for (const p of params) {
    const name = names.get(p.id)!;
    if (p.type === 'boolean') {
      code = code.replace(new RegExp(`\\bu_${p.id}\\s*>\\s*0\\.5\\b`, 'g'), name);
    } else if (p.type === 'color' || p.type === 'string') {
      code = code.replace(new RegExp(`\\bu_${p.id}\\b`, 'g'), `${name}.rgb`);
    } else {
      code = code.replace(new RegExp(`\\bu_${p.id}\\b`, 'g'), name);
    }
  }

  if (/\bu_[A-Za-z0-9_]+/.test(code) || /\btexture\(/.test(code)) return null;

  const meta: Record<string, unknown> = {
    DESCRIPTION: def.descriptionKey ? t(def.descriptionKey, undefined, def.description) : def.description,
    CREDIT: 'Zer0lab',
    ISFVSN: '2.0',
    VSN: multi ? '2.0' : '1.0',
    CATEGORIES: ['Zer0lab', ...(def.darkroom ? ['Darkroom'] : [])],
    INPUTS: inputs,
  };

  if (multi) {
    meta.PASSES = gpu.passes.map((_, i) => (i < gpu.passes.length - 1 ? { TARGET: targetOf(i) } : {}));
  }

  return `/*${JSON.stringify(meta, null, 2)}*/\n\n${code.trim()}\n`;
}
