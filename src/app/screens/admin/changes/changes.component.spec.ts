import { TestBed } from '@angular/core/testing';
import { provideRouter, Router, withComponentInputBinding } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { of, throwError } from 'rxjs';
import { BffService, Change } from '../../../lib/api-client';
import { ChangesComponent } from './changes.component';

describe('ChangesComponent', () => {
  const change = (id: string, more: Partial<Change> = {}): Change => ({
    id, kind: 'ingredient', subject_id: 'i1', subject_name: 'Flour', action: 'changed', user_id: 'u1', user_name: 'Carol',
    changes: [{ field: 'density_g_per_ml', old: '0.5', new: '0.53' }], created_at: '2026-01-31T12:00:00Z', ...more,
  });
  const service = { getAdminChanges: vi.fn(), getAdminChangeUsers: vi.fn() };

  beforeEach(() => {
    service.getAdminChanges.mockReset().mockReturnValue(of({ data: [change('c1')], warnings: [] }));
    service.getAdminChangeUsers.mockReset().mockReturnValue(of([{ id: 'u1', name: 'Carol' }, { id: 'u2', name: '' }]));
  });

  async function open(query = '') {
    TestBed.configureTestingModule({
      providers: [provideRouter([{ path: 'app/admin/changes', component: ChangesComponent }], withComponentInputBinding()), { provide: BffService, useValue: service }],
    });
    const harness = await RouterTestingHarness.create();
    const component = await harness.navigateByUrl(`/app/admin/changes${query}`, ChangesComponent);
    harness.detectChanges();
    return { harness, component, element: harness.routeNativeElement! };
  }

  it('shows what changed, and who did it', async () => {
    const text = (await open()).element.querySelector('ul')!.textContent;
    for (const part of ['Ingredient changed:', 'Flour', 'Density (g/ml): 0.5 → 0.53', 'Carol', '31 Jan 2026']) {
      expect(text).toContain(part);
    }
  });

  it.each<[Partial<Change>, string[]]>([
    [{ changes: [{ field: 'density_g_per_ml', new: '0.53' }] }, ['Density (g/ml): none → 0.53']],
    [{ changes: [{ field: 'allergen_milk', new: 'free' }, { field: 'allergen_nuts', old: 'contains' }] }, ['Milk: unknown → free from', 'Nuts: contains → unknown']],
    [{ action: 'created', changes: [{ field: 'name', new: 'Flour' }, { field: 'dimension', new: 'mass' }] }, ['Measures: Weight']],
    [{ action: 'renamed', changes: [{ field: 'name', old: 'Flower', new: 'Flour' }] }, ['Name: Flower → Flour']],
    [{ action: 'merged', changes: [{ field: 'merged_into', new: 'Barbecue' }] }, ['Merged into: Barbecue']],
    [{ action: 'deleted', changes: [{ field: 'name', old: 'Flour' }, { field: 'grams_per_piece', old: '5' }] }, ['Weight per piece (g): 5']],
  ])('describes %o', async (more, expected) => {
    const { component } = await open();
    expect(component['values'](change('c1', more))).toEqual(expected);
  });

  it('includes the last day of the period, in the time zone of the user', async () => {
    await open('?kind=tag&user=system&from=2026-01-01&until=2026-01-31&subject=s1');
    expect(service.getAdminChanges).toHaveBeenCalledExactlyOnceWith('tag', 's1', 'system', new Date(2026, 0, 1).toISOString(), new Date(2026, 1, 1).toISOString(), undefined, 25);
  });

  it('ignores filters that do not exist', async () => {
    await open('?kind=recipe&from=yesterday&until=2026-99-99');
    expect(service.getAdminChanges).toHaveBeenCalledExactlyOnceWith(undefined, undefined, undefined, undefined, undefined, undefined, 25);
  });

  it('keeps the filters in the address, and starts over', async () => {
    const { harness, component } = await open('?user=u1');
    component['apply']({ kind: 'unit' });
    await harness.fixture.whenStable();
    harness.detectChanges();
    expect(TestBed.inject(Router).url).toBe('/app/admin/changes?user=u1&kind=unit');
    expect(component['changes']()?.length).toBe(1);

    component['apply']({ user: null });
    await harness.fixture.whenStable();
    expect(TestBed.inject(Router).url).toBe('/app/admin/changes?kind=unit');
  });

  it('shows more, also after a failure', async () => {
    service.getAdminChanges
      .mockReturnValueOnce(of({ data: [change('c3'), change('c2')], next: 'c2', warnings: [] }))
      .mockReturnValueOnce(throwError(() => new Error()));
    const { harness, element } = await open();
    const click = (label: string) => {
      [...element.querySelectorAll('button')].find(({ textContent }) => textContent.includes(label))!.click();
      harness.detectChanges();
    };

    click('Show more');
    expect(element.textContent).toContain('The changes could not be loaded.');
    click('Try again');
    expect(service.getAdminChanges).toHaveBeenLastCalledWith(undefined, undefined, undefined, undefined, undefined, 'c2', 25);
    expect(element.querySelectorAll('ul > li')).toHaveLength(3);
    expect(element.textContent).not.toContain('Show more');
  });

  it('shows the history of one entry', async () => {
    const { element } = await open('?subject=i1');
    expect(element.querySelector('h1')?.textContent).toBe('History of Flour');
    expect(element.querySelector('#changes-kind')).toBeNull();
  });

  it('says when names are missing', async () => {
    service.getAdminChanges.mockReturnValue(of({ data: [change('c1', { user_name: '' })], warnings: [{ part: 'users', message: 'some user names could not be loaded' }] }));
    const { component, element } = await open();
    expect(element.textContent).toContain('Name unavailable');
    expect(element.textContent).toContain('some user names could not be loaded');
    expect(component['users']().map(({ name }) => name)).toEqual(['System', 'Carol', 'Name unavailable']);
  });

  it('works without the list of users', async () => {
    service.getAdminChangeUsers.mockReturnValue(throwError(() => new Error()));
    const { component } = await open();
    expect(component['users']().map(({ name }) => name)).toEqual(['System']);
  });

  it.each([['', 'No changes yet.'], ['?kind=tag', 'No changes found.']])('says when there is nothing for "%s"', async (query, text) => {
    service.getAdminChanges.mockReturnValue(of({ data: [], warnings: [] }));
    expect((await open(query)).element.textContent).toContain(text);
  });
});
