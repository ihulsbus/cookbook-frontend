import { computed, DOCUMENT, inject, Injectable, linkedSignal } from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { OidcSecurityService } from 'angular-auth-oidc-client';
import { catchError, debounceTime, EMPTY, fromEvent, map, Observable, of, switchMap, timeout } from 'rxjs';
import { User } from '../../models/user';

/** Keeps quick switching between apps or tabs from renewing the session every time. */
const MIN_RENEWAL_INTERVAL_MS = 10_000;
const MAX_START_MS = 10_000;
/** Logging in and renewing take several writes; other tabs look once these are done. */
const STORAGE_SETTLED_MS = 500;

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly oidc = inject(OidcSecurityService);
  private readonly document = inject(DOCUMENT);
  private renewedAt = Date.now();

  /** The logged-in user's claims, or null. */
  readonly user = toSignal(
    this.oidc.userData$.pipe(map(({ userData }) => (userData ?? null) as User | null)),
    { initialValue: null },
  );

  /**
   * Changes when the user joins or leaves a household, which changes the recipes they can see.
   * Not when they log out: loading recipes again would then be refused, and log them back in.
   */
  readonly memberships = linkedSignal<User | null, string>({
    source: this.user,
    computation: (user, previous) => (user ? [...new Set(user.groups)].sort().join() : (previous?.value ?? '')),
  }).asReadonly();

  /** Whether the user may manage the shared catalog. The backend checks this too. */
  readonly isAdmin = computed(() => this.hasGroup('cookbook-admin'));

  constructor() {
    fromEvent(this.document, 'visibilitychange')
      .pipe(takeUntilDestroyed())
      .subscribe(() => {
        if (this.document.visibilityState !== 'visible') {
          return;
        }
        // A tab that was frozen has missed what happened in the others.
        this.followOtherTabs();
        // Someone who comes back may have been added to a household in the meantime.
        if (Date.now() - this.renewedAt >= MIN_RENEWAL_INTERVAL_MS) {
          this.renew();
        }
      });
    // Only fires for changes that other tabs make.
    fromEvent(window, 'storage')
      .pipe(debounceTime(STORAGE_SETTLED_MS), takeUntilDestroyed())
      .subscribe(() => this.followOtherTabs());
  }

  /**
   * Picks up the login of this tab. Access tokens last minutes, so after a while
   * a reload finds an expired one, which only the login server can replace.
   */
  start(): Observable<unknown> {
    return this.oidc.getRefreshToken().pipe(
      switchMap(token => (token ? this.oidc.checkAuthIncludingServer() : of(null))),
      // Also makes the user known when another tab was the one to renew the login.
      switchMap(() => this.oidc.checkAuth()),
      timeout(MAX_START_MS),
      // The guard then shows the start page, where the user can log in.
      catchError(() => of(null)),
    );
  }

  /** Gets a new access token, which carries the user's current households. */
  renew(): void {
    if (!this.user()) {
      return;
    }
    this.renewedAt = Date.now();
    // The library logs a failure itself.
    this.oidc.forceRefreshSession().pipe(catchError(() => EMPTY)).subscribe();
  }

  /** Takes over a renewal, and starts afresh when another tab logged out or logged in as someone else. */
  private followOtherTabs(): void {
    const mine = this.user()?.sub;
    if (!mine) {
      return;
    }
    this.oidc
      .getUserData()
      .pipe(switchMap((stored: User | null) => (stored?.sub === mine ? this.oidc.checkAuth() : of(null))))
      .subscribe(result => {
        if (!result) {
          this.reload();
        }
      });
  }

  protected reload(): void {
    this.document.location.reload();
  }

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
