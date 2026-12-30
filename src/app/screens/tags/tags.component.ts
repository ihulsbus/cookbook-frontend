import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { FormControl, ReactiveFormsModule, Validators } from '@angular/forms';
import { MessageService } from 'primeng/api';
import { ButtonModule } from 'primeng/button';
import { DialogModule } from 'primeng/dialog';
import { IconFieldModule } from 'primeng/iconfield';
import { InputIconModule } from 'primeng/inputicon';
import { InputTextModule } from 'primeng/inputtext';
import { SkeletonModule } from 'primeng/skeleton';
import { TableModule } from 'primeng/table';
import { LoadErrorComponent } from '../../components/load-error/load-error.component';
import { apiErrorMessage } from '../../lib/api-error';
import { Tag, TagService } from '../../lib/api-client';
import { countText } from '../../lib/count-text';
import { FieldErrorDirective } from '../../lib/field-error.directive';
import { FirstErrorService } from '../../lib/first-error.service';
import { notBlank, showsError } from '../../lib/form-validators';
import { normalizeName } from '../../lib/normalize-name';
import { fetchAllPages } from '../../lib/pagination';
import { ReturnFocusDirective } from '../../lib/return-focus.directive';
import { sortByName } from '../../lib/sort-by-name';
import { existingTag, MAX_TAG_LENGTH } from '../../lib/tag-conflict';

/** The tags of all recipes. Only for admins: everyone else adds tags while editing a recipe. */
@Component({
  selector: 'app-tags',
  templateUrl: './tags.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  imports: [ButtonModule, DialogModule, FieldErrorDirective, IconFieldModule, InputIconModule, InputTextModule, LoadErrorComponent, ReactiveFormsModule, ReturnFocusDirective, SkeletonModule, TableModule],
})
export class TagsComponent {
  private readonly tagService = inject(TagService);
  private readonly messages = inject(MessageService);
  private readonly firstError = inject(FirstErrorService);

  private readonly tags = signal<Tag[] | undefined>(undefined);
  protected readonly loadError = signal('');
  protected readonly query = signal('');
  protected readonly first = signal(0);
  protected readonly shown = computed(() => {
    const wanted = normalizeName(this.query());
    return this.tags()?.filter(({ name }) => normalizeName(name).includes(wanted));
  });
  /** Read out after a search. */
  protected readonly found = computed(() => (this.query() && !this.loadError() ? countText(this.shown()?.length ?? 0, 'tag') : ''));

  protected readonly renaming = signal<Tag | null>(null);
  protected readonly deleting = signal<Tag | null>(null);
  protected readonly busy = signal(false);
  protected readonly maxLength = MAX_TAG_LENGTH;
  protected readonly invalid = showsError;
  protected readonly name = new FormControl('', { nonNullable: true, validators: [notBlank, Validators.maxLength(MAX_TAG_LENGTH)] });
  protected readonly loss = computed(() => {
    const count = this.deleting()?.recipe_count ?? 0;
    return count ? `${count} ${count === 1 ? 'recipe loses' : 'recipes lose'} this tag.` : 'No recipe has this tag.';
  });

  constructor() {
    this.load();
  }

  protected load(): void {
    this.loadError.set('');
    fetchAllPages<Tag>((page, limit) => this.tagService.getAllTags(page, limit)).subscribe({
      next: tags => this.tags.set(sortByName(tags)),
      error: error => {
        this.tags.set([]);
        this.loadError.set(apiErrorMessage(error, 'The tags could not be loaded.'));
      },
    });
  }

  protected search(text: string): void {
    this.query.set(text.trim());
    this.first.set(0);
  }

  protected rename(tag: Tag): void {
    this.name.reset(tag.name);
    this.renaming.set(tag);
  }

  protected save({ id }: Tag): void {
    if (this.busy()) {
      return;
    }
    if (this.name.invalid) {
      this.name.markAsTouched();
      this.firstError.focus();
      return;
    }
    this.busy.set(true);
    this.messages.clear();
    this.tagService.updateTag(id, { id, name: this.name.value.trim() }).subscribe({
      next: tag => {
        this.busy.set(false);
        this.renaming.set(null);
        this.messages.add({ severity: 'success', summary: 'Tag renamed', detail: tag.name });
        this.load();
      },
      error: error => {
        this.busy.set(false);
        const existing = existingTag(error);
        const detail = existing ? `The tag "${existing.name}" already exists.` : apiErrorMessage(error, 'The tag could not be renamed.');
        this.messages.add({ severity: 'error', summary: 'Not saved', detail });
      },
    });
  }

  protected delete({ id, name }: Tag): void {
    if (this.busy()) {
      return;
    }
    this.busy.set(true);
    this.messages.clear();
    this.tagService.deleteTag(id).subscribe({
      next: () => {
        this.busy.set(false);
        this.deleting.set(null);
        this.messages.add({ severity: 'success', summary: 'Tag deleted', detail: name });
        this.load();
      },
      error: error => {
        this.busy.set(false);
        this.deleting.set(null);
        this.messages.add({ severity: 'error', summary: 'Not deleted', detail: apiErrorMessage(error, 'The tag could not be deleted.') });
      },
    });
  }
}
