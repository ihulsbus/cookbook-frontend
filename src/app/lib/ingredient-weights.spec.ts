import { FormControl } from '@angular/forms';
import { gramsPer, weightPerOne, weightValidator } from './ingredient-weights';

describe('weightPerOne', () => {
  it.each([
    [101, 100, '1.01'],
    [101.239, 100, '1.0124'],
    [0.005, 100, '0.0001'],
    [50, 1, '50'],
    [null, 100, undefined],
  ])('stores %s g per %s as %s', (grams, amount, stored) => {
    expect(weightPerOne(grams, amount)).toBe(stored);
  });
});

describe('gramsPer', () => {
  it.each([
    ['1.01', 100, 101],
    ['0.5700', 100, 57],
    ['50.0000', 1, 50],
    ['0.0000', 1, null],
    [null, 100, null],
    [undefined, 100, null],
  ])('shows %s times %s as %s', (stored, amount, grams) => {
    expect(gramsPer(stored, amount)).toBe(grams);
  });
});

describe('weightValidator', () => {
  it.each([
    [null, 100, true],
    [101, 100, true],
    [0.005, 100, true],
    [0.004, 100, false], // would be stored as 0
    [0, 1, false],
    [-1, 1, false],
    [999_999, 1, true],
    [1_000_000, 1, false],
    [1_000_000, 100, true],
  ])('with %s g per %s says %s', (grams, amount, valid) => {
    expect(new FormControl(grams, weightValidator(amount)).valid).toBe(valid);
  });
});
