import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, input, signal } from '@angular/core';
import { takeUntilDestroyed, toObservable } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { ButtonModule } from 'primeng/button';
import { InputTextModule } from 'primeng/inputtext';
import { MessageModule } from 'primeng/message';
import { SelectModule } from 'primeng/select';
import { SkeletonModule } from 'primeng/skeleton';
import { catchError, map, of, startWith, Subject, switchMap, tap } from 'rxjs';
import { LoadErrorComponent } from '../../../components/load-error/load-error.component';
import { ALLERGENS } from '../../../lib/allergens';
import { apiErrorMessage } from '../../../lib/api-error';
import { BffService, Change, ChangeKind } from '../../../lib/api-client';
import { STAY } from '../../../lib/page-position.service';

const PAGE_SIZE = 25;

const KINDS: { value: ChangeKind; label: string }[] = [
  { value: 'ingredient', label: 'Ingredient' },
  { value: 'unit', label: 'Unit' },
  { value: 'tag', label: 'Tag' },
  { value: 'category', label: 'Category' },
  { value: 'cuisine', label: 'Cuisine' },
];

/** The same words as in the forms. */
const FIELDS: Record<string, string> = {
  name: 'Name',
  density_g_per_ml: 'Density (g/ml)',
  grams_per_piece: 'Weight per piece (g)',
  short_name: 'Abbreviation',
  dimension: 'Measures',
  to_base: 'Equals',
  merged_into: 'Merged into',
  ...Object.fromEntries(ALLERGENS.map(({ id, label }) => [`allergen_${id}`, label])),
};
const DIMENSIONS: Record<string, string> = { mass: 'Weight', volume: 'Volume', count: 'Count' };
const ALLERGEN_STATES: Record<string, string> = { contains: 'contains', free: 'free from' };

const NO_NAME = 'Name unavailable';
const SYSTEM = { id: 'system', name: 'System' };
const DAY = /^\d{4}-\d{2}-\d{2}$/;

const day = (value: string | undefined): string => (value && DAY.test(value) && !Number.isNaN(Date.parse(value)) ? value : '');

/** Who changed shared data. The filters live in the URL, so other screens can link to the history of one entry. */
@Component({
  selector: 'app-changes',
  templateUrl: './changes.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  imports: [ButtonModule, DatePipe, FormsModule, InputTextModule, LoadErrorComponent, MessageModule, RouterLink, SelectModule, SkeletonModule],
})
export class ChangesComponent {
  private readonly bff = inject(BffService);
  private readonly router = inject(Router);

  // Query parameters. The days are in the user's own time zone, and until includes the whole day.
  readonly kind = input(undefined, { transform: (value: string | undefined) => KINDS.find(kind => kind.value === value)?.value });
  readonly user = input<string>();
  readonly from = input('', { transform: day });
  readonly until = input('', { transform: day });
  /** The ID of the only entry to show. */
  readonly subject = input<string>();

  protected readonly kinds = KINDS;
  protected readonly users = signal([SYSTEM]);
  protected readonly changes = signal<Change[] | undefined>(undefined);
  protected readonly next = signal<string | undefined>(undefined);
  protected readonly loading = signal(false);
  protected readonly loadError = signal('');
  protected readonly warnings = signal<string[]>([]);
  protected readonly subjectName = computed(() => (this.subject() && this.changes()?.[0]?.subject_name) || '');
  protected readonly filtered = computed(() => !!(this.kind() || this.user() || this.from() || this.until()));

  private readonly filter = computed(() => ({ kind: this.kind(), subject: this.subject(), user: this.user(), from: startOf(this.from()), until: startOf(this.until(), 1) }));
  /** Asks for the changes before the given one, or for the first ones. */
  private readonly pages = new Subject<string | undefined>();

  constructor() {
    toObservable(this.filter)
      .pipe(
        tap(() => this.changes.set(undefined)),
        switchMap(filter =>
          this.pages.pipe(
            startWith(undefined),
            tap(() => {
              this.loading.set(true);
              this.loadError.set('');
            }),
            switchMap(before =>
              this.bff.getAdminChanges(filter.kind, filter.subject, filter.user, filter.from, filter.until, before, PAGE_SIZE).pipe(
                map(page => ({ page, error: '' })),
                catchError(error => of({ page: null, error: apiErrorMessage(error, 'The changes could not be loaded.') })),
              ),
            ),
          ),
        ),
        takeUntilDestroyed(),
      )
      .subscribe(({ page, error }) => {
        this.loading.set(false);
        this.loadError.set(error);
        this.changes.update((changes = []) => [...changes, ...(page?.data ?? [])]);
        if (page) {
          this.next.set(page.next);
          this.warnings.set(page.warnings.map(({ message }) => message));
        }
      });

    this.bff
      .getAdminChangeUsers()
      .pipe(
        catchError(() => of([])), // the filter then only offers System
        takeUntilDestroyed(),
      )
      .subscribe(users => this.users.set([SYSTEM, ...users.map(({ id, name }) => ({ id, name: name || NO_NAME }))]));
  }

  protected load(): void {
    // After a failure, this continues where it stopped.
    this.pages.next(this.changes()?.at(-1)?.id);
  }

  protected apply(filter: { kind?: string | null; user?: string | null; from?: string; until?: string }): void {
    const queryParams = Object.fromEntries(Object.entries(filter).map(([name, value]) => [name, value || null]));
    void this.router.navigate(['/app/admin/changes'], { queryParams, queryParamsHandling: 'merge', replaceUrl: true, state: STAY });
  }

  protected kindLabel(kind: ChangeKind): string {
    return KINDS.find(({ value }) => value === kind)?.label ?? kind;
  }

  protected author({ user_name }: Change): string {
    return user_name || NO_NAME;
  }

  /** For example "Density (g/ml): 0.5 → 0.53", or without the arrow when there is only one side. */
  protected values({ action, changes }: Change): string[] {
    return changes
      // The name of the entry is shown already.
      .filter(({ field }) => field !== 'name' || action === 'renamed')
      .map(({ field, old, new: current }) => {
        const label = FIELDS[field] ?? field;
        const text = (value: string | undefined) => valueText(field, value);
        return action === 'changed' || action === 'renamed' ? `${label}: ${text(old)} → ${text(current)}` : `${label}: ${text(current ?? old)}`;
      });
  }
}

function valueText(field: string, value = ''): string {
  if (field.startsWith('allergen_')) {
    return ALLERGEN_STATES[value] ?? 'unknown';
  }
  return (field === 'dimension' && DIMENSIONS[value]) || value || 'none';
}

/** The moment a day starts for the user, some days later. */
function startOf(value: string, daysLater = 0): string | undefined {
  if (!value) {
    return undefined;
  }
  const [year, month, date] = value.split('-').map(Number);
  return new Date(year, month - 1, date + daysLater).toISOString();
}
