import { describe, it, expect } from 'vitest';
import { developmentFactor } from './development';

describe('developmentFactor', () => {
  it('è nominale a 8 s, 20 °C, 50%', () => {
    expect(developmentFactor(8, 20, 50)).toBeCloseTo(1);
  });

  it('raddoppia il tempo', () => {
    expect(developmentFactor(16, 20, 50)).toBeCloseTo(2);
  });

  it('cresce con la temperatura', () => {
    expect(developmentFactor(8, 25, 50)).toBeCloseTo(Math.SQRT2);
  });

  it('cresce con l’agitazione', () => {
    expect(developmentFactor(8, 20, 100)).toBeCloseTo(1.4);
  });

  it('è zero senza tempo', () => {
    expect(developmentFactor(0, 20, 50)).toBe(0);
  });
});
