import { Directive, DOCUMENT, inject, Injectable } from '@angular/core';

const FOCUSABLE = 'a[href], button, input, select, textarea, [tabindex]:not([tabindex="-1"]), [contenteditable]';
const IN_DIALOG = '.p-dialog-mask, .p-drawer';

/** Remembers what was last used on the page itself, which is what opened the current dialog. */
@Injectable({ providedIn: 'root' })
export class LastUsedElement {
  private readonly document = inject(DOCUMENT);
  private element: HTMLElement | null = null;

  constructor() {
    // Clicks as well, because Safari does not give the focus to a button that is clicked.
    for (const event of ['focusin', 'click']) {
      this.document.addEventListener(event, ({ target }) => this.remember(target as Element), true);
    }
  }

  private remember(target: Element): void {
    // Lists of options are drawn outside the app, but can belong to a dialog.
    if (target.closest('app-root') && !target.closest(IN_DIALOG)) {
      this.element = target.closest<HTMLElement>(FOCUSABLE) ?? this.element;
    }
  }

  /** Focuses it, or the start of the page when it is gone or disabled. */
  focus(): void {
    this.element?.focus({ preventScroll: true });
    if (!this.element || this.document.activeElement !== this.element) {
      this.document.querySelector('main')?.focus({ preventScroll: true });
    }
  }
}

/** Puts the focus back where it was when a dialog closes. PrimeNG leaves it at the top of the page. */
@Directive({
  // eslint-disable-next-line @angular-eslint/directive-selector -- so that no dialog can forget it
  selector: 'p-dialog, p-confirmdialog, p-drawer',
  host: { '(onHide)': 'lastUsed.focus()' },
})
export class ReturnFocusDirective {
  protected readonly lastUsed = inject(LastUsedElement);
}
