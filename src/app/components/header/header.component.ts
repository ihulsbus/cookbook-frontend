import { Component, computed, inject } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { MenuItem } from 'primeng/api';
import { AvatarModule } from 'primeng/avatar';
import { ButtonModule } from 'primeng/button';
import { MenuModule } from 'primeng/menu';
import { environment } from 'src/environments/environment';
import { AuthService } from '../../lib/auth/auth.service';

/** The shopping list and meal planner have a component, but no route until they work. */
const PAGES = [
  { label: 'Home', path: '/app/home' },
  { label: 'Recipes', path: '/app/recipes' },
  { label: 'Ingredients', path: '/app/ingredients' },
];

@Component({
  selector: 'app-header',
  templateUrl: './header.component.html',
  imports: [AvatarModule, ButtonModule, MenuModule, RouterLink, RouterLinkActive],
})
export class HeaderComponent {
  private readonly auth = inject(AuthService);

  protected readonly logo = `${environment.cdn}/logo/logo_blk.svg`;
  protected readonly pages = PAGES;
  protected readonly user = this.auth.user;
  protected readonly initials = computed(() => {
    const user = this.user();
    return [user?.given_name, user?.family_name].map(name => name?.charAt(0).toUpperCase() ?? '').join('');
  });

  protected readonly userMenu: MenuItem[] = [
    { label: 'Profile', routerLink: '/app/profile' },
    { label: 'Trash', routerLink: '/app/trash' },
    { separator: true },
    { label: 'Logout', command: () => this.auth.logout() },
  ];
  protected readonly mobileMenu: MenuItem[] = [
    ...PAGES.map(({ label, path }) => ({ label, routerLink: path })),
    { separator: true },
    ...this.userMenu,
  ];
}
