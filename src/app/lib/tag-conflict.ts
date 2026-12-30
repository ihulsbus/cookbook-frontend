import { HttpErrorResponse } from '@angular/common/http';
import { Tag, TagConflict } from './api-client';

/** The limit of the backend. */
export const MAX_TAG_LENGTH = 100;

/** Returns the tag that already has the name, or null for any other error. */
export function existingTag(error: unknown): Tag | null {
  if (!(error instanceof HttpErrorResponse) || error.status !== 409) {
    return null;
  }
  return (error.error as Partial<TagConflict> | null)?.tag ?? null;
}
