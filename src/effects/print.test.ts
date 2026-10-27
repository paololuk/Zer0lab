import { describe, it, expect } from 'vitest';
import { printContrast } from './print';

describe('printContrast', () => {
  it('è neutro a grado 2.5', () => {
    expect(printContrast(2.5)).toBeCloseTo(1);
  });

  it('è morbido a grado 0', () => {
    expect(printContrast(0)).toBeCloseTo(0.55);
  });

  it('è duro a grado 5', () => {
    expect(printContrast(5)).toBeCloseTo(1.45);
  });

  it('clampa fuori range', () => {
    expect(printContrast(-1)).toBeCloseTo(0.55);
    expect(printContrast(9)).toBeCloseTo(1.45);
  });
});
