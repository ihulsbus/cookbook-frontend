import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { AdminMenuComponent } from './admin-menu.component';

/** The admin area: a side menu on large screens. On phones, the start page lists the sections. */
@Component({
  selector: 'app-admin',
  template: `
    <div class="flex min-h-full flex-col md:flex-row">
      <app-admin-menu class="hidden w-56 shrink-0 border-r border-surface p-2 md:block" [withStart]="true" />
      <div class="min-w-0 grow">
        <a routerLink="/app/admin" routerLinkActive #start="routerLinkActive" [routerLinkActiveOptions]="{ exact: true }" [class.hidden]="start.isActive" [class.inline-flex]="!start.isActive" class="min-h-11 items-center gap-1 px-4 underline md:hidden">
          <i class="pi pi-chevron-left text-xs" aria-hidden="true"></i>Admin
        </a>
        <router-outlet />
      </div>
    </div>
  `,
  changeDetection: ChangeDetectionStrategy.Eager,
  imports: [AdminMenuComponent, RouterLink, RouterLinkActive, RouterOutlet],
})
export class AdminComponent {}
