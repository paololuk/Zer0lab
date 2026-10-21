import { describe, it, expect } from 'vitest';
import { DEFAULT_PRESETS } from './presets';
import { effectsRegistry } from './effects/registry';

describe('preset di fabbrica', () => {
  for (const [name, preset] of Object.entries(DEFAULT_PRESETS)) {
    it(`${name}: effetti e parametri validi`, () => {
      expect(preset.items.length).toBeGreaterThan(0);

      for (const item of preset.items) {
        const def = effectsRegistry[item.effectId];
        if (!def) throw new Error(`effetto sconosciuto: ${item.effectId}`);

        for (const [key, value] of Object.entries(item.params)) {
          const p = def.parameters[key];
          if (!p) throw new Error(`parametro sconosciuto: ${item.effectId}.${key}`);

          if (p.type === 'slider') {
            expect(typeof value, `${item.effectId}.${key} deve essere un numero`).toBe('number');
            if (p.min !== undefined) expect(value, `${item.effectId}.${key} sotto il minimo`).toBeGreaterThanOrEqual(p.min);
            if (p.max !== undefined) expect(value, `${item.effectId}.${key} sopra il massimo`).toBeLessThanOrEqual(p.max);
          } else if (p.type === 'boolean') {
            expect(typeof value, `${item.effectId}.${key} deve essere boolean`).toBe('boolean');
          } else if (p.type === 'select') {
            expect(
              p.options?.some((o) => o.value === String(value)),
              `${item.effectId}.${key}: valore non valido "${value}"`,
            ).toBe(true);
          } else {
            expect(typeof value, `${item.effectId}.${key} deve essere string`).toBe('string');
          }
        }
      }
    });
  }
});
