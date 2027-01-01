import { HttpErrorResponse } from '@angular/common/http';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute } from '@angular/router';
import { Confirmation, ConfirmationService, MessageService } from 'primeng/api';
import { BehaviorSubject, of, throwError } from 'rxjs';
import { UserService } from '../../lib/api-client';
import { AuthService } from '../../lib/auth/auth.service';
import { HouseholdsComponent } from './households.component';

describe('HouseholdsComponent', () => {
  const users = {
    getMyHouseholds: vi.fn(),
    createHousehold: vi.fn(),
    addHouseholdMember: vi.fn(),
    removeHouseholdMember: vi.fn(),
    leaveHousehold: vi.fn(),
    deleteHousehold: vi.fn(),
  };
  const fragment = new BehaviorSubject<string | null>(null);
  const add = vi.fn();
  const renew = vi.fn();
  const me = { id: 'me', display_name: 'Me' };
  const bob = { id: 'bob', display_name: 'Bob' };
  const mine = { id: 'h1', name: 'The Smiths', owner_id: 'me', members: [me, bob] };
  const his = { id: 'h2', name: 'The Cooks', owner_id: 'bob', members: [bob, me] };
  const refuse = (status: number, error?: string) => throwError(() => new HttpErrorResponse({ status, error: { error } }));

  beforeEach(() => {
    vi.resetAllMocks();
    fragment.next(null);
    users.getMyHouseholds.mockReturnValue(of([mine, his]));
  });

  function create() {
    TestBed.configureTestingModule({
      providers: [
        { provide: ActivatedRoute, useValue: { fragment, snapshot: { get fragment() { return fragment.value; } } } },
        { provide: UserService, useValue: users },
        { provide: MessageService, useValue: { add, clear: vi.fn() } },
        { provide: AuthService, useValue: { user: signal({ sub: 'me' }), renew } },
      ],
    });
    const fixture = TestBed.createComponent(HouseholdsComponent);
    let question: Confirmation | undefined;
    vi.spyOn(fixture.debugElement.injector.get(ConfirmationService), 'confirm').mockImplementation(function (this: ConfirmationService, confirmation) {
      question = confirmation;
      return this;
    });
    fixture.detectChanges();
    const page = fixture.nativeElement as HTMLElement;
    return {
      page,
      component: fixture.componentInstance,
      click: (label: string) => page.querySelector<HTMLElement>(`button[aria-label="${label}"]`)?.click(),
      accept: () => question?.accept?.(),
    };
  }

  it('offers changes only to the owner', () => {
    const { page } = create();
    const labels = [...page.querySelectorAll('button[aria-label]')].map(button => button.getAttribute('aria-label'));
    expect(labels).toEqual(['Delete The Smiths', 'Remove Bob', 'Add to The Smiths', 'Leave The Cooks']);
  });

  it('says so when the households cannot be loaded', () => {
    users.getMyHouseholds.mockReturnValue(refuse(500));
    expect(create().page.textContent).toContain('Your households could not be loaded.');
  });

  it('creates a household', () => {
    const created = { id: 'h3', name: 'Work', owner_id: 'me', members: [me] };
    users.createHousehold.mockReturnValue(of(created));
    const { component } = create();
    component['create']();
    expect(users.createHousehold).not.toHaveBeenCalled();

    component['name'].setValue(' Work ');
    component['create']();
    expect(users.createHousehold).toHaveBeenCalledWith({ name: 'Work' });
    expect(component['households']()).toEqual([mine, his, created]);
    expect(component['name'].value).toBe('');
    expect(renew).toHaveBeenCalledOnce();
  });

  it('keeps the name when it is taken', () => {
    users.createHousehold.mockReturnValue(refuse(409, 'a household with this name already exists'));
    const { component } = create();
    component['name'].setValue('Work');
    component['create']();
    expect(component['name'].value).toBe('Work');
    expect(add).toHaveBeenCalledWith(expect.objectContaining({ detail: 'a household with this name already exists' }));
  });

  it('adds a member', () => {
    const changed = { ...mine, members: [me, bob, { id: 'carol', display_name: 'Carol' }] };
    users.addHouseholdMember.mockReturnValueOnce(refuse(404)).mockReturnValueOnce(of(changed));
    const { component } = create();
    const field = document.createElement('input');
    field.value = 'carol';

    component['addMember'](mine, field);
    expect(add).toHaveBeenCalledWith(expect.objectContaining({ detail: 'Nobody has exactly this username or email address.' }));
    expect(field.value).toBe('carol');

    component['addMember'](mine, field);
    expect(users.addHouseholdMember).toHaveBeenLastCalledWith('h1', { query: 'carol' });
    expect(component['households']()).toEqual([changed, his]);
    expect(field.value).toBe('');
  });

  it('removes a member after a confirmation', () => {
    users.removeHouseholdMember.mockReturnValue(of(null));
    const { component, click, accept } = create();
    click('Remove Bob');
    expect(users.removeHouseholdMember).not.toHaveBeenCalled();
    accept();
    expect(users.removeHouseholdMember).toHaveBeenCalledWith('h1', 'bob');
    expect(component['households']()?.[0].members).toEqual([me]);
  });

  it('leaves and deletes after a confirmation', () => {
    users.leaveHousehold.mockReturnValue(of(null));
    users.deleteHousehold.mockReturnValue(of(null));
    const { component, click, accept } = create();
    click('Leave The Cooks');
    accept();
    expect(users.leaveHousehold).toHaveBeenCalledWith('h2');
    expect(component['households']()).toEqual([mine]);

    click('Delete The Smiths');
    accept();
    expect(users.deleteHousehold).toHaveBeenCalledWith('h1');
    expect(component['households']()).toEqual([]);
  });

  it('shows the household that a notification opens, also when this page is open already', () => {
    const scrolled: string[] = [];
    // The browser of the tests has no scrollIntoView.
    Element.prototype.scrollIntoView = function (this: Element) {
      scrolled.push(this.id);
    };
    users.getMyHouseholds.mockReturnValue(of([mine]));
    const { page } = create();
    document.body.append(page);
    expect(scrolled).toEqual([]);

    users.getMyHouseholds.mockReturnValue(of([mine, his]));
    fragment.next('household-h2');
    TestBed.tick();

    expect(scrolled).toEqual(['household-h2']);
    page.remove();
  });
});
