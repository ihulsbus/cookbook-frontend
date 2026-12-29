import { Component, inject, ChangeDetectionStrategy } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { CardModule } from 'primeng/card';
import { SelectButtonModule } from 'primeng/selectbutton';
import { HouseholdsComponent } from '../../components/households/households.component';
import { AuthService } from '../../lib/auth/auth.service';
import { Theme, ThemeService } from '../../lib/theme.service';

@Component({
  selector: 'app-profile',
  templateUrl: './profile.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  imports: [CardModule, FormsModule, HouseholdsComponent, SelectButtonModule],
})
export class ProfileComponent {
  private readonly auth = inject(AuthService);

  protected readonly user = this.auth.user;
  protected readonly isAdmin = this.auth.isAdmin;
  protected readonly theme = inject(ThemeService);
  protected readonly themes: { label: string; value: Theme }[] = [
    { label: 'System', value: 'system' },
    { label: 'Light', value: 'light' },
    { label: 'Dark', value: 'dark' },
  ];
}
