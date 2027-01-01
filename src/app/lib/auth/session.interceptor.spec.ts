import { HttpClient, HttpContext, provideHttpClient, withInterceptors, withXhr } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { OidcSecurityService } from 'angular-auth-oidc-client';
import { of, throwError } from 'rxjs';
import { environment as env } from '../../../environments/environment';
import { IN_BACKGROUND, sessionInterceptor } from './session.interceptor';

describe('sessionInterceptor', () => {
  const authorize = vi.fn();
  const forceRefreshSession = vi.fn();
  const failed = vi.fn();

  beforeEach(() => {
    vi.resetAllMocks();
    sessionStorage.clear();
    forceRefreshSession.mockReturnValue(throwError(() => new Error('refused')));
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withXhr(), withInterceptors([sessionInterceptor])),
        provideHttpClientTesting(),
        { provide: OidcSecurityService, useValue: { authorize, forceRefreshSession } },
      ],
    });
  });

  function answer(status: number, url = `${env.backend}/api/v2/recipe`) {
    TestBed.inject(HttpClient).get(url).subscribe({ error: failed });
    TestBed.inject(HttpTestingController).expectOne(url).flush(null, { status, statusText: 'x' });
  }

  it('renews the session and repeats the request', () => {
    forceRefreshSession.mockReturnValue(of({ isAuthenticated: true }));
    const succeeded = vi.fn();
    const url = `${env.backend}/api/v2/recipe`;
    TestBed.inject(HttpClient).get(url).subscribe(succeeded);
    const server = TestBed.inject(HttpTestingController);
    server.expectOne(url).flush(null, { status: 401, statusText: 'x' });
    server.expectOne(url).flush('recipes');
    expect(succeeded).toHaveBeenCalledExactlyOnceWith('recipes');
    expect(authorize).not.toHaveBeenCalled();
  });

  it('logs in again when a renewed session is refused too', () => {
    forceRefreshSession.mockReturnValue(of({ isAuthenticated: true }));
    answer(401);
    TestBed.inject(HttpTestingController).expectOne(`${env.backend}/api/v2/recipe`).flush(null, { status: 401, statusText: 'x' });
    expect(authorize).toHaveBeenCalledOnce();
    expect(failed).toHaveBeenCalledOnce();
  });

  it('logs in again when the backend answers 401, and still reports the error', () => {
    answer(401);
    expect(authorize).toHaveBeenCalledOnce();
    expect(failed).toHaveBeenCalledOnce();
  });

  it('stays on the page when a request in the background is refused', () => {
    const url = `${env.backend}/api/v2/notification`;
    TestBed.inject(HttpClient).get(url, { context: new HttpContext().set(IN_BACKGROUND, true) }).subscribe({ error: failed });
    TestBed.inject(HttpTestingController).expectOne(url).flush(null, { status: 401, statusText: 'x' });
    expect(forceRefreshSession).toHaveBeenCalledOnce();
    expect(authorize).not.toHaveBeenCalled();
    expect(failed).toHaveBeenCalledOnce();
  });

  it('does not keep logging in when that does not help', () => {
    answer(401);
    answer(401);
    expect(authorize).toHaveBeenCalledOnce();
  });

  it.each([
    [403, undefined],
    [500, undefined],
    [401, 'https://elsewhere.example/'],
  ])('leaves a %i from %s alone', (status, url) => {
    answer(status, url);
    expect(authorize).not.toHaveBeenCalled();
  });
});
