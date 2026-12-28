import { amountText, groupBySection } from './ingredient-sections';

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
