import { Component, inject } from '@angular/core';
import { CardModule } from 'primeng/card';
import { AuthService } from '../../lib/auth/auth.service';

@Component({
  selector: 'app-profile',
  templateUrl: './profile.component.html',
  imports: [CardModule],
})
export class ProfileComponent {
  protected readonly user = inject(AuthService).user;
}
