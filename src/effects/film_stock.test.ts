import { describe, it, expect } from 'vitest';
import { formatStops, effectiveIso } from './film_stock';

describe('formatStops', () => {
  it('formatta i terzi di stop', () => {
    expect(formatStops(0)).toBe('0');
    expect(formatStops(1 / 3)).toBe('+⅓');
    expect(formatStops(2 / 3)).toBe('+⅔');
    expect(formatStops(2)).toBe('+2');
    expect(formatStops(-4 / 3)).toBe('−1⅓');
  });
});

describe('effectiveIso', () => {
  it('calcola e aggancia alla scala ISO standard', () => {
    expect(effectiveIso('bn400', 0)).toBe(400);
    expect(effectiveIso('bn400', 1 / 3)).toBe(500);
    expect(effectiveIso('bn400', 3)).toBe(3200);
    expect(effectiveIso('bn400', -3)).toBe(50);
    expect(effectiveIso('diacromo64', 3)).toBe(500);
    expect(effectiveIso(undefined, 0)).toBe(400);
  });
});
