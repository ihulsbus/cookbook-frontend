import { inject } from '@angular/core';
import { CanActivateFn, NavigationEnd, Router } from '@angular/router';
import { MessageService } from 'primeng/api';
import { catchError, delay, filter, map, of, take } from 'rxjs';
import { RecipeService } from '../api-client';

/** Sends people who may not change the recipe in the route to its page. */
export const canEditGuard: CanActivateFn = ({ paramMap }) => {
  const messages = inject(MessageService);
  const router = inject(Router);
  const id = paramMap.get('id') ?? '';

  return inject(RecipeService).getRecipe(id).pipe(
    map(({ permissions }) => {
      if (permissions?.canEdit !== false) {
        return true;
      }
      // Waits for the page: when the app starts here, nothing can show a toast yet.
      router.events
        .pipe(filter(event => event instanceof NavigationEnd), take(1), delay(0))
        .subscribe(() => messages.add({ severity: 'warn', summary: 'You can only view this recipe', detail: 'Ask its owner for permission to edit it.', life: 8000 }));
      return router.createUrlTree(['/app/recipes', id]);
    }),
    catchError(() => of(true)), // the edit screen tells what is wrong
  );
};
