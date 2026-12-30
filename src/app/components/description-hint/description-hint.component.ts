import { DecimalPipe } from '@angular/common';
import { Component, input, ChangeDetectionStrategy } from '@angular/core';
import { FormControl } from '@angular/forms';
import { MAX_DESCRIPTION_LENGTH, showsError } from '../../lib/form-validators';

const COUNT_FROM = MAX_DESCRIPTION_LENGTH * 0.9;

/** What is wrong with a recipe's description, and its length once that gets close to the limit. */
@Component({
  selector: 'app-description-hint',
  imports: [DecimalPipe],
  host: { class: 'flex justify-between gap-4' },
  changeDetection: ChangeDetectionStrategy.Eager,
  template: `
    <small aria-live="polite" class="text-error">
      @if (showsError(control())) {
        <span>
          @if (control().hasError('maxlength')) {
            Use at most {{ max | number }} characters.
          } @else {
            Description is required.
          }
        </span>
      }
    </small>
    @if (control().value.length >= countFrom) {
      <small class="shrink-0 tabular-nums" [class]="control().hasError('maxlength') ? 'text-error' : 'text-muted-color'">{{ control().value.length | number }} / {{ max | number }}</small>
    }
  `,
})
export class DescriptionHintComponent {
  readonly control = input.required<FormControl<string>>();

  protected readonly max = MAX_DESCRIPTION_LENGTH;
  protected readonly countFrom = COUNT_FROM;
  protected readonly showsError = showsError;
}
