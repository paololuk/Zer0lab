import { describe, it, expect } from 'vitest';
import { buildIsfEffect } from './isf';
import { effectsRegistry } from './effects/registry';
import { GPU_EFFECTS } from './render/shaders';

const build = (id: string) => buildIsfEffect(effectsRegistry[id], GPU_EFFECTS[id]);

function metaOf(isf: string) {
  const start = isf.indexOf('/*') + 2;
  const end = isf.indexOf('*/');
  return JSON.parse(isf.slice(start, end));
}

describe('buildIsfEffect', () => {
  it('esporta recolor (passata singola) con input tipizzati', () => {
    const isf = build('recolor');
    expect(isf).toBeTruthy();
    expect(isf!).toContain('IMG_NORM_PIXEL(inputImage');
    expect(isf!).toContain('gl_FragColor');
    expect(isf!).not.toMatch(/\bu_/);

    const meta = metaOf(isf!);
    expect(meta.ISFVSN).toBe('2.0');
    expect(meta.PASSES).toBeUndefined();
    expect(meta.INPUTS[0]).toEqual({ NAME: 'inputImage', TYPE: 'image' });
    expect(meta.INPUTS.some((i: any) => i.NAME === 'colorMode' && i.TYPE === 'long')).toBe(true);
    expect(meta.INPUTS.some((i: any) => i.NAME === 'customColor1' && i.TYPE === 'color')).toBe(true);
    expect(meta.INPUTS.some((i: any) => i.NAME === 'mixValue' && i.TYPE === 'float')).toBe(true);
    expect(isf!).toContain('mixValue');
    expect(isf!).toContain('mix(');
  });

  it('mappa i boolean come bool e riscrive il confronto', () => {
    const isf = build('dodge_burn');
    expect(isf).toBeTruthy();
    const meta = metaOf(isf!);
    expect(meta.INPUTS.some((i: any) => i.NAME === 'invert' && i.TYPE === 'bool')).toBe(true);
    expect(isf!).toContain('if (invert)');
    expect(isf!).not.toContain('u_invert');
  });

  it('esporta tutti gli effetti GPU, inclusi i multi-passata', () => {
    for (const id of Object.keys(GPU_EFFECTS)) {
      const isf = build(id);
      expect(isf, `export ISF mancante per ${id}`).toBeTruthy();
      expect(isf!, `u_ residuo in ${id}`).not.toMatch(/\bu_/);

      const meta = metaOf(isf!);
      const passes = GPU_EFFECTS[id].passes.length;
      if (passes > 1) {
        expect(meta.PASSES, `PASSES mancante in ${id}`).toHaveLength(passes);
        expect(isf!, `PASSINDEX mancante in ${id}`).toContain('PASSINDEX');
        expect(isf!, `target mancante in ${id}`).toContain('z0_p0');
      } else {
        expect(meta.PASSES, `PASSES inatteso in ${id}`).toBeUndefined();
      }
    }
  });

  it('mappa u_aux sul target della passata giusta (blur_optical)', () => {
    const isf = build('blur_optical');
    expect(isf).toBeTruthy();
    expect(isf!).toContain('IMG_NORM_PIXEL(z0_p2');
    expect(metaOf(isf!).PASSES).toHaveLength(7);
  });

  it('rifiuta gli effetti senza shader GPU', () => {
    expect(build('ascii')).toBeNull();
    expect(build('dither')).toBeNull();
  });
});
