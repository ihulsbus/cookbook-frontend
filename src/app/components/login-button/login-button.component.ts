import { Component, inject, signal, ChangeDetectionStrategy } from '@angular/core';
import { ButtonModule } from 'primeng/button';
import { AuthService } from '../../lib/auth/auth.service';

@Component({
  selector: 'app-login-button',
  template: `
    <p-button label="Login" icon="pi pi-sign-in" [loading]="loading()" [rounded]="true" [outlined]="true" [raised]="true" (onClick)="login()" />
  `,
  changeDetection: ChangeDetectionStrategy.Eager,
  imports: [ButtonModule],
})
export class LoginButtonComponent {
  private readonly auth = inject(AuthService);

  protected readonly loading = signal(false);

  protected login(): void {
    this.loading.set(true);
    this.auth.login();
  }
}
