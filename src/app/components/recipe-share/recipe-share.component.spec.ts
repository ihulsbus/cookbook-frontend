import { HttpErrorResponse } from '@angular/common/http';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { MessageService } from 'primeng/api';
import { of, Subject, throwError } from 'rxjs';
import { RecipeService, RecipeShare, UserService } from '../../lib/api-client';
import { AuthService } from '../../lib/auth/auth.service';
import { RecipeShareComponent } from './recipe-share.component';

describe('RecipeShareComponent', () => {
  const recipes = { getRecipeShares: vi.fn(), upsertRecipeShare: vi.fn(), deleteRecipeShare: vi.fn(), updateRecipeVisibility: vi.fn() };
  const users = { getMyHouseholds: vi.fn(), getUser: vi.fn(), findUser: vi.fn() };
  const add = vi.fn();
  const bob: RecipeShare = { target_type: 'user', target_id: 'bob', permission: 'read' };
  const smiths: RecipeShare = { target_type: 'group', target_id: 'h1', permission: 'write' };
  const refuse = (status: number) => throwError(() => new HttpErrorResponse({ status }));

  beforeEach(() => {
    vi.resetAllMocks();
    recipes.getRecipeShares.mockReturnValue(of([bob, smiths]));
    users.getMyHouseholds.mockReturnValue(of([{ id: 'h1', name: 'The Smiths' }]));
    users.getUser.mockReturnValue(of({ id: 'bob', display_name: 'Bob Cook' }));
  });

  function open() {
    TestBed.configureTestingModule({
      providers: [
        { provide: RecipeService, useValue: recipes },
        { provide: UserService, useValue: users },
        { provide: MessageService, useValue: { add, clear: vi.fn() } },
        { provide: AuthService, useValue: { user: signal({ sub: 'me' }) } },
      ],
    });
    TestBed.overrideComponent(RecipeShareComponent, { set: { template: '', imports: [] } });
    const fixture = TestBed.createComponent(RecipeShareComponent);
    fixture.componentRef.setInput('recipe', { id: 'r1', name: 'Soup', visibility: 'private' });
    const dialog = fixture.componentInstance;
    dialog['open']();
    return dialog;
  }

  it('names the people and households a recipe is shared with', () => {
    const dialog = open();
    expect(dialog['shares']()?.map(share => dialog['nameOf'](share))).toEqual(['Bob Cook', 'The Smiths']);
  });

  it('can still name them when a lookup fails', () => {
    users.getMyHouseholds.mockReturnValue(refuse(500));
    users.getUser.mockReturnValue(refuse(404));
    const dialog = open();
    expect(dialog['shares']()?.map(share => dialog['nameOf'](share))).toEqual(['Unknown person', 'Another household']);
    expect(dialog['households']()).toBeNull();
  });

  it('says so when the shares cannot be loaded', () => {
    recipes.getRecipeShares.mockReturnValue(refuse(500));
    expect(open()['loadError']()).toBeTruthy();
  });

  it('adds a person at once, and takes them back when that fails', () => {
    const request = new Subject<RecipeShare>();
    users.findUser.mockReturnValue(of({ id: 'carol', display_name: 'Carol' }));
    recipes.upsertRecipeShare.mockReturnValue(request);
    const dialog = open();
    const carol = { target_type: 'user', target_id: 'carol', permission: 'write' };

    dialog['query'] = ' carol ';
    dialog['permission'] = 'write';
    dialog['add']();
    expect(users.findUser).toHaveBeenCalledWith('carol');
    expect(recipes.upsertRecipeShare).toHaveBeenCalledWith('r1', carol);
    expect(dialog['shares']()).toEqual([bob, smiths, carol]);
    expect(dialog['saving']()).toEqual(['user/carol']);

    request.error(new HttpErrorResponse({ status: 500 }));
    expect(dialog['shares']()).toEqual([bob, smiths]);
    expect(dialog['saving']()).toEqual([]);
    expect(add).toHaveBeenCalledWith(expect.objectContaining({ severity: 'error' }));
  });

  it('adds a household', () => {
    recipes.getRecipeShares.mockReturnValue(of([]));
    recipes.upsertRecipeShare.mockReturnValue(of(smiths));
    const dialog = open();
    dialog['targetType'] = 'group';
    dialog['add']();
    expect(dialog['addError']()).toBe('Choose a household.');

    dialog['householdId'] = 'h1';
    dialog['permission'] = 'write';
    dialog['add']();
    expect(dialog['shares']()).toEqual([smiths]);
    expect(dialog['householdId']).toBeNull();
  });

  it.each([
    ['', of({}), 'Enter a username or email address.'],
    ['nobody', refuse(404), 'Nobody has exactly this username or email address.'],
    ['me', of({ id: 'me', display_name: 'Me' }), 'This recipe is already yours.'],
    ['bob', refuse(500), 'The search failed. Try again.'],
  ])('explains why "%s" cannot be added', (query, found, message) => {
    users.findUser.mockReturnValue(found);
    const dialog = open();
    dialog['query'] = query;
    dialog['add']();
    expect(dialog['addError']()).toBe(message);
    expect(recipes.upsertRecipeShare).not.toHaveBeenCalled();
  });

  it('goes back to the old permission when changing it fails', () => {
    recipes.upsertRecipeShare.mockReturnValue(refuse(500));
    const dialog = open();
    dialog['save']({ ...bob, permission: 'write' });
    expect(dialog['shares']()).toEqual([bob, smiths]);
  });

  it('removes a share, and brings it back when that fails', () => {
    recipes.deleteRecipeShare.mockReturnValueOnce(of(null)).mockReturnValueOnce(refuse(500));
    const dialog = open();
    dialog['remove'](smiths);
    expect(recipes.deleteRecipeShare).toHaveBeenCalledWith('r1', 'group', 'h1');
    expect(dialog['shares']()).toEqual([bob]);

    dialog['remove'](bob);
    expect(dialog['shares']()).toEqual([bob]);
  });

  it('changes the visibility, and changes it back when that fails', () => {
    recipes.updateRecipeVisibility.mockReturnValueOnce(of({})).mockReturnValueOnce(refuse(500));
    const dialog = open();
    dialog['setPublic'](true);
    expect(recipes.updateRecipeVisibility).toHaveBeenCalledWith('r1', { visibility: 'public' });
    expect(dialog['isPublic']()).toBe(true);

    dialog['setPublic'](false);
    expect(dialog['isPublic']()).toBe(true);
    expect(add).toHaveBeenCalledTimes(1);
  });
});
