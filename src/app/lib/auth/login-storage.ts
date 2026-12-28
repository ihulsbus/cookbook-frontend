import { Injectable } from '@angular/core';
import { AbstractSecurityStorage } from 'angular-auth-oidc-client';

/** What the login library stores about a finished login. The rest is about a login or renewal in progress. */
const SHARED = new Set(['authzData', 'authnResult', 'access_token_expires_at', 'userData']);

/**
 * Shares the login between tabs, so a new tab is logged in and tabs do not use up each
 * other's refresh token. What a tab is in the middle of stays its own: tabs that share that
 * wait for each other's renewals and mix up their logins.
 */
@Injectable({ providedIn: 'root' })
export class LoginStorage implements AbstractSecurityStorage {
  read(key: string): string | null {
    const own = sessionStorage.getItem(key);
    const shared = localStorage.getItem(key);
    return own || shared ? JSON.stringify({ ...parse(own), ...parse(shared) }) : null;
  }

  write(key: string, value: string): void {
    const entries = Object.entries(parse(value));
    const pick = (shared: boolean) => JSON.stringify(Object.fromEntries(entries.filter(([name]) => SHARED.has(name) === shared)));
    sessionStorage.setItem(key, pick(false));
    const login = pick(true);
    // Another tab may have renewed the login a moment ago, which this tab may not see yet.
    // Writing back what it read would undo that.
    if (login !== localStorage.getItem(key)) {
      localStorage.setItem(key, login);
    }
  }

  remove(key: string): void {
    sessionStorage.removeItem(key);
    localStorage.removeItem(key);
  }

  clear(): void {
    sessionStorage.clear();
    localStorage.clear();
  }
}

function parse(value: string | null): Record<string, unknown> {
  return (JSON.parse(value ?? 'null') ?? {}) as Record<string, unknown>;
}
