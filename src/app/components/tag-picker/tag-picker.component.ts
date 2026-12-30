import { ChangeDetectionStrategy, Component, inject, input, model, output, signal } from '@angular/core';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { MessageService } from 'primeng/api';
import { AutoCompleteModule } from 'primeng/autocomplete';
import { apiErrorMessage } from '../../lib/api-error';
import { Tag, TagService } from '../../lib/api-client';
import { CLOSE_AT_ONCE } from '../../lib/close-at-once';
import { normalizeName } from '../../lib/normalize-name';
import { existingEntry, MAX_NAME_LENGTH } from '../../lib/named-entries';

/** An entry of the list that creates a tag. Its name is what the list shows and screen readers say. */
interface CreateOption {
  id: null;
  name: string;
  newName: string;
}
type Option = Tag | CreateOption;

/** Finds tags while typing, or creates one when it does not exist yet. */
@Component({
  selector: 'app-tag-picker',
  templateUrl: './tag-picker.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  imports: [AutoCompleteModule, ReactiveFormsModule],
})
export class TagPickerComponent {
  private readonly tagService = inject(TagService);
  private readonly messages = inject(MessageService);

  readonly control = input.required<FormControl<Tag[]>>();
  /** All tags to choose from. */
  readonly tags = input.required<Tag[]>();
  readonly inputId = input.required<string>();
  readonly labelId = input.required<string>();
  /** Whether a new tag is being created, which is not in the control until that is done. */
  readonly creating = model(false);
  /** A tag that may be missing from the list of all tags. */
  readonly found = output<Tag>();

  protected readonly closeAtOnce = CLOSE_AT_ONCE;
  protected readonly maxLength = MAX_NAME_LENGTH;
  protected readonly options = signal<Option[]>([]);

  protected search(text: string): void {
    const newName = text.trim().replace(/\s+/g, ' ');
    const wanted = normalizeName(text);
    const matches: Option[] = this.tags()
      .filter(({ name }) => normalizeName(name).includes(wanted))
      .map(({ id, name }) => ({ id, name }));
    const known = !wanted || matches.some(({ name }) => normalizeName(name) === wanted);
    this.options.set(known ? matches : [...matches, { id: null, name: `Create "${newName}"`, newName }]);
  }

  /** Until the next search, the list would still create the name as it was a moment ago. */
  protected typing(): void {
    this.options.update(options => options.filter(({ id }) => id !== null));
  }

  protected select(option: Option): void {
    if (option.id === null) {
      // The field has already added the entry itself as if it were a tag.
      this.control().setValue(this.control().value.filter(({ id }) => id !== null));
      this.create(option.newName);
    }
  }

  private create(name: string): void {
    this.creating.set(true);
    this.messages.clear();
    this.tagService.createTag({ name } as Tag).subscribe({
      next: tag => {
        this.creating.set(false);
        this.add(tag);
        this.messages.add({ severity: 'success', summary: 'Tag created', detail: tag.name });
      },
      error: error => {
        this.creating.set(false);
        const existing = existingEntry(error, 'tag');
        if (existing) {
          this.add(existing);
        } else {
          this.messages.add({ severity: 'error', summary: 'Not created', detail: apiErrorMessage(error, 'The tag could not be created.') });
        }
      },
    });
  }

  private add({ id, name }: Tag): void {
    this.found.emit({ id, name });
    const chosen = this.control().value;
    if (!chosen.some(tag => tag.id === id)) {
      this.control().setValue([...chosen, { id, name }]);
    }
  }
}
