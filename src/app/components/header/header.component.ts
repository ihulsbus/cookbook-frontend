import { Component, computed, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterLink } from '@angular/router';
import { MenuItem } from 'primeng/api';
import { AvatarModule } from 'primeng/avatar';
import { ButtonModule } from 'primeng/button';
import { MenuModule } from 'primeng/menu';
import { TabsModule } from 'primeng/tabs';
import { filter, map } from 'rxjs';
import { environment } from 'src/environments/environment';
import { AuthService } from '../../lib/auth/auth.service';

const PAGES = [
  { label: 'Home', path: '/app/home' },
  { label: 'Recipes', path: '/app/recipes' },
  { label: 'Ingredients', path: '/app/ingredients' },
  { label: 'Shopping Lists', path: '/app/shopping' },
  { label: 'Mealplanner', path: '/app/planner' },
];

@Component({
  selector: 'app-header',
  templateUrl: './header.component.html',
  imports: [AvatarModule, ButtonModule, MenuModule, RouterLink, TabsModule],
})
export class HeaderComponent {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  protected readonly logo = `${environment.cdn}/logo/logo_blk.svg`;
  protected readonly pages = PAGES;
  protected readonly user = this.auth.user;
  protected readonly initials = computed(() => {
    const user = this.user();
    return [user?.given_name, user?.family_name].map(name => name?.charAt(0).toUpperCase() ?? '').join('');
  });

  protected readonly userMenu: MenuItem[] = [
    { label: 'Profile', routerLink: '/app/profile' },
    { separator: true },
    { label: 'Logout', command: () => this.auth.logout() },
  ];
  protected readonly mobileMenu: MenuItem[] = [
    ...PAGES.map(({ label, path }) => ({ label, routerLink: path })),
    { separator: true },
    ...this.userMenu,
  ];

  private readonly url = toSignal(
    this.router.events.pipe(
      filter(event => event instanceof NavigationEnd),
      map(event => event.urlAfterRedirects),
    ),
    { initialValue: this.router.url },
  );
  /** Empty on pages without a tab, such as the profile. */
  protected readonly activePage = computed(() => PAGES.find(({ path }) => this.url().startsWith(path))?.path ?? '');
}
