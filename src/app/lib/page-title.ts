import { inject, Injectable } from '@angular/core';
import { Title } from '@angular/platform-browser';
import { RouterStateSnapshot, TitleStrategy } from '@angular/router';

const APP_NAME = 'Gourmedy';

/** The title of the browser tab. */
export function pageTitle(page?: string): string {
  return page ? `${page} – ${APP_NAME}` : APP_NAME;
}

/** Shows the title of the current route. Pages about one recipe set their own once its name is known. */
@Injectable()
export class PageTitleStrategy extends TitleStrategy {
  private readonly title = inject(Title);

  override updateTitle(snapshot: RouterStateSnapshot): void {
    this.title.setTitle(pageTitle(this.buildTitle(snapshot)));
  }
}
