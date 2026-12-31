import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { Params, RouterLink } from '@angular/router';
import { SkeletonModule } from 'primeng/skeleton';
import { LoadErrorComponent } from '../../../components/load-error/load-error.component';
import { apiErrorMessage } from '../../../lib/api-error';
import { AdminProblem, BffService } from '../../../lib/api-client';
import { AdminMenuComponent } from '../admin-menu.component';

/** How to describe a kind of problem, and where to fix it. */
interface Tile {
  title: string;
  one: string;
  many: string;
  path: string;
  queryParams: Params;
}

const TILES: Record<AdminProblem.KindEnum, Tile> = {
  missing_values: {
    title: 'Density or weight',
    one: 'ingredient cannot be converted in recipes',
    many: 'ingredients cannot be converted in recipes',
    path: '/app/admin/ingredients',
    queryParams: { missing: true },
  },
  unknown_allergens: {
    title: 'Allergens',
    one: 'ingredient has unknown allergens',
    many: 'ingredients have unknown allergens',
    path: '/app/admin/ingredients',
    queryParams: { missing: 'allergens' },
  },
};

/** The start page of the admin area: which data is incomplete. */
@Component({
  selector: 'app-problems',
  templateUrl: './problems.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  imports: [AdminMenuComponent, LoadErrorComponent, RouterLink, SkeletonModule],
})
export class ProblemsComponent {
  private readonly bff = inject(BffService);

  protected readonly problems = signal<(AdminProblem & { tile: Tile })[] | undefined>(undefined);
  protected readonly loadError = signal('');

  constructor() {
    this.load();
  }

  protected load(): void {
    this.loadError.set('');
    this.bff.getAdminProblems().subscribe({
      // A newer backend may report problems that this version cannot show.
      next: ({ problems }) => this.problems.set(problems.filter(({ kind }) => kind in TILES).map(problem => ({ ...problem, tile: TILES[problem.kind] }))),
      error: error => {
        this.problems.set([]);
        this.loadError.set(apiErrorMessage(error, 'The data to fix could not be loaded.'));
      },
    });
  }
}
