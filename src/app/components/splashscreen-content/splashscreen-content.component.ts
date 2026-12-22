import { Component } from '@angular/core';
import { ButtonModule } from 'primeng/button';
import { CardModule } from 'primeng/card';
import { TooltipModule } from 'primeng/tooltip';
import { environment } from 'src/environments/environment';
import { LoginButtonComponent } from '../login-button/login-button.component';

@Component({
  selector: 'app-splashscreen-content',
  templateUrl: './splashscreen-content.component.html',
  imports: [ButtonModule, CardModule, LoginButtonComponent, TooltipModule],
})
export class SplashscreenContentComponent {
  protected readonly logo = `${environment.cdn}/logo/logo_blk.svg`;
}
