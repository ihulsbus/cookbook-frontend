import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { MessageService } from 'primeng/api';
import { AuthService } from '../../lib/auth/auth.service';
import { ThemeService } from '../../lib/theme.service';
import { HouseholdsComponent } from '../../components/households/households.component';
import { ProfileComponent } from './profile.component';

describe('ProfileComponent', () => {
  it.each([
    [true, 'Administrator'],
    [false, 'Member'],
  ])('names the role in words (admin: %s)', (admin, role) => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        { provide: AuthService, useValue: { user: signal({ name: 'Alice', groups: ['cookbook-admin'] }), isAdmin: signal(admin) } },
        { provide: MessageService, useValue: {} },
        { provide: ThemeService, useValue: { theme: signal('system') } },
      ],
    });
    TestBed.overrideComponent(HouseholdsComponent, { set: { template: '', imports: [] } });
    const fixture = TestBed.createComponent(ProfileComponent);
    TestBed.tick();
    fixture.detectChanges();
    const text = (fixture.nativeElement as HTMLElement).textContent;
    expect(text).toContain(role);
    expect(text).not.toContain('cookbook-admin');
  });
});
