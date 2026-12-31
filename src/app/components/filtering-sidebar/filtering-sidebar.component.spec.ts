import { TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';
import { CategoryService, TagService } from '../../lib/api-client';
import { FilteringSidebarComponent } from './filtering-sidebar.component';

describe('FilteringSidebarComponent', () => {
  it('says which options are missing, and loads them again', () => {
    const getAllTags = vi.fn().mockReturnValueOnce(throwError(() => new Error())).mockReturnValue(of({ data: [{ id: 't2', name: 'Vegan' }, { id: 't1', name: 'Quick' }] }));
    TestBed.configureTestingModule({
      providers: [
        { provide: CategoryService, useValue: { getAllCategory: () => of({ data: [{ id: 'c1', name: 'Soup' }] }) } },
        { provide: TagService, useValue: { getAllTags } },
      ],
    });
    const fixture = TestBed.createComponent(FilteringSidebarComponent);
    fixture.componentRef.setInput('filter', {});
    fixture.detectChanges();
    const error = (fixture.nativeElement as HTMLElement).querySelector('app-load-error')!;
    expect(error.textContent).toContain('The tags could not be loaded.');

    error.querySelector('button')!.click();
    fixture.detectChanges();

    expect((fixture.nativeElement as HTMLElement).querySelector('app-load-error')).toBeNull();
    expect(fixture.componentInstance['tags']().map(({ name }) => name)).toEqual(['Quick', 'Vegan']);
  });

  it('says on the button how many filters are on', () => {
    TestBed.configureTestingModule({
      providers: [
        { provide: CategoryService, useValue: { getAllCategory: () => of({ data: [] }) } },
        { provide: TagService, useValue: { getAllTags: () => of({ data: [] }) } },
      ],
    });
    const fixture = TestBed.createComponent(FilteringSidebarComponent);
    fixture.componentRef.setInput('filter', { q: 'soup' });
    fixture.detectChanges();
    const button = (fixture.nativeElement as HTMLElement).querySelector('button');
    expect(button?.textContent.trim()).toBe('Filters');

    fixture.componentRef.setInput('filter', { q: 'soup', category: 'c1', tag: 't1', without: ['milk', 'nuts'] });
    fixture.detectChanges();
    expect(button?.textContent.trim()).toBe('Filters (3)');
  });
});
