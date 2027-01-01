import { Component, computed, inject, ChangeDetectionStrategy } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { MenuItem } from 'primeng/api';
import { AvatarModule } from 'primeng/avatar';
import { MenuModule } from 'primeng/menu';
import { environment } from 'src/environments/environment';
import { AuthService } from '../../lib/auth/auth.service';
import { pagesFor } from '../../lib/pages';
import { NotificationsComponent } from '../notifications/notifications.component';

@Component({
  selector: 'app-header',
  templateUrl: './header.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  imports: [AvatarModule, MenuModule, NotificationsComponent, RouterLink, RouterLinkActive],
})
export class HeaderComponent {
  private readonly auth = inject(AuthService);

  protected readonly logo = `${environment.cdn}/logo/logo_blk.svg`;
  protected readonly pages = computed(() => pagesFor(this.auth.isAdmin()));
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
}
