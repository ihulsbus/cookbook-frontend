import { Component, inject, input, output, signal, ChangeDetectionStrategy } from '@angular/core';
import { Router } from '@angular/router';
import { ConfirmationService, MessageService } from 'primeng/api';
import { ButtonModule } from 'primeng/button';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { apiErrorMessage } from '../../lib/api-error';
import { FullRecipe, RecipeService } from '../../lib/api-client';
import { RecipeRestoreService } from '../../lib/recipe-restore.service';
import { ReturnFocusDirective } from '../../lib/return-focus.directive';
import { ToastAction } from '../../lib/toast-action';

/** Moves a recipe to the trash, with an offer to undo it, and returns to the list. Shows nothing to people who may not delete it. */
@Component({
  selector: 'app-recipe-delete',
  templateUrl: './recipe-delete.component.html',
  imports: [ButtonModule, ConfirmDialogModule, ReturnFocusDirective],
  changeDetection: ChangeDetectionStrategy.Eager,
  providers: [ConfirmationService],
})
export class RecipeDeleteComponent {
  private readonly recipes = inject(RecipeService);
  private readonly trash = inject(RecipeRestoreService);
  private readonly confirmation = inject(ConfirmationService);
  private readonly messages = inject(MessageService);
  private readonly router = inject(Router);

  readonly recipe = input.required<Pick<FullRecipe, 'id' | 'name' | 'permissions'>>();
  /** Changes that the trash does not keep are the only reason to ask first. */
  readonly hasUnsavedChanges = input<() => boolean>(() => false);
  /** Emits before leaving the page. */
  readonly deleted = output<void>();

  protected readonly deleting = signal(false);

  protected request(): void {
    if (!this.hasUnsavedChanges()()) {
      this.delete();
      return;
    }
    this.confirmation.confirm({
      header: `Delete ${this.recipe().name}?`,
      message: 'Your unsaved changes will be lost. The saved recipe moves to the trash, where you can restore it for 30 days.',
      defaultFocus: 'reject',
      rejectButtonProps: { label: 'Cancel', severity: 'secondary', rounded: true, outlined: true },
      acceptButtonProps: { label: 'Delete', severity: 'danger', rounded: true, outlined: true },
      accept: () => this.delete(),
    });
  }

  private delete(): void {
    const { id, name } = this.recipe();
    this.deleting.set(true);
    this.messages.clear();
    this.recipes.deleteRecipe(id).subscribe({
      next: () => {
        const undo: ToastAction = { label: 'Undo', run: () => this.restore(id, name) };
        this.messages.add({ severity: 'success', summary: 'Moved to trash', detail: name, data: undo, life: 10_000 });
        this.deleted.emit();
        this.router.navigate(['/app/recipes']);
      },
      error: error => {
        this.deleting.set(false);
        this.messages.add({ severity: 'error', summary: 'Not deleted', detail: apiErrorMessage(error, 'The recipe could not be deleted.') });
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
        this.messages.add({ severity: 'error', summary: 'Not restored', detail: apiErrorMessage(error, 'The recipe could not be restored. Try again from the trash.') });
      },
    });
  }
}
