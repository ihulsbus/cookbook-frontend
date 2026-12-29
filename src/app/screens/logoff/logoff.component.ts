import { Component, ChangeDetectionStrategy } from '@angular/core';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'app-logoff',
  template: `
    <div class="flex h-screen flex-col items-center justify-center gap-4 p-4 text-center">
      <h1 class="text-5xl tracking-[-0.02em]">Please visit again!</h1>
      <a routerLink="/" class="underline">Back to the start page</a>
    </div>
  `,
  changeDetection: ChangeDetectionStrategy.Eager,
  imports: [RouterLink],
})
export class LogoffComponent {}
