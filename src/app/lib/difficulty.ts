import { DifficultyLevel } from './api-client';

/** For the levels 1 to 5. */
const NAMES = ['Very easy', 'Easy', 'Medium', 'Hard', 'Very hard'];

/** A difficulty level as the API knows it, with a name to show. */
export interface NamedDifficulty extends DifficultyLevel {
  name: string;
}

export function withName(difficulty: DifficultyLevel): NamedDifficulty {
  return { ...difficulty, name: difficultyName(difficulty) };
}

export function difficultyName({ level }: DifficultyLevel): string {
  return NAMES[level - 1] ?? `Level ${level}`;
}
