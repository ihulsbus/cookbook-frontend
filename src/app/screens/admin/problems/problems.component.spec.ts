import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of, throwError } from 'rxjs';
import { BffService } from '../../../lib/api-client';
import { ProblemsComponent } from './problems.component';

describe('ProblemsComponent', () => {
  const getAdminProblems = vi.fn();

  function open(problems: unknown[]) {
    getAdminProblems.mockReset().mockReturnValue(of({ problems }));
    return render();
  }

  function render() {
    TestBed.configureTestingModule({ providers: [provideRouter([]), { provide: BffService, useValue: { getAdminProblems } }] });
    const fixture = TestBed.createComponent(ProblemsComponent);
    fixture.detectChanges();
    return { fixture, tiles: (fixture.nativeElement as HTMLElement).querySelector('ul')! };
  }

  it('links to the list where a problem can be fixed', () => {
    const { tiles } = open([{ kind: 'missing_values', count: 12 }, { kind: 'from the future', count: 1 }]);
    expect(tiles.querySelectorAll('li')).toHaveLength(1);
    const link = tiles.querySelector('a')!;
    expect(link.textContent).toMatch(/12\s*ingredients cannot be converted/);
    expect(link.getAttribute('href')).toBe('/app/admin/ingredients?missing=true');
  });

  it('links to the ingredients with unknown allergens', () => {
    const link = open([{ kind: 'unknown_allergens', count: 1 }]).tiles.querySelector('a')!;
    expect(link.textContent).toContain('ingredient has unknown allergens');
    expect(link.getAttribute('href')).toBe('/app/admin/ingredients?missing=allergens');
  });

  it('says when there is nothing to fix', () => {
    const { tiles } = open([{ kind: 'missing_values', count: 0 }]);
    expect(tiles.textContent).toContain('All done');
    expect(tiles.querySelector('a')).toBeNull();
  });

  it('shows an error on the tile without a number, and tries again', () => {
    const { fixture, tiles } = open([{ kind: 'missing_values' }]);
    expect(tiles.textContent).toContain('This number could not be loaded.');
    getAdminProblems.mockReturnValue(of({ problems: [{ kind: 'missing_values', count: 1 }] }));
    tiles.querySelector('button')!.click();
    fixture.detectChanges();
    expect(tiles.textContent).toContain('ingredient cannot be converted');
  });

  it('says when nothing could be loaded', () => {
    getAdminProblems.mockReset().mockReturnValue(throwError(() => new Error()));
    expect((render().fixture.nativeElement as HTMLElement).textContent).toContain('The data to fix could not be loaded.');
  });
});
