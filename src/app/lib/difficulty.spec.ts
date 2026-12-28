import { difficultyName, withName } from './difficulty';

describe('difficulty', () => {
  it('has a word for every level', () => {
    expect([1, 2, 3, 4, 5].map(level => difficultyName({ id: 'd', level }))).toEqual(['Very easy', 'Easy', 'Medium', 'Hard', 'Very hard']);
  });

  it('falls back to the number of a level it does not know', () => {
    expect(withName({ id: 'd', level: 6 })).toEqual({ id: 'd', level: 6, name: 'Level 6' });
  });
});
