import { afterNextRender, DOCUMENT, inject, Injectable, Injector } from '@angular/core';

/** Goes to the first field that is wrong, after a form was refused. */
@Injectable({ providedIn: 'root' })
export class FirstErrorService {
  private readonly document = inject(DOCUMENT);
  private readonly injector = inject(Injector);

  /** Looks in the open dialog, or else in the page. The fallback is for an error that is not about a field. */
  focus(fallback?: string): void {
    afterNextRender(
      () => {
        const form = [...this.document.querySelectorAll('.p-dialog')].at(-1) ?? this.document.querySelector('main');
        const field = form?.querySelector<HTMLElement>('[aria-invalid="true"]') ?? (fallback ? form?.querySelector<HTMLElement>(fallback) : null);
        field?.scrollIntoView({ block: 'center' });
        field?.focus({ preventScroll: true });
      },
      { injector: this.injector },
    );
  }
}
