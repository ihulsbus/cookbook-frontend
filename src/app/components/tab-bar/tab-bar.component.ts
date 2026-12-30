import { Component, computed, inject, ChangeDetectionStrategy } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { AuthService } from '../../lib/auth/auth.service';
import { pagesFor } from '../../lib/pages';

/**
 * The main navigation on phones. Larger screens have it in the header.
 * Its text does not grow with the browser's text size, so that the labels keep fitting.
 */
@Component({
  selector: 'app-tab-bar',
  template: `
    <nav class="border-t border-surface md:hidden" aria-label="Main">
      <ul class="flex">
        @for (page of pages(); track page.path) {
          <li class="min-w-0 flex-1">
            <a [routerLink]="page.path" routerLinkActive="border-primary! font-semibold text-color!" ariaCurrentWhenActive="page" class="-mt-px flex min-h-[56px] flex-col items-center justify-center gap-[4px] border-t-2 border-transparent text-[12px] text-muted-color active:text-color focus-visible:-outline-offset-2">
              <svg viewBox="0 0 24 24" class="size-[24px] fill-current" fill-rule="evenodd" aria-hidden="true"><path [attr.d]="page.icon" /></svg>
              <span class="max-w-full truncate">{{ page.label }}</span>
            </a>
          </li>
        }
      </ul>
    </nav>
  `,
  changeDetection: ChangeDetectionStrategy.Eager,
  imports: [RouterLink, RouterLinkActive],
})
export class TabBarComponent {
  private readonly auth = inject(AuthService);

  protected readonly pages = computed(() => pagesFor(this.auth.isAdmin()));
}
