import { Component, inject, signal, ChangeDetectionStrategy } from '@angular/core';
import { Router } from '@angular/router';
import { MessageService } from 'primeng/api';
import { ButtonModule } from 'primeng/button';
import { SkeletonModule } from 'primeng/skeleton';
import { LoadErrorComponent } from '../../components/load-error/load-error.component';
import { apiErrorMessage } from '../../lib/api-error';
import { Recipe, RecipeService } from '../../lib/api-client';
import { fetchAllPages } from '../../lib/pagination';
import { RecipeRestoreService } from '../../lib/recipe-restore.service';
import { ToastAction } from '../../lib/toast-action';

const DAY = 24 * 60 * 60 * 1000;

/** The user's deleted recipes that can still be restored. */
@Component({
  selector: 'app-trash',
  templateUrl: './trash.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  imports: [ButtonModule, LoadErrorComponent, SkeletonModule],
})
export class TrashComponent {
  private readonly recipeService = inject(RecipeService);
  private readonly trash = inject(RecipeRestoreService);
  private readonly messages = inject(MessageService);
  private readonly router = inject(Router);

  /** Most recently deleted first. */
  protected readonly recipes = signal<Recipe[] | undefined>(undefined);
  protected readonly loadError = signal('');
  /** The recipe being restored. */
  protected readonly restoring = signal<string | null>(null);

  constructor() {
    this.load();
  }

  protected load(): void {
    this.loadError.set('');
    fetchAllPages<Recipe>((page, limit) => this.recipeService.getAllRecipes(page, limit, 'trash')).subscribe({
      next: recipes => this.recipes.set(recipes),
      error: error => this.loadError.set(apiErrorMessage(error, 'The trash could not be loaded.')),
    });
  }

  protected timeLeft({ purge_at }: Recipe): string {
    const days = Math.ceil((Date.parse(purge_at ?? '') - Date.now()) / DAY);
    return days > 1 ? `${days} days left` : 'Less than a day left';
  }

  protected restore({ id, name }: Recipe): void {
    this.restoring.set(id);
    this.messages.clear();
    this.trash.restore(id).subscribe({
      next: () => {
        this.restoring.set(null);
        this.recipes.update(recipes => recipes?.filter(recipe => recipe.id !== id));
        const open: ToastAction = { label: 'Open', run: () => void this.router.navigate(['/app/recipes', id]) };
        this.messages.add({ severity: 'success', summary: 'Recipe restored', detail: name, data: open, life: 8000 });
      },
      error: error => {
        this.restoring.set(null);
        this.messages.add({ severity: 'error', summary: 'Not restored', detail: apiErrorMessage(error, 'The recipe could not be restored.') });
      },
    });
  }
}
