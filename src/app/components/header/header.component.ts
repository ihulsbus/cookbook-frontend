import { Component, computed, inject, ChangeDetectionStrategy } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { MenuItem } from 'primeng/api';
import { AvatarModule } from 'primeng/avatar';
import { MenuModule } from 'primeng/menu';
import { environment } from 'src/environments/environment';
import { AuthService } from '../../lib/auth/auth.service';
import { PAGES } from '../../lib/pages';

@Component({
  selector: 'app-header',
  templateUrl: './header.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  imports: [AvatarModule, MenuModule, RouterLink, RouterLinkActive],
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

  protected readonly userMenu = computed<MenuItem[]>(() => [
    { label: 'Profile', routerLink: '/app/profile' },
    { label: 'Trash', routerLink: '/app/trash' },
    ...(this.auth.isAdmin() ? [{ label: 'Admin', routerLink: '/app/admin' }] : []),
    { separator: true },
    { label: 'Logout', command: () => this.auth.logout() },
  ]);
}
