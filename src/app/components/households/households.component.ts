import { afterNextRender, Component, computed, DOCUMENT, inject, Injector, signal, ChangeDetectionStrategy } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import { ConfirmationService, MessageService } from 'primeng/api';
import { ButtonModule } from 'primeng/button';
import { CardModule } from 'primeng/card';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { InputTextModule } from 'primeng/inputtext';
import { SkeletonModule } from 'primeng/skeleton';
import { TagModule } from 'primeng/tag';
import { Observable } from 'rxjs';
import { LoadErrorComponent } from '../load-error/load-error.component';
import { apiErrorMessage, isNotFound } from '../../lib/api-error';
import { Household, UserService, UserSummary } from '../../lib/api-client';
import { AuthService } from '../../lib/auth/auth.service';
import { ReturnFocusDirective } from '../../lib/return-focus.directive';

/** The households of the user. Only the owner of a household can change it. */
@Component({
  selector: 'app-households',
  templateUrl: './households.component.html',
  imports: [ButtonModule, CardModule, ConfirmDialogModule, InputTextModule, LoadErrorComponent, ReactiveFormsModule, ReturnFocusDirective, SkeletonModule, TagModule],
  changeDetection: ChangeDetectionStrategy.Eager,
  providers: [ConfirmationService],
})
export class HouseholdsComponent {
  private readonly confirmation = inject(ConfirmationService);
  private readonly messages = inject(MessageService);
  private readonly auth = inject(AuthService);
  private readonly users = inject(UserService);
  private readonly route = inject(ActivatedRoute);
  private readonly document = inject(DOCUMENT);
  private readonly injector = inject(Injector);

  protected readonly myId = computed(() => this.auth.user()?.sub);
  /** Undefined while loading. */
  protected readonly households = signal<Household[] | undefined>(undefined);
  protected readonly loadError = signal('');
  protected readonly busy = signal(false);
  protected readonly name = new FormControl('', { nonNullable: true });

  constructor() {
    // Also when a notification opens a household while this page is open already: it may be a new one.
    this.route.fragment.pipe(takeUntilDestroyed()).subscribe(() => this.load());
  }

  protected load(): void {
    this.loadError.set('');
    this.users.getMyHouseholds().subscribe({
      next: households => {
        this.households.set(households);
        afterNextRender(() => this.showLinked(), { injector: this.injector });
      },
      error: error => this.loadError.set(apiErrorMessage(error, 'Your households could not be loaded.')),
    });
  }

  /** Scrolls to the household that the address points at. */
  private showLinked(): void {
    const { fragment } = this.route.snapshot;
    if (fragment) {
      this.document.getElementById(fragment)?.scrollIntoView();
    }
  }

  protected create(): void {
    const name = this.name.value.trim();
    if (!name) {
      return;
    }
    this.send(this.users.createHousehold({ name }), 'The household could not be created.', household => {
      this.households.update((households = []) => [...households, household]);
      this.name.reset();
      this.auth.renew();
    });
  }

  protected addMember({ id }: Household, field: HTMLInputElement): void {
    const query = field.value.trim();
    if (!query) {
      return;
    }
    this.send(
      this.users.addHouseholdMember(id, { query }),
      'This person could not be added.',
      household => {
        this.replace(household);
        field.value = '';
      },
      'Nobody has exactly this username or email address.',
    );
  }

  protected removeMember(household: Household, { id, display_name }: UserSummary): void {
    this.ask(`Remove ${display_name}?`, `They can no longer open recipes that are only shared with ${household.name}.`, 'Remove', () =>
      this.send(this.users.removeHouseholdMember(household.id, id), `${display_name} could not be removed.`, () =>
        this.replace({ ...household, members: household.members.filter(member => member.id !== id) }),
      ),
    );
  }

  protected leave({ id, name }: Household): void {
    this.ask(`Leave ${name}?`, 'You can no longer open recipes that are only shared with this household. Only its owner can add you again.', 'Leave', () =>
      this.send(this.users.leaveHousehold(id), 'You could not leave the household.', () => this.drop(id)),
    );
  }

  protected delete({ id, name }: Household): void {
    this.ask(`Delete ${name}?`, 'Its members can no longer open recipes that are only shared with this household. This cannot be undone.', 'Delete', () =>
      this.send(this.users.deleteHousehold(id), 'The household could not be deleted.', () => this.drop(id)),
    );
  }

  private ask(header: string, message: string, action: string, accept: () => void): void {
    this.confirmation.confirm({
      header,
      message,
      defaultFocus: 'reject',
      rejectButtonProps: { label: 'Cancel', severity: 'secondary', rounded: true, outlined: true },
      acceptButtonProps: { label: action, severity: 'danger', rounded: true, outlined: true },
      accept,
    });
  }

  private send<T>(request: Observable<T>, failure: string, done: (result: T) => void, notFound?: string): void {
    this.busy.set(true);
    this.messages.clear();
    request.subscribe({
      next: result => {
        this.busy.set(false);
        done(result);
      },
      error: error => {
        this.busy.set(false);
        const detail = notFound && isNotFound(error) ? notFound : apiErrorMessage(error, failure);
        this.messages.add({ severity: 'error', summary: 'Not saved', detail });
      },
    });
  }

  private replace(household: Household): void {
    this.households.update(households => households?.map(other => (other.id === household.id ? household : other)));
  }

  private drop(id: string): void {
    this.auth.renew();
    this.households.update(households => households?.filter(household => household.id !== id));
  }
}
