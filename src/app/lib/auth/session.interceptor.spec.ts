import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { OidcSecurityService } from 'angular-auth-oidc-client';
import { environment as env } from '../../../environments/environment';
import { sessionInterceptor } from './session.interceptor';

describe('sessionInterceptor', () => {
  const authorize = vi.fn();
  const failed = vi.fn();

  beforeEach(() => {
    vi.resetAllMocks();
    sessionStorage.clear();
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([sessionInterceptor])),
        provideHttpClientTesting(),
        { provide: OidcSecurityService, useValue: { authorize } },
      ],
    });
  });

  function answer(status: number, url = `${env.backend}/api/v2/recipe`) {
    TestBed.inject(HttpClient).get(url).subscribe({ error: failed });
    TestBed.inject(HttpTestingController).expectOne(url).flush(null, { status, statusText: 'x' });
  }

  it('logs in again when the backend answers 401, and still reports the error', () => {
    answer(401);
    expect(authorize).toHaveBeenCalledOnce();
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
