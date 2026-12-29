import { Component, ChangeDetectionStrategy } from '@angular/core';
import { environment } from 'src/environments/environment';
import { SplashscreenContentComponent } from '../../components/splashscreen-content/splashscreen-content.component';

const BACKGROUNDS = [
  { file: '1.jpg', author: 'Todd Quackenbush', profile: 'https://unsplash.com/@toddquackenbush?utm_source=unsplash&utm_medium=referral&utm_content=creditCopyText' },
  { file: '2.jpg', author: 'Jay Wennington', profile: 'https://unsplash.com/@jaywennington?utm_source=unsplash&utm_medium=referral&utm_content=creditCopyText' },
  { file: '3.jpg', author: 'Maarten van den Heuvel', profile: 'https://unsplash.com/@mvdheuvel?utm_source=unsplash&utm_medium=referral&utm_content=creditCopyText' },
  { file: '4.jpg', author: 'Pratiksha Mohanty', profile: 'https://unsplash.com/@pratiksha_mohanty?utm_source=unsplash&utm_medium=referral&utm_content=creditCopyText' },
  { file: '5.jpg', author: 'Syd Wachs', profile: 'https://unsplash.com/@videmusart?utm_source=unsplash&utm_medium=referral&utm_content=creditCopyText' },
  { file: '6.jpg', author: 'Webvilla', profile: 'https://unsplash.com/@webvilla?utm_source=unsplash&utm_medium=referral&utm_content=creditCopyText' },
];

@Component({
  selector: 'app-splashscreen',
  templateUrl: './splashscreen.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  imports: [SplashscreenContentComponent],
})
export class SplashscreenComponent {
  protected readonly background = BACKGROUNDS[Math.floor(Math.random() * BACKGROUNDS.length)];
  protected readonly backgroundImage = `url(${environment.cdn}/splash/${this.background.file})`;
}
