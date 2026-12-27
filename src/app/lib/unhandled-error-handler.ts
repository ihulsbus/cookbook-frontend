import { HttpErrorResponse } from '@angular/common/http';
import { ErrorHandler, inject, Injectable, Injector } from '@angular/core';
import { MessageService } from 'primeng/api';
import { apiErrorMessage } from './api-error';

/**
 * Tells the user about failed requests that no component handles, so that
 * nothing fails in silence. Components that show an error themselves catch it,
 * which keeps it from being shown twice.
 */
@Injectable()
export class UnhandledErrorHandler extends ErrorHandler {
  private readonly injector = inject(Injector);

  override handleError(error: unknown): void {
    super.handleError(error);
    const cause = (error as { rejection?: unknown } | null)?.rejection ?? error; // from a promise
    if (cause instanceof HttpErrorResponse) {
      this.injector.get(MessageService).add({ severity: 'error', summary: 'Error', detail: apiErrorMessage(cause, 'Something went wrong. Try again later.'), life: 8000 });
    }
  }
}
