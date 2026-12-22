import { HttpErrorResponse } from '@angular/common/http';

/**
 * Text to show for a failed API call: the backend's own explanation when it
 * refused the request, otherwise the fallback.
 */
export function apiErrorMessage(error: unknown, fallback: string): string {
  if (error instanceof HttpErrorResponse && error.status >= 400 && error.status < 500) {
    const text: unknown = error.error?.error;
    if (typeof text === 'string' && text) {
      return text;
    }
  }
  return fallback;
}
