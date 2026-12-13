import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, provideRouter } from '@angular/router';
import { Screen } from './screen';

const titles: [string, string, string][] = [
  ['Sign in', 'FR-AUTH-06', 'All staff roles'],
  ['Users', 'FR-CON-03', 'Company administrator'],
  ['Vehicles', 'FR-CON-04', 'Fleet manager'],
  ['Drivers', 'FR-CON-05', 'Fleet manager and HR'],
  ['Documents', 'FR-CON-06', 'Fleet manager'],
  ['Dispatch', 'FR-CON-07', 'Fleet manager'],
  ['Rules', 'FR-CON-08', 'HR officer'],
  ['Dry run', 'FR-CON-09', 'HR officer'],
  ['Letters', 'FR-CON-10', 'HR officer'],
  ['Dashboard', 'FR-CON-11', 'Fleet manager and HR'],
];

describe('Screen', () => {
  for (const [title, requirement, role] of titles) {
    it(`renders ${title}`, async () => {
      TestBed.resetTestingModule();
      await TestBed.configureTestingModule({
        imports: [Screen],
        providers: [
          provideRouter([]),
          {
            provide: ActivatedRoute,
            useValue: {
              snapshot: { data: { title, requirement, role } },
            },
          },
        ],
      }).compileComponents();

      const fixture = TestBed.createComponent(Screen);
      fixture.detectChanges();
      const text = fixture.nativeElement.textContent;
      expect(text).toContain(title);
      expect(text).toContain(requirement);
    });
  }
});
