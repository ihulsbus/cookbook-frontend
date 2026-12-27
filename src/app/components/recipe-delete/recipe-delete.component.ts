import { Component, computed, inject, input, output, signal } from '@angular/core';
import { Router } from '@angular/router';
import { ConfirmationService, MessageService } from 'primeng/api';
import { ButtonModule } from 'primeng/button';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { apiErrorMessage } from '../../lib/api-error';
import { FullRecipe, RecipeService } from '../../lib/api-client';
import { AuthService } from '../../lib/auth/auth.service';

/** Deletes a recipe after a confirmation and returns to the list. Shows nothing to people who do not own the recipe. */
@Component({
  selector: 'app-recipe-delete',
  templateUrl: './recipe-delete.component.html',
  imports: [ButtonModule, ConfirmDialogModule],
  providers: [ConfirmationService],
})
export class RecipeDeleteComponent {
  private readonly recipes = inject(RecipeService);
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
      message: 'You and everyone you shared it with will no longer be able to open it.',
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
        this.messages.add({ severity: 'success', summary: 'Recipe deleted', detail: name });
        this.deleted.emit();
        this.router.navigate(['/app/recipes']);
      },
      error: error => {
        this.deleting.set(false);
        this.messages.add({ severity: 'error', summary: 'Not deleted', detail: apiErrorMessage(error, 'The recipe could not be deleted.'), life: 8000 });
      },
    });
  }
}
