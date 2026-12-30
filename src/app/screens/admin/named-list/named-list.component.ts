import { HttpErrorResponse } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, computed, inject, input, OnInit, signal } from '@angular/core';
import { FormControl, FormsModule, ReactiveFormsModule, Validators } from '@angular/forms';
import { MessageService } from 'primeng/api';
import { ButtonModule } from 'primeng/button';
import { DialogModule } from 'primeng/dialog';
import { IconFieldModule } from 'primeng/iconfield';
import { InputIconModule } from 'primeng/inputicon';
import { InputTextModule } from 'primeng/inputtext';
import { SelectModule } from 'primeng/select';
import { SkeletonModule } from 'primeng/skeleton';
import { TableModule } from 'primeng/table';
import { Observable } from 'rxjs';
import { LoadErrorComponent } from '../../../components/load-error/load-error.component';
import { apiErrorMessage } from '../../../lib/api-error';
import { FieldErrorDirective } from '../../../lib/field-error.directive';
import { FirstErrorService } from '../../../lib/first-error.service';
import { notBlank, showsError } from '../../../lib/form-validators';
import { existingEntry, MAX_NAME_LENGTH, NamedEntriesService, NamedEntry, NamedKind } from '../../../lib/named-entries';
import { normalizeName } from '../../../lib/normalize-name';
import { ReturnFocusDirective } from '../../../lib/return-focus.directive';
import { sortByName } from '../../../lib/sort-by-name';

const TITLES: Record<NamedKind, string> = { tag: 'Tags', category: 'Categories', cuisine: 'Cuisines' };

/** An entry whose recipes all get another one. */
interface Merge {
  from: NamedEntry;
  /** Why the user is asked this, when it is not what they chose. */
  reason?: string;
}

/** The tags, categories or cuisines of all recipes. */
@Component({
  selector: 'app-named-list',
  templateUrl: './named-list.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  imports: [ButtonModule, DialogModule, FieldErrorDirective, FormsModule, IconFieldModule, InputIconModule, InputTextModule, LoadErrorComponent, ReactiveFormsModule, ReturnFocusDirective, SelectModule, SkeletonModule, TableModule],
})
export class NamedListComponent implements OnInit {
  private readonly service = inject(NamedEntriesService);
  private readonly messages = inject(MessageService);
  private readonly firstError = inject(FirstErrorService);

  /** From the route. */
  readonly kind = input.required<NamedKind>();
  private readonly api = computed(() => this.service.of(this.kind()));
  protected readonly title = computed(() => TITLES[this.kind()]);
  protected readonly plural = computed(() => this.title().toLowerCase());

  private readonly entries = signal<NamedEntry[] | undefined>(undefined);
  protected readonly loadError = signal('');
  protected readonly query = signal('');
  protected readonly first = signal(0);
  protected readonly shown = computed(() => {
    const wanted = normalizeName(this.query());
    return this.entries()?.filter(({ name }) => normalizeName(name).includes(wanted));
  });
  /** Read out after a search. */
  protected readonly found = computed(() => {
    const count = this.shown()?.length ?? 0;
    const name = count === 1 ? this.kind() : this.plural();
    return this.query() && !this.loadError() ? `${count || 'No'} ${name} found` : '';
  });

  /** The entry that gets another name, or one without an ID to create. */
  protected readonly editing = signal<NamedEntry | null>(null);
  protected readonly deleting = signal<NamedEntry | null>(null);
  protected readonly merging = signal<Merge | null>(null);
  /** The ID of the entry to keep. */
  protected readonly into = signal<string | null>(null);
  protected readonly others = computed(() => (this.entries() ?? []).filter(({ id }) => id !== this.merging()?.from.id));

  protected readonly busy = signal(false);
  protected readonly maxLength = MAX_NAME_LENGTH;
  protected readonly invalid = showsError;
  protected readonly name = new FormControl('', { nonNullable: true, validators: [notBlank, Validators.maxLength(MAX_NAME_LENGTH)] });

  protected readonly loss = computed(() => {
    const count = this.deleting()?.recipe_count ?? 0;
    const recipesLose = count === 1 ? 'recipe loses' : 'recipes lose';
    return count ? `${count} ${recipesLose} this ${this.kind()}.` : `No recipe has this ${this.kind()}.`;
  });
  protected readonly mergeEffect = computed(() => {
    const { name = '', recipe_count = 0 } = this.merging()?.from ?? {};
    const into = this.others().find(({ id }) => id === this.into())?.name ?? `another ${this.kind()}`;
    const recipesGet = recipe_count === 1 ? 'recipe gets' : 'recipes get';
    const recipes = recipe_count ? `${recipe_count} ${recipesGet} ${into} instead of ${name}.` : `No recipe has ${name}.`;
    return `${recipes} ${name} is then deleted. This cannot be undone.`;
  });

