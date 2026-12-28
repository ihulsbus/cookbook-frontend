import { computed, inject, Injectable } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { OidcSecurityService } from 'angular-auth-oidc-client';
import { map } from 'rxjs';
import { User } from '../../models/user';

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly oidc = inject(OidcSecurityService);

  /** The logged-in user's claims, or null. */
  readonly user = toSignal(
    this.oidc.userData$.pipe(map(({ userData }) => (userData ?? null) as User | null)),
    { initialValue: null },
  );

  /** Whether the user may manage the shared catalog. The backend checks this too. */
  readonly isAdmin = computed(() => this.hasGroup('cookbook-admin'));

  /** Whether the user is in an Authentik group, such as "cookbook-admin". */
  hasGroup(group: string): boolean {
    return this.user()?.groups?.includes(group) ?? false;
  }

  login(): void {
    this.oidc.authorize();
  }

  logout(): void {
    this.oidc.logoff().subscribe();
  }
}
