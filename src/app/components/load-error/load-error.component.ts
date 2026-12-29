import { Component, ElementRef, inject, input, output, ChangeDetectionStrategy } from '@angular/core';
import { ButtonModule } from 'primeng/button';
import { MessageModule } from 'primeng/message';

/** Says what could not be loaded, and lets the user try again. */
@Component({
  selector: 'app-load-error',
  imports: [ButtonModule, MessageModule],
  host: { class: 'block' },
  changeDetection: ChangeDetectionStrategy.Eager,
  template: `
    <p-message [severity]="severity()">
      <div class="flex flex-wrap items-center gap-x-4 gap-y-2">
        <span>{{ message() }}</span>
        <p-button size="small" label="Try again" severity="secondary" [rounded]="true" [outlined]="true" (onClick)="tryAgain()" />
      </div>
    </p-message>
  `,
})
export class LoadErrorComponent {
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);

  readonly message = input.required<string>();
  readonly severity = input<'error' | 'warn'>('error');
  readonly retry = output<void>();

  protected tryAgain(): void {
    // The button goes away while loading, so the focus has to go somewhere else.
    const { nativeElement } = this.host;
    const dialog = nativeElement.closest('.p-dialog, .p-drawer');
    // On phones, the Close button of a form is hidden.
    const button = dialog?.querySelector<HTMLElement>('.p-dialog-footer button') ?? dialog?.querySelector('button');
    (button ?? nativeElement.closest('main'))?.focus({ preventScroll: true });
    this.retry.emit();
  }
}
