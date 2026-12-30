import { inject, Injectable } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NavigationEnd, NavigationStart, Router, UrlTree } from '@angular/router';

const RECIPE = /^\/app\/recipes\/[^/?]+/;
/** What people do to move through a page themselves. */
const INTERACTIONS = ['wheel', 'touchstart', 'pointerdown', 'keydown'];

/** Pass this as the navigation's state to return to where the user was on a page. */
export const RETURN = { returning: true };
/** Pass this as the navigation's state when only the address changes, and the user should not notice. */
export const STAY = { staying: true };

/**
 * Takes care of the scroll position and the focus when the page changes. The header stays put and <main>
 * scrolls, which the router's own scroll handling does not cover.
 */
@Injectable({ providedIn: 'root' })
export class PagePositionService {
  private readonly router = inject(Router);

  private main?: HTMLElement;
  private readonly positions = new Map<string, number>();
  private returning = false;
  private staying = false;
  private lastPath = '';
  private lastPlace = '/app/recipes';
  private stopRestoring?: () => void;

  constructor() {
    this.router.events.pipe(takeUntilDestroyed()).subscribe(event => {
      if (event instanceof NavigationStart) {
        this.leave(event);
      } else if (event instanceof NavigationEnd) {
        this.arrive(event.urlAfterRedirects);
      }
    });
  }

  /** Starts with the element that scrolls. */
  attach(main: HTMLElement): void {
    this.main = main;
    this.arrive(this.router.url);
  }

  /** The page from which the user opened a recipe, with its search and filters. */
  placeBeforeRecipe(): UrlTree {
    return this.router.parseUrl(this.lastPlace);
  }

  private leave({ navigationTrigger }: NavigationStart): void {
    this.positions.set(this.router.url, this.main?.scrollTop ?? 0);
    const state = this.router.currentNavigation()?.extras.state;
    const inHistory = navigationTrigger === 'popstate';
    this.returning = inHistory || !!state?.['returning'];
    this.staying = !inHistory && !!state?.['staying']; // the history remembers the state of an earlier navigation
  }

  private arrive(url: string): void {
    if (url.startsWith('/app/') && !RECIPE.test(url)) {
      this.lastPlace = url;
    }
    if (!this.main || this.staying) {
      return;
    }
    this.stopRestoring?.();
    const position = this.returning ? (this.positions.get(url) ?? 0) : 0;
    this.main.scrollTop = position;
    if (position) {
      this.restore(this.main, position);
    }
    // A search or filter changes the address too, while the user is still typing.
    const path = url.split(/[?#]/)[0];
    if (path !== this.lastPath) {
      this.lastPath = path;
      this.main.focus({ preventScroll: true }); // so that the keyboard scrolls it
    }
  }

  /** The page is too short at first. Tries again as it fills, until the user moves through it. */
  private restore(main: HTMLElement, position: number): void {
    const observer = new MutationObserver(() => (main.scrollTop = position));
    observer.observe(main, { childList: true, subtree: true });
    const stop = () => {
      observer.disconnect();
      INTERACTIONS.forEach(name => document.removeEventListener(name, stop, true));
    };
    INTERACTIONS.forEach(name => document.addEventListener(name, stop, true));
    this.stopRestoring = stop;
  }
}
