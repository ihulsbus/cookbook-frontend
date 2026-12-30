import { normalizeName } from './normalize-name';

describe('normalizeName', () => {
  it('ignores case, accents and extra spaces', () => {
    expect(normalizeName('  Crème   BRÛLÉE ')).toBe('creme brulee');
  });
});
