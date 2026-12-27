import { Component, computed, inject, input, output, signal } from '@angular/core';
import { Router } from '@angular/router';
import { ConfirmationService, MessageService } from 'primeng/api';
import { ButtonModule } from 'primeng/button';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { apiErrorMessage } from '../../lib/api-error';
import { FullRecipe, RecipeService } from '../../lib/api-client';
import { RecipeRestoreService } from '../../lib/recipe-restore.service';
import { ToastAction } from '../../lib/toast-action';
import { AuthService } from '../../lib/auth/auth.service';

/** Moves a recipe to the trash after a confirmation and returns to the list. Shows nothing to people who do not own the recipe. */
@Component({
  selector: 'app-recipe-delete',
  templateUrl: './recipe-delete.component.html',
  imports: [ButtonModule, ConfirmDialogModule],
  providers: [ConfirmationService],
})
export class RecipeDeleteComponent {
  private readonly recipes = inject(RecipeService);
  private readonly trash = inject(RecipeRestoreService);
  private readonly confirmation = inject(ConfirmationService);
  private readonly messages = inject(MessageService);
  private readonly router = inject(Router);
  private readonly user = inject(AuthService).user;

  readonly recipe = input.required<Pick<FullRecipe, 'id' | 'name' | 'owner_id'>>();
  /** Emits before leaving the page. */
  readonly deleted = output<void>();

  protected readonly isOwner = computed(() => this.user()?.sub === this.recipe().owner_id);
  protected readonly deleting = signal(false);

  protected confirm(): void {
    this.confirmation.confirm({
      header: `Delete ${this.recipe().name}?`,
      message: 'It moves to the trash, where you can restore it for 30 days. While it is there, nobody can open it.',
      defaultFocus: 'reject',
      rejectButtonProps: { label: 'Cancel', severity: 'secondary', rounded: true, outlined: true },
      acceptButtonProps: { label: 'Delete', severity: 'danger', rounded: true, outlined: true },
      accept: () => this.delete(),
    });
  }

  private delete(): void {
    const { id, name } = this.recipe();
    this.deleting.set(true);
    this.recipes.deleteRecipe(id).subscribe({
      next: () => {
        const undo: ToastAction = { label: 'Undo', run: () => this.restore(id, name) };
        this.messages.add({ severity: 'success', summary: 'Moved to trash', detail: name, data: undo, life: 10_000 });
        this.deleted.emit();
        this.router.navigate(['/app/recipes']);
      },
      error: error => {
        this.deleting.set(false);
        this.messages.add({ severity: 'error', summary: 'Not deleted', detail: apiErrorMessage(error, 'The recipe could not be deleted.'), life: 8000 });
      },
    });
  }

  /** Runs after this component is gone: the button is in a toast. */
  private restore(id: string, name: string): void {
    this.messages.add({ severity: 'info', summary: 'Restoring', detail: name });
    this.trash.restore(id).subscribe({
      next: () => {
        this.messages.clear();
        this.messages.add({ severity: 'success', summary: 'Recipe restored', detail: name });
        this.router.navigate(['/app/recipes', id]);
      },
      error: error => {
        this.messages.clear();
        this.messages.add({ severity: 'error', summary: 'Not restored', detail: apiErrorMessage(error, 'The recipe could not be restored. Try again from the trash.'), life: 8000 });
      },
    });
  }
}
