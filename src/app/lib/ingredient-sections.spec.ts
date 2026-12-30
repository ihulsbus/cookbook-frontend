import { amountText, groupBySection, scaledAmountText } from './ingredient-sections';

describe('groupBySection', () => {
  const butter = { ingredient_id: 'i1', quantity: '50' };
  const sponge = { ingredient_id: 'i1', quantity: '100', section: 'Topping' };
  const sugar = { ingredient_id: 'i2', quantity: '1' };

  it('puts lines without a section first and keeps the order of the others', () => {
    expect(groupBySection([butter, sponge, sugar])).toEqual([
      { name: '', lines: [butter, sugar] },
      { name: 'Topping', lines: [sponge] },
    ]);
  });

  it('keeps known sections without lines', () => {
    expect(groupBySection([sponge], ['Filling', 'Topping']).map(({ name }) => name)).toEqual(['', 'Filling', 'Topping']);
  });
});

describe('amountText', () => {
  it.each([
    ['0.0025', 'g', '0.0025 g'],
    ['2', undefined, '2'],
    ['0', 'g', ''],
    ['0.0000', undefined, ''],
  ])('shows %s %s as "%s"', (quantity, unit, text) => {
    expect(amountText({ ingredient_id: 'i1', quantity }, unit)).toBe(text);
  });
});

describe('scaledAmountText', () => {
  it.each([
    ['500', 'g', 4, 2, '250 g'],
    ['3', 'pcs', 4, 2, '1½ pcs'],
    ['0.0025', 'g', 4, 2, '0.0013 g'],
    ['0.0001', 'g', 4, 1, '< 0.0001 g'],
    ['500.0000', 'g', 4, 4, '500 g'],
    ['0.1', 'g', 1, 3, '0.3 g'],
    ['0.1234', 'g', 3, 3, '0.1234 g'],
    ['1', 'g', 3, 7, '2.3333 g'],
    ['999999.9999', 'g', 1, 10_000_000, '9999999999000 g'],
    ['0', 'g', 4, 2, ''],
    ['0.0000', undefined, 4, 2, ''],
    ['3', undefined, 4, 2, '1.5'],
    ['3', 'tbsp', 4, 2, '1.5 tbsp'],
  ])('shows %s %s for %s servings as "%s" to %s', (quantity, unit_short_name, from, to, text) => {
    expect(scaledAmountText({ ingredient_id: 'i1', quantity, unit_short_name }, { from, to })).toBe(text);
  });

  it.each([
    [1, 4, '¼ pcs'],
    [1, 3, '⅓ pcs'],
    [1, 2, '½ pcs'],
    [2, 3, '⅔ pcs'],
    [3, 4, '¾ pcs'],
    [4, 3, '1⅓ pcs'],
    [6, 3, '2 pcs'],
    [1, 5, '0.2 pcs'],
  ])('shows %s/%s of a piece as "%s"', (to, from, text) => {
    expect(scaledAmountText({ ingredient_id: 'i1', quantity: '1', unit_short_name: 'pcs' }, { from, to })).toBe(text);
  });
});
