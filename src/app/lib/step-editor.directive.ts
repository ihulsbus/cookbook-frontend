import { Directive, effect, input, signal } from '@angular/core';
import { EditorInitEvent } from 'primeng/editor';

/** Makes a text editor work with the keyboard and screen readers. The value is its name. */
@Directive({
  selector: 'p-editor[appStepEditor]',
  host: { '(onInit)': 'prepare($any($event))' },
})
export class StepEditorDirective {
  readonly name = input.required<string>({ alias: 'appStepEditor' });

  private readonly text = signal<HTMLElement | null>(null);

  constructor() {
    // A step gets another number when one before it is deleted.
    effect(() => this.text()?.setAttribute('aria-label', this.name()));
  }

  protected prepare({ editor }: EditorInitEvent): void {
    // Quill would type a tab, which leaves no way to the next field.
    delete editor.keyboard.bindings['Tab'];
    editor.root.setAttribute('role', 'textbox');
    editor.root.setAttribute('aria-multiline', 'true');
    this.text.set(editor.root);
  }
}
