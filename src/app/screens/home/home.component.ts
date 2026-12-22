import { Component, computed, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { MessageModule } from 'primeng/message';
import { catchError, EMPTY, map } from 'rxjs';
import { LatestRecipesComponent } from '../../components/latest-recipes/latest-recipes.component';
import { apiErrorMessage } from '../../lib/api-error';
import { BffService } from '../../lib/api-client';
import { AuthService } from '../../lib/auth/auth.service';

const LATEST_COUNT = 6;

@Component({
  selector: 'app-home',
  templateUrl: './home.component.html',
  imports: [LatestRecipesComponent, MessageModule],
})
export class HomeComponent {
  private readonly user = inject(AuthService).user;

  protected readonly greeting = computed(() => {
    const hour = new Date().getHours();
    const text = hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening';
    return [text, this.user()?.given_name].filter(Boolean).join(' ');
  });

  protected readonly error = signal('');
  /** Newest first; undefined while loading. */
  protected readonly recipes = toSignal(
    inject(BffService).browseRecipeCards(1, LATEST_COUNT).pipe(
      map(page => page.data),
      catchError(error => {
        this.error.set(apiErrorMessage(error, 'The latest recipes could not be loaded.'));
        return EMPTY;
      }),
    ),
  );
}
