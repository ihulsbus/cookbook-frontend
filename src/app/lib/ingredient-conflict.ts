import { HttpErrorResponse } from '@angular/common/http';
import { Ingredient, IngredientConflict } from './api-client';

/** Existing ingredients that kept a new one from being created. */
export interface SimilarIngredients {
  candidates: Ingredient[];
  /** Whether the name itself is taken. Only a merely similar name can be created anyway. */
  exact: boolean;
}

/** Reads the "did you mean" answer of the backend, or returns null for any other error. */
export function similarIngredients(error: unknown): SimilarIngredients | null {
  if (!(error instanceof HttpErrorResponse) || error.status !== 409) {
    return null;
  }
  const conflict = error.error as Partial<IngredientConflict> | null;
  return conflict?.candidates?.length ? { candidates: conflict.candidates, exact: conflict.error === 'ingredient already exists' } : null;
}
