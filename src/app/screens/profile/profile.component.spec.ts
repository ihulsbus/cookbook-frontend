import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { AuthService } from '../../lib/auth/auth.service';
import { ThemeService } from '../../lib/theme.service';
import { ProfileComponent } from './profile.component';

describe('ProfileComponent', () => {
  it('lists each group once, without the IDs of households', () => {
    const groups = ['cookbook-user', '68a350e5-7dba-4f66-8dfa-a63a19828d51', 'cookbook-user', 'The Smiths'];
    TestBed.configureTestingModule({ providers: [{ provide: AuthService, useValue: { user: signal({ groups }) } }, { provide: ThemeService, useValue: {} }] });
    TestBed.overrideComponent(ProfileComponent, { set: { template: '', imports: [] } });
    expect(TestBed.createComponent(ProfileComponent).componentInstance['groups']()).toBe('cookbook-user, The Smiths');
  });
});
