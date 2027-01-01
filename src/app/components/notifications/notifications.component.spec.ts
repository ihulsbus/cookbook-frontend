import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { MessageService } from 'primeng/api';
import { of, throwError } from 'rxjs';
import { BffService, NotificationItem, NotificationService } from '../../lib/api-client';
import { AuthService } from '../../lib/auth/auth.service';
import { NotificationsComponent } from './notifications.component';

describe('NotificationsComponent', () => {
  const user = signal<object | null>({});
  const api = { getNotifications: vi.fn(), markNotificationRead: vi.fn(), markAllNotificationsRead: vi.fn() };
  const bff = { getNotificationList: vi.fn() };
  const messages = { add: vi.fn() };
  const renew = vi.fn();
  let visibility: DocumentVisibilityState;
  let fixture: ComponentFixture<NotificationsComponent>;

  beforeEach(() => {
    vi.resetAllMocks();
    vi.useFakeTimers();
    user.set({});
    visibility = 'visible';
    vi.spyOn(document, 'visibilityState', 'get').mockImplementation(() => visibility);
    unread(2);
    api.markNotificationRead.mockReturnValue(of(null));
    api.markAllNotificationsRead.mockReturnValue(of(null));
    bff.getNotificationList.mockReturnValue(of(list([item('n1'), item('n2', { recipe_name: null }), item('n3', { type: 'from_the_future' })])));
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        { provide: AuthService, useValue: { user, renew } },
        { provide: BffService, useValue: bff },
        { provide: NotificationService, useValue: api },
        { provide: MessageService, useValue: messages },
      ],
    });
  });

  afterEach(() => {
    fixture.destroy();
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  function unread(count: number) {
    api.getNotifications.mockReturnValue(of({ unread_count: count }));
  }

  function item(id: string, more: Partial<NotificationItem> = {}): NotificationItem {
    return { id, type: 'recipe_shared', data: { recipe_id: id }, created_at: '2027-01-01T12:00:00Z', read_at: null, recipe_name: `Recipe ${id}`, actor_name: 'Ian', ...more };
  }

  function list(data: NotificationItem[], has_next = false) {
    return { data, unread_count: 2, warnings: [], pagination: { has_next } };
  }

  function start() {
    fixture = TestBed.createComponent(NotificationsComponent);
    pass(0);
  }

  function pass(ms: number) {
    vi.advanceTimersByTime(ms);
    fixture.detectChanges();
  }

  const host = () => fixture.nativeElement as HTMLElement;
  const bell = () => host().querySelector('button')!;
  const entries = () => [...document.querySelectorAll<HTMLElement>('.p-dialog li')];
  const button = (label: string) => [...document.querySelectorAll<HTMLElement>('.p-dialog button')].find(({ textContent }) => textContent?.trim() === label);

  function open() {
    bell().click();
    pass(0);
  }

  it('counts at once, every minute while the tab is visible, and when the user returns', () => {
    start();
    expect(bell().getAttribute('aria-label')).toBe('Notifications, 2 unread');

    unread(0);
    pass(60_000);
    expect(api.getNotifications).toHaveBeenCalledTimes(2);
    expect(bell().getAttribute('aria-label')).toBe('Notifications');

    visibility = 'hidden';
    pass(180_000);
    expect(api.getNotifications).toHaveBeenCalledTimes(2);

    visibility = 'visible';
    unread(120);
    document.dispatchEvent(new Event('visibilitychange'));
    pass(0);
    expect(api.getNotifications).toHaveBeenCalledTimes(3);
    expect(bell().textContent).toContain('99+');
  });

  it('does not ask after logging out, and keeps trying after a failure', () => {
    api.getNotifications.mockReturnValue(throwError(() => new Error('down')));
    start();
    expect(bell().getAttribute('aria-label')).toBe('Notifications');
    unread(1);
    pass(60_000);
    expect(bell().getAttribute('aria-label')).toBe('Notifications, 1 unread');

    user.set(null);
    pass(60_000);
    expect(api.getNotifications).toHaveBeenCalledTimes(2);
  });

  it('renews the session for something new, because it may be about a new household', () => {
    start();
    expect(renew).not.toHaveBeenCalled();
    unread(3);
    pass(60_000);
    expect(renew).toHaveBeenCalledOnce();
    unread(1);
    pass(60_000);
    expect(renew).toHaveBeenCalledOnce();
  });

  it('lists what it knows, and marks what the user opens as read', () => {
    start();
    open();
    expect(entries()).toHaveLength(2);
    expect(entries()[0].textContent).toContain('Ian shared Recipe n1 with you');
    expect(entries()[1].textContent).toContain('This recipe is no longer available.');
    expect(entries()[1].querySelector('a')).toBeNull();

    entries()[1].querySelector('button')!.click();
    pass(0);
    expect(api.markNotificationRead).toHaveBeenCalledExactlyOnceWith('n2');
    expect(entries()[1].textContent).not.toContain('Unread');
    entries()[1].querySelector('button')!.click();
    expect(api.markNotificationRead).toHaveBeenCalledOnce();

    expect(entries()[0].querySelector('a')!.getAttribute('href')).toBe('/app/recipes/n1');
    entries()[0].querySelector('a')!.click();
    expect(api.markNotificationRead).toHaveBeenLastCalledWith('n1');
  });

  it('marks all as read', () => {
    start();
    open();
    unread(0);
    button('Mark all as read')!.click();
    pass(0);
    expect(entries().some(({ textContent }) => textContent?.includes('Unread'))).toBe(false);
    expect(bell().getAttribute('aria-label')).toBe('Notifications');
    expect(button('Mark all as read')).toBeUndefined();
  });

  it('says so when marking all as read fails', () => {
    api.markAllNotificationsRead.mockReturnValue(throwError(() => new Error('down')));
    start();
    open();
    button('Mark all as read')!.click();
    pass(0);
    expect(messages.add).toHaveBeenCalledWith(expect.objectContaining({ severity: 'error' }));
    expect(entries()[0].textContent).toContain('Unread');
  });

  it('loads older ones, without repeating those that moved to the next page', () => {
    bff.getNotificationList.mockReturnValueOnce(of(list([item('n1'), item('n2')], true))).mockReturnValueOnce(of(list([item('n2'), item('n3')])));
    start();
    open();
    button('Show more')!.click();
    pass(0);
    expect(bff.getNotificationList).toHaveBeenLastCalledWith(2, 20);
    expect(entries()).toHaveLength(3);
    expect(button('Show more')).toBeUndefined();
  });

  it('offers to try again when the list cannot be loaded', () => {
    bff.getNotificationList.mockReturnValueOnce(throwError(() => new Error('down')));
    start();
    open();
    expect(document.querySelector('.p-dialog')!.textContent).toContain('Your notifications could not be loaded.');
    button('Try again')!.click();
    pass(0);
    expect(entries()).toHaveLength(2);
  });

  it('says when there are none', () => {
    bff.getNotificationList.mockReturnValue(of(list([])));
    start();
    open();
    expect(entries()[0].textContent).toContain('You have no notifications.');
  });
});
