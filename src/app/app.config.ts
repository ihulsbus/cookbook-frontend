import { ApplicationConfig, ErrorHandler, inject, provideAppInitializer, provideZoneChangeDetection } from '@angular/core';
import { provideHttpClient, withInterceptors, withXhr } from '@angular/common/http';
import { provideRouter, TitleStrategy, withComponentInputBinding, withRouterConfig } from '@angular/router';
import { AbstractSecurityStorage, authInterceptor, LogLevel, provideAuth } from 'angular-auth-oidc-client';
import { MessageService } from 'primeng/api';
import { providePrimeNG } from 'primeng/config';
import { environment as env } from '../environments/environment';
import { routes } from './app.routes';
import { BASE_PATH } from './lib/api-client';
import { AppMessageService } from './lib/app-message.service';
import { AuthService } from './lib/auth/auth.service';
import { LoginStorage } from './lib/auth/login-storage';
import { sessionInterceptor } from './lib/auth/session.interceptor';
import { PageTitleStrategy } from './lib/page-title';
import { UnhandledErrorHandler } from './lib/unhandled-error-handler';
import { Noir } from './themePreset';

// Filled in by tools/ng.mjs while building.
declare const PRIMEUI_LICENSE_KEY: string;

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
    provideHttpClient(withXhr(), withInterceptors([sessionInterceptor, authInterceptor()])),
    // Shown by the toast in CookbookComponent.
    { provide: MessageService, useClass: AppMessageService },
    { provide: ErrorHandler, useClass: UnhandledErrorHandler },
    providePrimeNG({
      license: PRIMEUI_LICENSE_KEY,
      ripple: true,
      theme: {
        preset: Noir,
        options: {
          prefix: 'p',
          darkModeSelector: '.dark',
          // Keep in step with the layer order in styles.css.
          cssLayer: {
            name: 'primeng',
            order: 'theme, base, primeng, components, utilities',
          },
        },
      },
    }),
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
        // Tabs share the login, so only one may renew it at a time.
        // Also, without the lock, a renewal that takes over 4 seconds is cancelled and repeated with
        // a refresh token that Authentik has already replaced, which logs the user out.
        useRefreshTokenLock: true,
        // How long a renewal may wait for the network to come back before the user is logged out.
        silentRenewTimeoutInSeconds: 3600,
        // The ID token has the same claims as the user info, and renewing keeps the groups current.
        autoUserInfo: false,
        renewUserInfoAfterTokenRenew: true,
        ignoreNonceAfterRefresh: true,
        logLevel: LogLevel.Warn,
      },
    }),
    { provide: AbstractSecurityStorage, useExisting: LoginStorage },
    // Runs before the first navigation, so the guard has an answer
    // and the login callback is handled before the router rewrites its URL.
    provideAppInitializer(() => inject(AuthService).start()),
    { provide: BASE_PATH, useValue: `${env.backend}/api/v2` },
  ],
};
