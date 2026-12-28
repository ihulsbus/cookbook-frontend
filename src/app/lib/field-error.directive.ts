import { Directive, effect, ElementRef, inject, input } from '@angular/core';

const FIELD = 'input, [role="combobox"], .ql-editor';

/** Links a field to its error for screen readers. The value is the ID of the error, or null when there is none. */
@Directive({ selector: '[appFieldError]' })
export class FieldErrorDirective {
  readonly errorId = input.required<string | null>({ alias: 'appFieldError' });

  constructor() {
    const host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
    effect(() => {
      const id = this.errorId();
      // PrimeNG's fields have the real one inside.
      const field = host.matches(FIELD) ? host : host.querySelector(FIELD);
      if (id) {
        field?.setAttribute('aria-invalid', 'true');
        field?.setAttribute('aria-describedby', id);
      } else {
        field?.removeAttribute('aria-invalid');
        field?.removeAttribute('aria-describedby');
      }
    });
  }
}
