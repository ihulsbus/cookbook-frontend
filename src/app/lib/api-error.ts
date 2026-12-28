import { HttpErrorResponse } from '@angular/common/http';

/** What the backend says when a role is missing. It explains nothing to a user. */
const MISSING_ROLE = 'insufficient permissions';

export function isNotFound(error: unknown): boolean {
  return error instanceof HttpErrorResponse && error.status === 404;
}

/**
 * Text to show for a failed API call: the backend's own explanation when it
 * refused the request, otherwise the fallback.
 */
export function apiErrorMessage(error: unknown, fallback: string): string {
  if (!(error instanceof HttpErrorResponse) || error.status < 400 || error.status >= 500) {
    return fallback;
  }
  if (error.status === 401) {
    return 'Your session has ended. Log in again.';
  }
  const text: unknown = error.error?.error;
  const reason = typeof text === 'string' && text ? text : null;
  if (error.status === 403 && (reason === null || reason === MISSING_ROLE)) {
    return 'You do not have permission to do this.';
  }
  return reason ?? fallback;
}
