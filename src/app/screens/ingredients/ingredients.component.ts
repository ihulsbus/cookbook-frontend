import { Component, inject, signal } from '@angular/core';
import { MessageService } from 'primeng/api';
import { ButtonModule } from 'primeng/button';
import { DialogModule } from 'primeng/dialog';
import { IconFieldModule } from 'primeng/iconfield';
import { InputIconModule } from 'primeng/inputicon';
import { InputTextModule } from 'primeng/inputtext';
import { SkeletonModule } from 'primeng/skeleton';
import { TableModule } from 'primeng/table';
import { catchError, forkJoin, map, of } from 'rxjs';
import { CreateIngredientComponent } from '../../components/create-ingredient/create-ingredient.component';
import { apiErrorMessage } from '../../lib/api-error';
import { Ingredient, IngredientService } from '../../lib/api-client';
import { fetchAllPages } from '../../lib/pagination';
import { sortByName } from '../../lib/sort-by-name';

@Component({
  selector: 'app-ingredients',
  templateUrl: './ingredients.component.html',
  imports: [ButtonModule, CreateIngredientComponent, DialogModule, IconFieldModule, InputIconModule, InputTextModule, SkeletonModule, TableModule],
})
export class IngredientsComponent {
  private readonly ingredientService = inject(IngredientService);
  private readonly messages = inject(MessageService);

  protected readonly ingredients = signal<Ingredient[] | undefined>(undefined);
  protected readonly loading = signal(true);
  protected readonly loadFailed = signal(false);

  protected selected: Ingredient[] = [];
  /** Ingredients waiting for the user to confirm their deletion. */
  protected deleting: Ingredient[] = [];

  constructor() {
    this.load();
  }

  protected load(): void {
    this.loading.set(true);
    this.loadFailed.set(false);
    fetchAllPages<Ingredient>((page, limit) => this.ingredientService.getAllIngredient(page, limit)).subscribe({
      next: ingredients => {
        this.ingredients.set(sortByName(ingredients));
        this.loading.set(false);
      },
      error: error => {
        this.loading.set(false);
        this.loadFailed.set(true);
        this.messages.add({ severity: 'error', summary: 'Error', detail: apiErrorMessage(error, 'The ingredients could not be loaded') });
      },
    });
  }

  protected delete(): void {
    const deletions = this.deleting.map(ingredient =>
      this.ingredientService.deleteIngredient(ingredient.id).pipe(
        map(() => null),
        catchError(error => of(`${ingredient.name}: ${apiErrorMessage(error, 'could not be deleted')}`)),
      ),
    );
    this.deleting = [];
    this.selected = [];

    // Reload only once every deletion is done.
    forkJoin(deletions).subscribe(results => {
      const failures = results.filter(failure => failure !== null);
      if (failures.length < results.length) {
        this.messages.add({ severity: 'success', summary: 'Deleted', detail: `${results.length - failures.length} ingredient(s)` });
      }
      for (const detail of failures) {
        this.messages.add({ severity: 'error', summary: 'Not deleted', detail, life: 8000 });
      }
      this.load();
    });
  }
}
