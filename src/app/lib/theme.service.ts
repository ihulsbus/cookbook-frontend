import { DOCUMENT } from '@angular/common';
import { computed, effect, inject, Injectable, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { filter, fromEvent, map } from 'rxjs';

export type Theme = 'system' | 'light' | 'dark';

/** Also read by the script in index.html, which sets the theme before the app has loaded. */
const STORAGE_KEY = 'theme';

/** Shows the app in light or dark mode: what the user chose in this browser, or else what their system uses. */
@Injectable({ providedIn: 'root' })
export class ThemeService {
  private readonly root = inject(DOCUMENT).documentElement;
  private readonly media = window.matchMedia('(prefers-color-scheme: dark)');
  private readonly systemIsDark = toSignal(fromEvent<MediaQueryListEvent>(this.media, 'change').pipe(map(({ matches }) => matches)), {
    initialValue: this.media.matches,
  });
  private readonly choice = signal(stored());

  readonly theme = this.choice.asReadonly();
  private readonly dark = computed(() => (this.choice() === 'system' ? this.systemIsDark() : this.choice() === 'dark'));

  constructor() {
    effect(() => {
      this.root.classList.toggle('dark', this.dark());
      // For what the browser draws itself, such as scrollbars.
      this.root.style.colorScheme = this.dark() ? 'dark' : 'light';
    });
    // Only fires for changes that other tabs make. Without a key, everything was cleared.
    fromEvent<StorageEvent>(window, 'storage')
      .pipe(filter(({ key }) => key === STORAGE_KEY || key === null))
      .subscribe(() => this.choice.set(stored()));
  }

  choose(theme: Theme): void {
    this.choice.set(theme);
    if (theme === 'system') {
      localStorage.removeItem(STORAGE_KEY);
    } else {
      localStorage.setItem(STORAGE_KEY, theme);
    }
  }
}

function stored(): Theme {
  const theme = localStorage.getItem(STORAGE_KEY);
  return theme === 'light' || theme === 'dark' ? theme : 'system';
}
