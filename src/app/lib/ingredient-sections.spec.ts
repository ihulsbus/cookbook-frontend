import { amountText, groupBySection, scaledAmountText, servingsLimit } from './ingredient-sections';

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
    ['50', 'g', 6, 5, '42 g'],
    ['200', 'g', 6, 5, '167 g'],
    ['7', 'g', 6, 5, '5.8 g'],
    ['0.5', 'g', 6, 5, '0.42 g'],
    ['9.96', 'g', 2, 4, '20 g'],
    ['41.6667', 'g', 5, 5, '41.6667 g'],
    ['1', 'kg', 6, 5, '0.83 kg'],
    ['12.5', 'kg', 6, 5, '10.42 kg'],
    ['0.05', 'kg', 6, 1, '0.0083 kg'],
    ['1', 'tsp', 6, 5, '¾ tsp'],
    ['2', 'tbsp', 6, 5, '1⅔ tbsp'],
    ['1', 'c', 8, 1, '⅛ c'],
    ['0.25', 'tsp', 4, 3, '¼ tsp'],
    ['0.3333', 'c', 1, 3, '1 c'],
    ['0.3333', 'pcs', 8, 3, '⅛ pcs'],
    ['0.1', 'tsp', 10, 11, '< ⅛ tsp'],
    ['2', 'cloves', 6, 5, '1⅔ cloves'],
    ['1.5', 'tbsp', 4, 4, '1.5 tbsp'],
    ['999999.9999', 'g', 1, 10_000_000, '9999999999000 g'],
    ['0', 'g', 4, 2, ''],
    ['0.0000', undefined, 4, 2, ''],
    ['3', undefined, 4, 2, '1.5'],
    ['3', 'tbsp', 4, 2, '1½ tbsp'],
  ])('shows %s %s for %s servings as "%s" to %s', (quantity, unit_short_name, from, to, text) => {
    expect(scaledAmountText({ ingredient_id: 'i1', quantity, unit_short_name }, { from, to })).toBe(text);
  });

  it.each([
    [1, 8, '⅛ pcs'],
    [1, 4, '¼ pcs'],
    [1, 3, '⅓ pcs'],
    [1, 2, '½ pcs'],
    [2, 3, '⅔ pcs'],
    [3, 4, '¾ pcs'],
    [4, 3, '1⅓ pcs'],
    [6, 3, '2 pcs'],
    [5, 6, '¾ pcs'],
    [19, 20, '1 pcs'],
  ])('shows %s/%s of a piece as "%s"', (to, from, text) => {
    expect(scaledAmountText({ ingredient_id: 'i1', quantity: '1', unit_short_name: 'pcs' }, { from, to })).toBe(text);
  });
});

describe('servingsLimit', () => {
  const line = (quantity: string, unit_short_name?: string) => ({ ingredient_id: `${quantity} ${unit_short_name}`, quantity, unit_short_name });

  it.each([
    ['1', 'pcs', 8, 1],
    ['1', 'pcs', 12, 2],
    ['1', 'cloves', 24, 3],
    ['0.3333', 'pcs', 8, 3],
    ['1', 'tsp', 12, 2],
    ['0.25', 'tsp', 4, 2],
    // Already smaller than what can be measured.
    ['0.1', 'tsp', 4, 4],
    // Can be weighed, or has no amount.
    ['0.0025', 'g', 4, 1],
    ['0.05', 'kg', 50, 1],
    ['0', 'pcs', 4, 1],
    ['1', undefined, 50, 1],
  ])('shows a recipe with %s %s for %s servings for at least %s', (quantity, unit, from, servings) => {
    expect(servingsLimit([line(quantity, unit)], from).servings).toBe(servings);
  });

  it('names the ingredient that is the first to become too small', () => {
    const egg = line('1', 'pcs');
    expect(servingsLimit([line('500', 'g'), line('3', 'pcs'), egg, line('2', 'tsp')], 24)).toEqual({ servings: 3, line: egg });
    expect(servingsLimit([line('500', 'g')], 12)).toEqual({ servings: 1 });
  });
});
