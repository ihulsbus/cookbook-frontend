import { Component, computed, inject } from '@angular/core';
import { CardModule } from 'primeng/card';
import { HouseholdsComponent } from '../../components/households/households.component';
import { AuthService } from '../../lib/auth/auth.service';

/** The backend's groups scope adds households by ID, which means nothing to people. */
const HOUSEHOLD_ID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

@Component({
  selector: 'app-profile',
  templateUrl: './profile.component.html',
  imports: [CardModule, HouseholdsComponent],
})
export class ProfileComponent {
  protected readonly user = inject(AuthService).user;
  /** Authentik lists a group twice when two scopes add it. */
  protected readonly groups = computed(() => [...new Set(this.user()?.groups)].filter(group => !HOUSEHOLD_ID.test(group)).join(', '));
}