  ngOnInit(): void {
    this.load();
  }

  protected load(): void {
    this.loadError.set('');
    this.api().all().subscribe({
      next: entries => this.entries.set(sortByName(entries)),
      error: error => {
        this.entries.set([]);
        this.loadError.set(apiErrorMessage(error, `The ${this.plural()} could not be loaded.`));
      },
    });
  }

  protected search(text: string): void {
    this.query.set(text.trim());
    this.first.set(0);
  }

  protected edit(entry: NamedEntry): void {
    this.name.reset(entry.name);
    this.editing.set(entry);
  }

  protected create(): void {
    this.edit({ id: '', name: '' });
  }

  protected save(entry: NamedEntry): void {
    if (this.busy()) {
      return;
    }
    if (this.name.invalid) {
      this.name.markAsTouched();
      this.firstError.focus();
      return;
    }
    const name = this.name.value.trim();
    this.run(entry.id ? this.api().rename(entry.id, name) : this.api().create(name), {
      next: ({ name }) => {
        this.editing.set(null);
        this.succeed(entry.id ? 'renamed' : 'created', name);
      },
      error: error => {
        const existing = existingEntry(error, this.kind());
        if (existing && entry.id) {
          this.editing.set(null);
          this.merge(entry, existing.id, `${existing.name} already exists. You can merge ${entry.name} into it.`);
          return;
        }
        this.fail('Not saved', existing ? `The ${this.kind()} "${existing.name}" already exists.` : apiErrorMessage(error, `The ${this.kind()} could not be saved.`));
      },
    });
  }

  /** Asks for the entry to keep. */
  protected merge(from: NamedEntry, into: string | null = null, reason?: string): void {
    this.into.set(into);
    this.merging.set({ from, reason });
  }

  protected confirmMerge({ from }: Merge): void {
    const into = this.into();
    if (this.busy() || !into) {
      return;
    }
    this.run(this.api().merge(from.id, into), {
      next: ({ name }) => {
        this.merging.set(null);
        this.succeed('merged', `${from.name} is now ${name}.`);
      },
      error: error => {
        this.merging.set(null);
        this.fail('Not merged', apiErrorMessage(error, `The ${this.plural()} could not be merged.`));
        this.load(); // one of them may be gone
      },
    });
  }

  protected askDelete(entry: NamedEntry): void {
    // Every recipe needs a cuisine.
    if (this.kind() === 'cuisine' && entry.recipe_count) {
      this.replace(entry);
    } else {
      this.deleting.set(entry);
    }
  }

  private replace(cuisine: NamedEntry): void {
    this.merge(cuisine, null, `Recipes use ${cuisine.name}, and every recipe needs a cuisine. Choose the one they get instead.`);
  }

  protected delete(entry: NamedEntry): void {
    if (this.busy()) {
      return;
    }
    this.run(this.api().delete(entry.id), {
      next: () => {
        this.deleting.set(null);
        this.succeed('deleted', entry.name);
      },
      error: error => {
        this.deleting.set(null);
        const recipe_count: unknown = error instanceof HttpErrorResponse && error.error?.recipe_count;
        if (typeof recipe_count === 'number') {
          this.replace({ ...entry, recipe_count }); // a recipe started to use it in the meantime
          return;
        }
        this.fail('Not deleted', apiErrorMessage(error, `The ${this.kind()} could not be deleted.`));
      },
    });
  }

  private run<T>(request: Observable<T>, { next, error }: { next: (value: T) => void; error: (error: unknown) => void }): void {
    this.busy.set(true);
    this.messages.clear();
    request.subscribe({
      next: value => {
        this.busy.set(false);
        next(value);
      },
      error: reason => {
        this.busy.set(false);
        error(reason);
      },
    });
  }

  private succeed(what: string, detail: string): void {
    this.messages.add({ severity: 'success', summary: `${this.kind()[0].toUpperCase()}${this.kind().slice(1)} ${what}`, detail });
    this.load();
  }

  private fail(summary: string, detail: string): void {
    this.messages.add({ severity: 'error', summary, detail });
  }
}
