import { booleanAttribute, ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { IsActiveMatchOptions, RouterLink, RouterLinkActive } from '@angular/router';
import { environment } from '../../../environments/environment';

const START = { label: 'Data to fix', path: '/app/admin' };
const SECTIONS = [
  { label: 'Ingredients', path: '/app/admin/ingredients' },
  { label: 'Units', path: '/app/admin/units' },
  { label: 'Tags', path: '/app/admin/tags' },
  { label: 'Categories', path: '/app/admin/categories' },
  { label: 'Cuisines', path: '/app/admin/cuisines' },
  { label: 'Change log', path: '/app/admin/changes' },
];

/** Links to the sections of the admin area, and to what is managed elsewhere. */
@Component({
  selector: 'app-admin-menu',
  template: `
    <nav aria-label="Admin">
      <ul>
        @for (section of sections(); track section.path) {
          <li>
            <a [routerLink]="section.path" routerLinkActive="bg-emphasis font-semibold" [routerLinkActiveOptions]="samePage" ariaCurrentWhenActive="page" class="flex min-h-11 items-center rounded-md px-3 hover:bg-emphasis active:opacity-70">{{ section.label }}</a>
          </li>
        }
        @for (link of external; track link.label) {
          <li>
            <a [href]="link.address" target="_blank" rel="noopener" class="flex min-h-11 items-center justify-between gap-2 rounded-md px-3 hover:bg-emphasis active:opacity-70">
              <span>{{ link.label }} <span class="sr-only">(opens in a new tab)</span></span>
              <i class="pi pi-external-link text-xs" aria-hidden="true"></i>
            </a>
          </li>
        }
      </ul>
    </nav>
  `,
  changeDetection: ChangeDetectionStrategy.Eager,
  imports: [RouterLink, RouterLinkActive],
})
export class AdminMenuComponent {
  /** Whether to link to the start page too. */
  readonly withStart = input(false, { transform: booleanAttribute });

  /** A filter in the address does not make it another section. */
  protected readonly samePage: IsActiveMatchOptions = { paths: 'exact', queryParams: 'ignored', matrixParams: 'ignored', fragment: 'ignored' };
  protected readonly sections = computed(() => (this.withStart() ? [START, ...SECTIONS] : SECTIONS));
  protected readonly external = externalLinks(environment.admin);
}

/** Leaves out what has no address. */
export function externalLinks({ users, monitoring }: { users: string; monitoring: string }) {
  return [
    { label: 'Users and groups', address: users },
    { label: 'Monitoring', address: monitoring },
  ].filter(({ address }) => address);
}
