import { DatePipe, NgTemplateOutlet } from '@angular/common';
import { HttpContext } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, computed, DOCUMENT, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { MessageService } from 'primeng/api';
import { ButtonModule } from 'primeng/button';
import { DialogModule } from 'primeng/dialog';
import { SkeletonModule } from 'primeng/skeleton';
import { catchError, EMPTY, exhaustMap, filter, fromEvent, merge, Subject, timer } from 'rxjs';
import { apiErrorMessage } from '../../lib/api-error';
import { BffService, NotificationItem, NotificationService } from '../../lib/api-client';
import { AuthService } from '../../lib/auth/auth.service';
import { IN_BACKGROUND } from '../../lib/auth/session.interceptor';
import { notificationText } from '../../lib/notification-text';
import { ReturnFocusDirective } from '../../lib/return-focus.directive';
import { LoadErrorComponent } from '../load-error/load-error.component';

const CHECK_INTERVAL_MS = 60_000;
const PAGE_SIZE = 20;

/** A bell with the number of unread notifications, which opens the list of them. */
@Component({
  selector: 'app-notifications',
  templateUrl: './notifications.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  imports: [ButtonModule, DatePipe, DialogModule, LoadErrorComponent, NgTemplateOutlet, ReturnFocusDirective, RouterLink, SkeletonModule],
})
export class NotificationsComponent {
  private readonly auth = inject(AuthService);
  private readonly bff = inject(BffService);
  private readonly document = inject(DOCUMENT);
  private readonly messages = inject(MessageService);
  private readonly notifications = inject(NotificationService);

  /** Undefined until the first answer. */
  protected readonly unread = signal<number | undefined>(undefined);
  protected readonly badge = computed(() => ((this.unread() ?? 0) > 99 ? '99+' : this.unread()));
  protected readonly label = computed(() => (this.unread() ? `Notifications, ${this.unread()} unread` : 'Notifications'));

  protected readonly visible = signal(false);
  protected readonly loading = signal(false);
  protected readonly loadError = signal('');
  /** Newest first. Undefined while loading the first page. */
  private readonly items = signal<NotificationItem[] | undefined>(undefined);
  protected readonly shown = computed(() =>
    this.items()?.flatMap(item => {
      const text = notificationText(item);
      return text ? [{ item, ...text }] : [];
    }),
  );
  protected readonly nextPage = signal<number | null>(null);

  private readonly changed = new Subject<void>();

  constructor() {
    merge(timer(0, CHECK_INTERVAL_MS), fromEvent(this.document, 'visibilitychange'), this.changed)
      .pipe(
        filter(() => this.document.visibilityState === 'visible' && this.auth.user() !== null),
        // The next check tries again, so there is nothing to tell the user.
        exhaustMap(() => this.count().pipe(catchError(() => EMPTY))),
        takeUntilDestroyed(),
      )
      .subscribe(({ unread_count }) => {
        const before = this.unread();
        this.unread.set(unread_count);
        if (before !== undefined && unread_count > before) {
          // It may be about a household that the current access token does not have yet.
          this.auth.renew();
        }
      });
  }

  protected open(): void {
    this.items.set(undefined);
    this.visible.set(true);
    this.load(1);
  }

  protected load(page: number): void {
    this.loading.set(true);
    this.loadError.set('');
    this.bff.getNotificationList(page, PAGE_SIZE).subscribe({
      next: ({ data, pagination, unread_count }) => {
        this.loading.set(false);
        this.unread.set(unread_count);
        this.nextPage.set(pagination.has_next ? page + 1 : null);
        // New notifications move the others to the next page, so some may come twice.
        this.items.update((items = []) => [...items, ...data.filter(({ id }) => !items.some(item => item.id === id))]);
      },
      error: error => {
        this.loading.set(false);
        this.nextPage.set(page);
        this.loadError.set(apiErrorMessage(error, 'Your notifications could not be loaded.'));
      },
    });
  }

  protected retry(): void {
    this.load(this.nextPage() ?? 1);
  }

  /** Marks one as read. When that fails it just stays unread. */
  protected read({ id, read_at }: NotificationItem): void {
    if (read_at === null) {
      this.notifications.markNotificationRead(id).subscribe({ next: () => this.markRead(item => item.id === id), error: () => undefined });
    }
  }

  protected readAll(): void {
    this.notifications.markAllNotificationsRead().subscribe({
      next: () => this.markRead(() => true),
      error: error =>
        this.messages.add({ severity: 'error', summary: 'Not saved', detail: apiErrorMessage(error, 'Your notifications could not be marked as read.') }),
    });
  }

  private markRead(which: (item: NotificationItem) => boolean): void {
    const now = new Date().toISOString();
    this.items.update(items => items?.map(item => (which(item) ? { ...item, read_at: item.read_at ?? now } : item)));
    this.changed.next();
  }

  private count() {
    return this.notifications.getNotifications(1, 1, 'body', false, { context: new HttpContext().set(IN_BACKGROUND, true) });
  }
}
