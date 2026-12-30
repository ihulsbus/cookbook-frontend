import { HttpClient, provideHttpClient, withInterceptors, withXhr } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { authInterceptor, ConfigurationService } from 'angular-auth-oidc-client';
import { environment as env } from '../environments/environment';
import { appConfig } from './app.config';

describe('appConfig', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({
      // The app's HTTP setup, except that no request leaves the test.
      providers: [...appConfig.providers, provideHttpClient(withXhr(), withInterceptors([authInterceptor()])), provideHttpClientTesting()],
    });
  });

  it('finds the login server, whose issuer ends in a slash', () => {
    TestBed.inject(ConfigurationService).getOpenIDConfiguration().subscribe(config => {
      expect(config?.authWellknownEndpointUrl).toBe('https://auth.gourmedy.com/application/o/cookbook-web/.well-known/openid-configuration');
      expect(config?.scope?.split(' ')).toContain('groups');
    });
    expect.assertions(2);
  });

  it('sends the access token to the backend only', () => {
    const http = TestBed.inject(HttpClient);
    const server = TestBed.inject(HttpTestingController);
    const config = TestBed.inject(ConfigurationService).getAllConfigurations()[0];
    localStorage.setItem(config.configId!, JSON.stringify({ authzData: 'token', authnResult: { id_token: 'id' }, access_token_expires_at: Date.now() + 60_000 }));

    http.get(`${env.backend}/api/v2/bff/recipes`).subscribe();
    http.get('https://elsewhere.example/').subscribe();

    expect(server.expectOne(`${env.backend}/api/v2/bff/recipes`).request.headers.get('Authorization')).toBe('Bearer token');
    expect(server.expectOne('https://elsewhere.example/').request.headers.has('Authorization')).toBe(false);
    localStorage.clear();
  });
});
