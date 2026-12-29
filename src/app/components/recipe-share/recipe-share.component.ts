import { Component, inject, input, linkedSignal, signal, ChangeDetectionStrategy } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MessageService } from 'primeng/api';
import { ButtonModule } from 'primeng/button';
import { DialogModule } from 'primeng/dialog';
import { InputTextModule } from 'primeng/inputtext';
import { SelectModule } from 'primeng/select';
import { SelectButtonModule } from 'primeng/selectbutton';
import { SkeletonModule } from 'primeng/skeleton';
import { ToggleSwitchModule } from 'primeng/toggleswitch';
import { Observable } from 'rxjs';
import { LoadErrorComponent } from '../load-error/load-error.component';
import { apiErrorMessage, isNotFound } from '../../lib/api-error';
import { FullRecipe, Household, RecipeService, RecipeShare, UserService } from '../../lib/api-client';
import { AuthService } from '../../lib/auth/auth.service';
import { ReturnFocusDirective } from '../../lib/return-focus.directive';

/** Lets the owner decide who can see and change a recipe. Changes show at once, and are taken back when saving them fails. */
@Component({
  selector: 'app-recipe-share',
  templateUrl: './recipe-share.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  imports: [ButtonModule, DialogModule, FormsModule, InputTextModule, LoadErrorComponent, ReturnFocusDirective, SelectButtonModule, SelectModule, SkeletonModule, ToggleSwitchModule],
})
export class RecipeShareComponent {
  private readonly messages = inject(MessageService);
  private readonly recipeService = inject(RecipeService);
  private readonly user = inject(AuthService).user;
  private readonly userService = inject(UserService);

  readonly recipe = input.required<Pick<FullRecipe, 'id' | 'name' | 'visibility'>>();

  protected readonly permissions = [
    { value: 'read', label: 'Can view' },
    { value: 'write', label: 'Can edit' },
  ];
  protected readonly targetTypes = [
    { value: 'user', label: 'Person' },
    { value: 'group', label: 'Household' },
  ];

  protected visible = false;
  protected readonly isPublic = linkedSignal(() => this.recipe().visibility === 'public');
  protected readonly savingVisibility = signal(false);

  /** Undefined while loading. */
  protected readonly shares = signal<RecipeShare[] | undefined>(undefined);
  protected readonly loadError = signal('');
  /** The households of the user, or null when they could not be loaded. */
  protected readonly households = signal<Household[] | null>([]);
  /** Display names by user ID. */
  private readonly names = signal<Record<string, string>>({});
  /** Targets with a change that is still being saved. */
  protected readonly saving = signal<string[]>([]);

  // What to add
  protected targetType: RecipeShare.TargetTypeEnum = 'user';
  protected query = '';
  protected householdId: string | null = null;
  protected permission: RecipeShare.PermissionEnum = 'read';
  protected readonly finding = signal(false);
  protected readonly addError = signal('');

  protected open(): void {
    this.visible = true;
    this.targetType = 'user';
    this.permission = 'read';
    this.clearTarget();
    this.load();
    this.loadHouseholds();
  }

  protected load(): void {
    this.shares.set(undefined);
    this.loadError.set('');
    this.recipeService.getRecipeShares(this.recipe().id).subscribe({
      next: shares => {
        this.shares.set(shares);
        shares.filter(({ target_type }) => target_type === 'user').forEach(({ target_id }) => this.loadName(target_id));
      },
      error: error => this.loadError.set(apiErrorMessage(error, 'The people this recipe is shared with could not be loaded.')),
    });
  }

  protected loadHouseholds(): void {
    this.households.set([]);
    this.userService.getMyHouseholds().subscribe({
      next: households => this.households.set(households),
      error: () => this.households.set(null),
    });
  }

  private loadName(userId: string): void {
    this.userService.getUser(userId).subscribe({
      next: ({ display_name }) => this.setName(userId, display_name),
      error: () => this.setName(userId, 'Unknown person'),
    });
  }

  private setName(userId: string, name: string): void {
    this.names.update(names => ({ ...names, [userId]: name }));
  }

  protected nameOf({ target_type, target_id }: RecipeShare): string {
    return target_type === 'user'
      ? (this.names()[target_id] ?? '…')
      : (this.households()?.find(({ id }) => id === target_id)?.name ?? 'Another household');
  }

  protected clearTarget(): void {
    this.query = '';
    this.householdId = null;
    this.addError.set('');
  }

  protected add(): void {
    this.addError.set('');
    if (this.targetType === 'group') {
      if (this.householdId) {
        this.save({ target_type: 'group', target_id: this.householdId, permission: this.permission });
        this.clearTarget();
      } else {
        this.addError.set('Choose a household.');
      }
      return;
    }
    const query = this.query.trim();
    if (!query) {
      this.addError.set('Enter a username or email address.');
      return;
    }
    const permission = this.permission;
    this.finding.set(true);
    this.userService.findUser(query).subscribe({
      next: ({ id, display_name }) => {
        this.finding.set(false);
        if (id === this.user()?.sub) {
          this.addError.set('This recipe is already yours.');
          return;
        }
        this.setName(id, display_name);
        this.save({ target_type: 'user', target_id: id, permission });
        this.clearTarget();
      },
      error: error => {
        this.finding.set(false);
        this.addError.set(isNotFound(error) ? 'Nobody has exactly this username or email address.' : apiErrorMessage(error, 'The search failed. Try again.'));
      },
    });
  }

  /** Adds a share, or changes the permission of an existing one. */
  protected save(share: RecipeShare): void {
    const previous = this.shares()?.find(other => key(other) === key(share));
    this.show(share);
    this.send(share, previous, this.recipeService.upsertRecipeShare(this.recipe().id, share));
  }

  protected remove(share: RecipeShare): void {
    this.hide(share);
    this.send(share, share, this.recipeService.deleteRecipeShare(this.recipe().id, share.target_type, share.target_id));
  }

  /** Goes back to the previous share, if any, when the request fails. */
  private send(share: RecipeShare, previous: RecipeShare | undefined, request: Observable<unknown>): void {
    const done = () => this.saving.update(keys => keys.filter(other => other !== key(share)));
    this.saving.update(keys => [...keys, key(share)]);
    this.messages.clear();
    request.subscribe({
      next: done,
      error: error => {
        done();
        if (previous) {
          this.show(previous);
        } else {
          this.hide(share);
        }
        this.failed(error);
      },
    });
  }

  private show(share: RecipeShare): void {
    this.shares.update((shares = []) =>
      shares.some(other => key(other) === key(share)) ? shares.map(other => (key(other) === key(share) ? share : other)) : [...shares, share],
    );
  }

  private hide(share: RecipeShare): void {
    this.shares.update(shares => shares?.filter(other => key(other) !== key(share)));
  }

  protected setPublic(isPublic: boolean): void {
    this.isPublic.set(isPublic);
    this.savingVisibility.set(true);
    this.messages.clear();
    this.recipeService.updateRecipeVisibility(this.recipe().id, { visibility: isPublic ? 'public' : 'private' }).subscribe({
      next: () => this.savingVisibility.set(false),
      error: error => {
        this.savingVisibility.set(false);
        this.isPublic.set(!isPublic);
        this.failed(error);
      },
    });
  }

  private failed(error: unknown): void {
    this.messages.add({ severity: 'error', summary: 'Not saved', detail: apiErrorMessage(error, 'Sharing could not be changed. Try again.') });
  }

  protected readonly key = key;
}

function key({ target_type, target_id }: RecipeShare): string {
  return `${target_type}/${target_id}`;
}
