import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { ReactiveFormsModule } from '@angular/forms';
import { InputTextModule } from 'primeng/inputtext';
import { SelectModule } from 'primeng/select';
import { startWith, switchMap } from 'rxjs';
import { FieldErrorDirective } from '../../lib/field-error.directive';
import { showsError } from '../../lib/form-validators';
import { SOURCE_KINDS, SourceField, sourceKind } from '../../lib/recipe-source';
import { SourceForm } from './source-form';

const LABELS: Record<SourceField, string> = {
  title: 'Title',
  author: 'Author',
  url: 'Link',
  isbn: 'ISBN',
  issue: 'Issue',
  page: 'Page',
};

const HINTS: Partial<Record<SourceField, string>> = {
  url: 'https://…',
  issue: 'For example 2026-04',
  page: 'For example 112-113',
};

/** Where a recipe comes from. Shows only the fields that the chosen type has. */
@Component({
  selector: 'app-source-editor',
  templateUrl: './source-editor.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  imports: [FieldErrorDirective, InputTextModule, ReactiveFormsModule, SelectModule],
})
export class SourceEditorComponent {
  readonly form = input.required<SourceForm>();

  protected readonly kinds = [...SOURCE_KINDS]; // PrimeNG wants a mutable list
  protected readonly hints = HINTS;
  protected readonly invalid = showsError;

  private readonly type = toSignal(
    toObservable(this.form).pipe(switchMap(({ controls: { type } }) => type.valueChanges.pipe(startWith(type.value)))),
  );
  protected readonly fields = computed(() => {
    const kind = sourceKind(this.type());
    return (kind?.fields ?? []).map(name => ({ name, label: this.label(name), optional: !kind?.required.includes(name) }));
  });

  private label(name: SourceField): string {
    return LABELS[name];
  }

  protected error(name: SourceField): string {
    const { errors } = this.form().controls[name];
    if (errors?.['maxlength']) {
      return `Use at most ${errors['maxlength'].requiredLength} characters.`;
    }
    if (errors?.['url']) {
      return 'Enter a full link that starts with http:// or https://.';
    }
    if (errors?.['isbn']) {
      return 'This is not a valid ISBN. Check the digits.';
    }
    return `${LABELS[name]} is required.`;
  }
}
