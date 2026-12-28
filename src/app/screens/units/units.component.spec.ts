import { HttpErrorResponse } from '@angular/common/http';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { MessageService } from 'primeng/api';
import { of, throwError } from 'rxjs';
import { Unit, UnitService } from '../../lib/api-client';
import { AuthService } from '../../lib/auth/auth.service';
import { UnitsComponent } from './units.component';

describe('UnitsComponent', () => {
  const cup: Unit = { id: 'u1', full_name: 'Cup', short_name: 'c', dimension: 'volume', to_base: '236.588' };
  const gram: Unit = { id: 'u2', full_name: 'Gram', short_name: 'g', dimension: 'mass', to_base: '1' };
  const service = { getAllUnits: vi.fn(), updateUnit: vi.fn() };
  const messages = { add: vi.fn(), clear: vi.fn() };

  beforeEach(() => {
    vi.resetAllMocks();
    service.getAllUnits.mockReturnValue(of({ data: [cup, gram] }));
  });

  function create(isAdmin = true) {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        { provide: UnitService, useValue: service },
        { provide: MessageService, useValue: messages },
        { provide: AuthService, useValue: { isAdmin: signal(isAdmin) } },
      ],
    });
    const fixture = TestBed.createComponent(UnitsComponent);
    fixture.detectChanges();
    return { units: fixture.componentInstance, element: fixture.nativeElement as HTMLElement };
  }

  it('shows how units convert, grouped by what they measure', () => {
    const rows = [...create().element.querySelectorAll('tbody tr')].map(row => [...row.querySelectorAll('td')].slice(0, 3).map(cell => cell.textContent.trim()));
    expect(rows).toEqual([['Gram (g)', 'Weight', '1 g'], ['Cup (c)', 'Volume', '236.588 ml']]);
  });

  it('lets only admins edit', () => {
    expect(create(false).element.querySelector('button')).toBeNull();
  });

  it('saves a changed unit', () => {
    service.updateUnit.mockReturnValue(of(cup));
    const { units } = create();
    units['edit'](cup);
    units['form'].patchValue({ factor: 240 });
    units['save'](cup);

    expect(service.updateUnit).toHaveBeenCalledWith('u1', { ...cup, to_base: '240.000000' });
    expect(units['editing']).toBeNull();
  });

  it('refuses a factor of 0, and stays open when saving fails', () => {
    service.updateUnit.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 409, error: { error: 'taken' } })));
    const { units } = create();
    units['edit'](cup);
    units['form'].patchValue({ factor: 0 });
    units['save'](cup);
    expect(service.updateUnit).not.toHaveBeenCalled();

    units['form'].patchValue({ factor: 1 });
    units['save'](cup);
    expect(units['editing']).toBe(cup);
    expect(messages.add).toHaveBeenCalledWith(expect.objectContaining({ detail: 'taken' }));
  });

  it('says when the units could not be loaded', () => {
    service.getAllUnits.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 500 })));
    expect(create().element.textContent).toContain('The units could not be loaded.');
  });
});
