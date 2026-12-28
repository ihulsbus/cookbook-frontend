import { ApplicationConfig, ErrorHandler, provideZoneChangeDetection } from '@angular/core';
import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { provideRouter, TitleStrategy, withComponentInputBinding, withRouterConfig } from '@angular/router';
import { authInterceptor, LogLevel, provideAuth, withAppInitializerAuthCheck } from 'angular-auth-oidc-client';
import { MessageService } from 'primeng/api';
import { providePrimeNG } from 'primeng/config';
import { environment as env } from '../environments/environment';
import { routes } from './app.routes';
import { BASE_PATH } from './lib/api-client';
import { sessionInterceptor } from './lib/auth/session.interceptor';
import { PageTitleStrategy } from './lib/page-title';
import { UnhandledErrorHandler } from './lib/unhandled-error-handler';
import { Noir } from './themePreset';

export const appConfig: ApplicationConfig = {
  providers: [
    provideZoneChangeDetection({ eventCoalescing: true }),
    provideRouter(
      routes,
      withComponentInputBinding(),
      // Keeps the browser history intact when someone stays on a page with unsaved changes.
      withRouterConfig({ canceledNavigationResolution: 'computed' }),
    ),
    { provide: TitleStrategy, useClass: PageTitleStrategy },
    // Adds the access token, but only to requests that match secureRoutes.
    provideHttpClient(withInterceptors([sessionInterceptor, authInterceptor()])),
    // Shown by the toast in CookbookComponent.
    MessageService,
    { provide: ErrorHandler, useClass: UnhandledErrorHandler },
    providePrimeNG({
      ripple: true,
      theme: {
        preset: Noir,
        options: {
          prefix: 'p',
          darkModeSelector: 'system',
          // Keep in step with the layer order in styles.css.
          cssLayer: {
            name: 'primeng',
            order: 'theme, base, primeng, components, utilities',
          },
        },
      },
    }),
    // The check runs before the first navigation, so the guard has an answer
    // and the login callback is handled before the router rewrites its URL.
    provideAuth({
      config: {
        authority: env.oidc.domain,
        // Spelled out: Authentik's issuer ends in a slash, and the library would add a second one.
        authWellknownEndpointUrl: `${env.oidc.domain}.well-known/openid-configuration`,
        redirectUrl: `${env.baseURL}/oidc/callback`,
        postLoginRoute: '/app/home',
        secureRoutes: [env.backend],
        postLogoutRedirectUri: `${env.baseURL}/loggedout`,
        clientId: env.oidc.clientId,
        // "groups" carries the households and roles the backend checks.
        scope: 'openid profile email groups offline_access',
        responseType: 'code',
        silentRenew: true,
        useRefreshToken: true,
        renewTimeBeforeTokenExpiresInSeconds: 60,
        ignoreNonceAfterRefresh: true,
        logLevel: LogLevel.Warn,
      },
    }, withAppInitializerAuthCheck()),
    { provide: BASE_PATH, useValue: `${env.backend}/api/v2` },
  ],
};
