import { Component, ChangeDetectionStrategy } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Title } from '@angular/platform-browser';
import { provideRouter, Router, TitleStrategy } from '@angular/router';
import { PageTitleStrategy } from './page-title';

@Component({ changeDetection: ChangeDetectionStrategy.Eager,
 template: '' })
class PageComponent {}

describe('PageTitleStrategy', () => {
  it('names the page in the title, if it has a name', async () => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([{ path: 'trash', title: 'Trash', component: PageComponent }, { path: '', component: PageComponent }]),
        { provide: TitleStrategy, useClass: PageTitleStrategy },
      ],
    });
    const router = TestBed.inject(Router);
    const title = TestBed.inject(Title);

    await router.navigateByUrl('/trash');
    expect(title.getTitle()).toBe('Trash – Gourmedy');

    title.setTitle('Set by the page');
    await router.navigateByUrl('/trash?page=2');
    expect(title.getTitle()).toBe('Set by the page');

    await router.navigateByUrl('/');
    expect(title.getTitle()).toBe('Gourmedy');
  });
});
