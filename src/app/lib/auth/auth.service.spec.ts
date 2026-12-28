import { TestBed } from '@angular/core/testing';
import { OidcSecurityService } from 'angular-auth-oidc-client';
import { BehaviorSubject, NEVER, of, throwError } from 'rxjs';
import { AuthService } from './auth.service';

describe('AuthService', () => {
  const userData$ = new BehaviorSubject<unknown>(null);
  const oidc = {
    userData$,
    getRefreshToken: vi.fn(),
    checkAuth: vi.fn(),
    checkAuthIncludingServer: vi.fn(),
    forceRefreshSession: vi.fn(),
    getUserData: vi.fn(),
  };
  let visibility: DocumentVisibilityState;

  beforeEach(() => {
    vi.resetAllMocks();
    vi.useFakeTimers();
    vi.spyOn(document, 'visibilityState', 'get').mockImplementation(() => visibility);
    userData$.next({ userData: { sub: 'me', groups: ['b', 'a', 'b'] } });
    oidc.forceRefreshSession.mockReturnValue(of({}));
    oidc.getUserData.mockReturnValue(of({ sub: 'me' }));
    oidc.checkAuth.mockReturnValue(of({}));
    TestBed.configureTestingModule({ providers: [{ provide: OidcSecurityService, useValue: oidc }] });
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  function become(state: DocumentVisibilityState) {
    visibility = state;
    document.dispatchEvent(new Event('visibilitychange'));
  }

  it('renews the session when the user comes back, but not at every quick switch', () => {
    TestBed.inject(AuthService);
    become('visible');
    expect(oidc.forceRefreshSession).not.toHaveBeenCalled();

    vi.advanceTimersByTime(10_000);
    become('hidden');
    expect(oidc.forceRefreshSession).not.toHaveBeenCalled();
    become('visible');
    become('visible');
    expect(oidc.forceRefreshSession).toHaveBeenCalledOnce();
  });

  function changeInOtherTab(stored: unknown) {
    const auth = TestBed.inject(AuthService);
    const reload = vi.spyOn(auth as unknown as { reload(): void }, 'reload').mockReturnValue();
    oidc.getUserData.mockReturnValue(of(stored));
    window.dispatchEvent(new Event('storage'));
    window.dispatchEvent(new Event('storage'));
    vi.advanceTimersByTime(500);
    return reload;
  }

  it('takes over what another tab renewed', () => {
    expect(changeInOtherTab({ sub: 'me' })).not.toHaveBeenCalled();
    expect(oidc.checkAuth).toHaveBeenCalledOnce();
  });

  it.each([null, { sub: 'someone else' }])('starts afresh when another tab leaves the login at %o', stored => {
    expect(changeInOtherTab(stored)).toHaveBeenCalledOnce();
  });

  it('leaves visitors alone when another tab logs in', () => {
    userData$.next({ userData: null });
    expect(changeInOtherTab({ sub: 'me' })).not.toHaveBeenCalled();
    expect(oidc.checkAuth).not.toHaveBeenCalled();
  });

  it('has nothing to renew for visitors', () => {
    userData$.next({ userData: null });
    TestBed.inject(AuthService).renew();
    expect(oidc.forceRefreshSession).not.toHaveBeenCalled();
  });

  it('survives a failed renewal', () => {
    oidc.forceRefreshSession.mockReturnValue(throwError(() => new Error('refused')));
    expect(() => TestBed.inject(AuthService).renew()).not.toThrow();
  });

  it('sees a change of memberships, whatever their order', () => {
    const auth = TestBed.inject(AuthService);
    expect(auth.memberships()).toBe('a,b');
    userData$.next({ userData: { sub: 'me', groups: ['a', 'b', 'c'] } });
    expect(auth.memberships()).toBe('a,b,c');
    userData$.next({ userData: null }); // logs out
    expect(auth.memberships()).toBe('a,b,c');
  });

  it.each([
    ['', 0],
    ['token', 1],
  ])('starts with refresh token "%s", asking the login server %i times', (token, renewals) => {
    oidc.getRefreshToken.mockReturnValue(of(token));
    oidc.checkAuthIncludingServer.mockReturnValue(of({}));
    const started = vi.fn();
    TestBed.inject(AuthService).start().subscribe(started);
    expect(oidc.checkAuthIncludingServer).toHaveBeenCalledTimes(renewals);
    expect(oidc.checkAuth).toHaveBeenCalledOnce();
    expect(started).toHaveBeenCalledOnce();
  });

  it.each([
    ['refuses', throwError(() => new Error('refused'))],
    ['does not answer', NEVER],
  ])('starts without a login when the login server %s', (_, answer) => {
    oidc.getRefreshToken.mockReturnValue(of('token'));
    oidc.checkAuthIncludingServer.mockReturnValue(answer);
    const started = vi.fn();
    TestBed.inject(AuthService).start().subscribe(started);
    vi.advanceTimersByTime(10_000);
    expect(started).toHaveBeenCalledExactlyOnceWith(null);
  });
});
