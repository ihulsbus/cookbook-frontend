import { Component, computed, inject, signal } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { MessageModule } from 'primeng/message';
import { catchError, EMPTY, map, switchMap } from 'rxjs';
import { RecipesGridComponent } from '../../components/recipe-grid/recipe-grid.component';
import { RecipePhotoComponent } from '../../components/recipe-photo/recipe-photo.component';
import { apiErrorMessage } from '../../lib/api-error';
import { BffService } from '../../lib/api-client';
import { AuthService } from '../../lib/auth/auth.service';

const LATEST_COUNT = 6;

@Component({
  selector: 'app-home',
  templateUrl: './home.component.html',
  imports: [MessageModule, RecipePhotoComponent, RecipesGridComponent, RouterLink],
})
export class HomeComponent {
  private readonly auth = inject(AuthService);
  private readonly bff = inject(BffService);

  protected readonly greeting = computed(() => {
    const hour = new Date().getHours();
    const text = hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening';
    return [text, this.auth.user()?.given_name].filter(Boolean).join(' ');
  });

  protected readonly latestCount = LATEST_COUNT;
  protected readonly error = signal('');
  /** Newest first; undefined while loading. */
  protected readonly recipes = toSignal(
    toObservable(this.auth.memberships).pipe(
      switchMap(() =>
        this.bff.browseRecipeCards(1, LATEST_COUNT).pipe(
          map(page => page.data),
          catchError(error => {
            this.error.set(apiErrorMessage(error, 'The latest recipes could not be loaded.'));
            return EMPTY;
          }),
        ),
      ),
    ),
  );

  /** The newest recipe with a photo, to show at the top. */
  protected readonly featured = computed(() => this.recipes()?.find(recipe => recipe.cover_image_url));
}
