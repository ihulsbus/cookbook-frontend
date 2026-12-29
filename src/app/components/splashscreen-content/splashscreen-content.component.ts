import { Component, ChangeDetectionStrategy } from '@angular/core';
import { CardModule } from 'primeng/card';
import { environment } from 'src/environments/environment';
import { LoginButtonComponent } from '../login-button/login-button.component';

@Component({
  selector: 'app-splashscreen-content',
  templateUrl: './splashscreen-content.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  imports: [CardModule, LoginButtonComponent],
})
export class SplashscreenContentComponent {
  protected readonly logo = `${environment.cdn}/logo/logo_blk.svg`;
}
