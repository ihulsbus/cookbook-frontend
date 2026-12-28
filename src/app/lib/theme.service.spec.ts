import { TestBed } from '@angular/core/testing';
import { ThemeService } from './theme.service';

describe('ThemeService', () => {
  let system: EventTarget & { matches?: boolean };

  beforeEach(() => {
    localStorage.clear();
    system = new EventTarget();
    vi.stubGlobal('matchMedia', () => system);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    localStorage.clear();
    document.documentElement.removeAttribute('class');
    document.documentElement.removeAttribute('style');
  });

  function start(systemIsDark: boolean): ThemeService {
    system.matches = systemIsDark;
    const service = TestBed.inject(ThemeService);
    TestBed.tick();
    return service;
  }

  function changeSystem(matches: boolean): void {
    system.dispatchEvent(Object.assign(new Event('change'), { matches }));
    TestBed.tick();
  }

  const isDark = () => {
    const { classList, style } = document.documentElement;
    expect(style.colorScheme).toBe(classList.contains('dark') ? 'dark' : 'light');
    return classList.contains('dark');
  };

  it('follows the system, also when that changes', () => {
    expect(start(true).theme()).toBe('system');
    expect(isDark()).toBe(true);
    changeSystem(false);
    expect(isDark()).toBe(false);
  });

  it('keeps what the user chose, until they follow the system again', () => {
    const service = start(true);
    service.choose('light');
    TestBed.tick();
    expect(isDark()).toBe(false);
    changeSystem(true);
    expect(isDark()).toBe(false);
    expect(localStorage.getItem('theme')).toBe('light');

    service.choose('system');
    TestBed.tick();
    expect(isDark()).toBe(true);
    expect(localStorage.getItem('theme')).toBeNull();
  });

  it.each([
    ['dark', true],
    ['purple', false],
  ])('starts with "%s" from an earlier visit', (theme, dark) => {
    localStorage.setItem('theme', theme);
    start(false);
    expect(isDark()).toBe(dark);
  });

  it('takes over a choice made in another tab', () => {
    const service = start(false);
    localStorage.setItem('theme', 'dark');
    window.dispatchEvent(new StorageEvent('storage', { key: 'login' }));
    expect(service.theme()).toBe('system');
    window.dispatchEvent(new StorageEvent('storage', { key: 'theme' }));
    TestBed.tick();
    expect(isDark()).toBe(true);
  });
});
