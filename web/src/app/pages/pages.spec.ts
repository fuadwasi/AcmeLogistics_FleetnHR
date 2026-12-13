import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { Component, Type } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { App } from '../app';
import { AuthService } from '../core/auth.service';
import { AuditPage } from './audit';
import { DashboardPage } from './dashboard';
import { DispatchPage } from './dispatch';
import { DocumentsPage } from './documents';
import { DriversPage } from './drivers';
import { DryRunPage } from './dry-run';
import { ForbiddenPage } from './forbidden';
import { LettersPage } from './letters';
import { NoAccessPage } from './no-access';
import { RulesPage } from './rules';
import { SignInPage } from './sign-in';
import { TemplatesPage } from './templates';
import { TenantsPage } from './tenants';
import { TripsPage } from './trips';
import { UsersPage } from './users';
import { VehiclesPage } from './vehicles';

@Component({ selector: 'app-blank', template: '' })
class BlankComponent {}

interface UsersApi {
  openAdd(): void;
  formOpen(): boolean;
  form: {
    employeeId: string;
    name: string;
    email: string;
    role: string;
    password: string;
    isActive: boolean;
  };
  save(): Promise<void>;
  rows(): { id: string }[];
  openEdit(row: { id: string }): void;
  toggle(row: { id: string }): Promise<void>;
  search(): void;
  go(step: number): void;
  roleLabel(role: string): string;
}

interface TenantsApi {
  openAdd(): void;
  formOpen(): boolean;
  form: { code: string; name: string; defaultLanguage: string };
  create(): Promise<void>;
}

interface TemplatesApi {
  openForm(): void;
  form: { code: string; language: string; subjectTemplate: string; bodyTemplate: string };
  create(): Promise<void>;
  rows(): { id: string; isApproved: boolean }[];
  approve(row: { id: string }): Promise<void>;
}

interface VehiclesApi {
  openAdd(): void;
  formOpen(): boolean;
  form: { registration: string; make: string; model: string; year: number; isActive: boolean };
  save(): Promise<void>;
  rows(): { id: string }[];
  openEdit(row: { id: string }): void;
  search(): void;
  go(step: number): void;
}

interface TripsApi {
  openForm(): void;
  formOpen(): boolean;
  form: {
    reference: string;
    origin: string;
    destination: string;
    notes: string;
    start: string;
    end: string;
  };
  create(): Promise<void>;
  openDetail(trip: { id: string }): Promise<void>;
  detail(): { reference: string } | null;
  query: string;
  status: string;
  visible(): unknown[];
}

interface DocumentsApi {
  openAdd(): void;
  form: {
    documentType: string;
    driverId: string;
    vehicleId: string;
    number: string;
    issueDate: string;
    expiryDate: string;
  };
  create(): Promise<void>;
  pickFile(event: unknown): void;
  view(row: { id: string; fileName: string; contentType: string }): Promise<void>;
  viewer(): unknown;
  closeViewer(): void;
  owner(row: { owner: string }): string;
  search(): void;
  go(step: number): void;
}

interface LettersApi {
  rows(): { id: string }[];
  open(row: { id: string }): Promise<void>;
  detail(): unknown;
  print(): Promise<void>;
  printView(): unknown;
  closePrint(): void;
  resend(): Promise<void>;
}

interface RulesApi {
  rows(): { id: string; status: string }[];
  openAdd(): void;
  form: { templateCode: string; offsetDays: number };
  save(): Promise<void>;
  openEdit(row: { id: string }): void;
  validate(row: { id: string }): Promise<void>;
  publish(row: { id: string }): Promise<void>;
  run(row: { id: string }): Promise<void>;
  newVersion(row: { id: string }): Promise<void>;
  openVersions(row: { id: string }): Promise<void>;
  disableTarget: { set(row: { id: string }): void };
  disableReason: string;
  confirmDisable(): Promise<void>;
  openWarning(): void;
  warningForm: { driverId: string; reason: string };
  createWarning(): Promise<void>;
  templateCodes(): string[];
}

interface DispatchApi {
  form: { tripId: string; driverId: string; vehicleId: string };
  assign(): Promise<void>;
  openDetail(trip: { id: string }): Promise<void>;
  detail(): { reference: string } | null;
  assignments(): { id: string }[];
  cancel(row: { id: string }): Promise<void>;
  trips(): { id: string }[];
  route(trip: { id: string }): string;
}

interface DryRunApi {
  ruleId: string;
  run(): Promise<void>;
  result(): { summary: { wouldSend: number } };
}

interface AuditApi {
  go(step: number): void;
  rows(): unknown[];
}

const paged = (items: unknown[] = []) => ({ items, page: 1, pageSize: 100, total: items.length });

function bodyFor(url: string): object {
  if (url.includes('/dashboard/summary')) {
    return {
      expiringDocuments: [
        {
          id: 'd1',
          documentType: 'licence',
          number: 'L1',
          owner: 'Karim',
          expiryDate: '2026-12-20',
          status: 'expiring',
        },
      ],
      pendingLetters: [
        {
          id: 'l1',
          subject: 'Pending',
          language: 'en',
          status: 'queued',
          issuedAtUtc: '2026-12-14T00:00:00Z',
        },
      ],
      deadLetters: [
        {
          id: 'l2',
          subject: 'Dead',
          language: 'bn',
          status: 'dead_letter',
          issuedAtUtc: '2026-12-13T00:00:00Z',
        },
      ],
      counts: { expiringDocuments: 1, pendingLetters: 1, deadLetters: 1 },
    };
  }

  if (url.endsWith('/tenants') || url.includes('/versions')) {
    return [];
  }

  if (url.includes('/api/v1/users')) {
    return paged([
      {
        id: 'u1',
        name: 'User',
        email: 'u@acme.example',
        role: 'company_admin',
        employeeId: 'EMP-1',
        isActive: true,
        createdAtUtc: '',
      },
    ]);
  }

  if (url.includes('/templates')) {
    return paged([
      {
        id: 't1',
        code: 'LICENCE_WARNING',
        language: 'en',
        version: 1,
        isApproved: true,
        approvedAtUtc: null,
      },
      {
        id: 't2',
        code: 'LICENCE_WARNING',
        language: 'bn',
        version: 1,
        isApproved: false,
        approvedAtUtc: null,
      },
    ]);
  }

  if (url.includes('/rules')) {
    return paged([
      {
        id: 'r1',
        ruleKey: 'k1',
        version: 1,
        name: 'Rule one',
        eventType: 'licence_expiry',
        documentType: 'licence',
        direction: 'before',
        offsetDays: 14,
        coolDownDays: 30,
        templateCode: 'LICENCE_WARNING',
        recipientRoles: 'driver',
        status: 'draft',
        publishedAtUtc: null,
        disabledAtUtc: null,
      },
      {
        id: 'r2',
        ruleKey: 'k2',
        version: 1,
        name: 'Rule two',
        eventType: 'licence_expiry',
        documentType: 'licence',
        direction: 'before',
        offsetDays: 14,
        coolDownDays: 30,
        templateCode: 'LICENCE_WARNING',
        recipientRoles: 'driver',
        status: 'published',
        publishedAtUtc: '2026-12-13T00:00:00Z',
        disabledAtUtc: null,
      },
    ]);
  }

  if (url.includes('/warnings')) {
    return paged([
      {
        id: 'w1',
        driverId: 'd1',
        driverName: 'Karim',
        driverCode: 'D-1',
        reason: 'Late',
        createdAtUtc: '2026-12-14T00:00:00Z',
      },
    ]);
  }

  if (/\/api\/v1\/letters\/[0-9a-z-]+$/.test(url)) {
    return {
      letter: {
        id: 'l1',
        driverId: 'd1',
        eventType: 'licence_expiry',
        subjectReference: 'ref',
        language: 'en',
        subject: 'Letter',
        body: 'Body',
        status: 'queued',
        issuedAtUtc: '2026-12-14T00:00:00Z',
        ruleId: 'r2',
      },
      attempts: [],
    };
  }

  if (url.includes('/letters')) {
    return paged([
      {
        id: 'l1',
        driverId: 'd1',
        eventType: 'licence_expiry',
        subjectReference: 'ref',
        language: 'en',
        subject: 'Letter',
        status: 'queued',
        issuedAtUtc: '2026-12-14T00:00:00Z',
      },
    ]);
  }

  if (url.includes('/drivers')) {
    return paged([
      {
        id: 'd1',
        code: 'D-1',
        nameEn: 'Karim',
        nameBn: 'করিম',
        phone: '1',
        email: 'k@acme.example',
        licenceNumber: 'LIC-1',
        preferredLanguage: 'bn',
        isActive: true,
        licenceStatus: 'valid',
      },
    ]);
  }

  if (url.includes('/vehicles')) {
    return paged([
      { id: 'v1', registration: 'DHAKA-1', make: 'Volvo', model: 'FH', year: 2024, isActive: true },
    ]);
  }

  if (url.includes('/documents')) {
    return paged([
      {
        id: 'doc1',
        driverId: 'd1',
        vehicleId: null,
        documentType: 'licence',
        number: 'L1',
        issueDate: '2026-01-01',
        expiryDate: '2027-01-01',
        isActive: true,
        status: 'valid',
        owner: 'Karim',
        fileName: 'scan.pdf',
        contentType: 'application/pdf',
        fileSize: 10,
        hasFile: true,
      },
    ]);
  }

  if (url.includes('/dispatch/options')) {
    return {
      drivers: [
        {
          id: 'd1',
          nameEn: 'Karim',
          nameBn: 'করিম',
          code: 'D-1',
          licenceStatus: 'valid',
          eligible: true,
          reason: null,
        },
        {
          id: 'd2',
          nameEn: 'Bad',
          nameBn: 'খারাপ',
          code: 'D-2',
          licenceStatus: 'expired',
          eligible: false,
          reason: 'Licence expired',
        },
      ],
      vehicles: [
        {
          id: 'v1',
          registration: 'DHAKA-1',
          registrationStatus: 'valid',
          insuranceStatus: 'valid',
          eligible: true,
          reason: null,
        },
      ],
      driversHidden: 1,
      vehiclesHidden: 0,
    };
  }

  if (url.includes('/trips/t1')) {
    return {
      id: 't1',
      reference: 'TRIP-1',
      origin: 'Dhaka',
      destination: 'Chattogram',
      routeNotes: 'Via Cumilla',
      status: 'assigned',
      plannedStartUtc: '2026-12-14T04:00:00Z',
      plannedEndUtc: '2026-12-14T08:00:00Z',
      startedAtUtc: null,
      completedAtUtc: null,
      assignment: {
        id: 'a1',
        status: 'active',
        checkedAtUtc: '2026-12-14T04:00:00Z',
        driverId: 'd1',
        driverName: 'Karim',
        driverCode: 'D-1',
        vehicleId: 'v1',
        vehicleRegistration: 'DHAKA-1',
        eligibility: {
          isEligible: true,
          checkedAtDhaka: '2026-12-14',
          documents: [{ type: 'licence', status: 'valid', expiryDate: '2027-01-01', reason: null }],
        },
      },
    };
  }

  if (url.includes('/trips')) {
    return paged([
      {
        id: 't1',
        reference: 'TRIP-1',
        origin: 'Dhaka',
        destination: 'Chattogram',
        status: 'planned',
        plannedStartUtc: '2026-12-14T04:00:00Z',
        plannedEndUtc: '2026-12-14T08:00:00Z',
        startedAtUtc: null,
        completedAtUtc: null,
      },
    ]);
  }

  if (url.includes('/assignments')) {
    return paged([
      {
        id: 'a1',
        tripId: 't1',
        driverId: 'd1',
        vehicleId: 'v1',
        status: 'active',
        checkedAtUtc: '2026-12-14T04:00:00Z',
        eligibilitySnapshot: '{}',
      },
    ]);
  }

  if (url.includes('/audit')) {
    return paged([
      {
        id: 'au1',
        actorId: null,
        entity: 'User',
        entityId: 'x',
        action: 'create',
        occurredUtc: '2026-12-14T00:00:00Z',
      },
    ]);
  }

  return paged();
}

async function settle(
  http: HttpTestingController,
  fixture: { detectChanges: () => void; whenStable: () => Promise<unknown> },
) {
  for (let round = 0; round < 8; round++) {
    await fixture.whenStable();
    const pending = http.match(() => true);
    if (pending.length === 0) {
      await new Promise((resolve) => setTimeout(resolve, 0));
      const again = http.match(() => true);
      if (again.length === 0) return;
      for (const request of again) request.flush(bodyFor(request.request.url));
      fixture.detectChanges();
      continue;
    }
    for (const request of pending) request.flush(bodyFor(request.request.url));
    fixture.detectChanges();
  }
}

function setup<T>(component: Type<T>, providers: unknown[] = []) {
  return TestBed.configureTestingModule({
    imports: [component],
    providers: [
      provideRouter([{ path: '**', component: BlankComponent }]),
      provideHttpClient(),
      provideHttpClientTesting(),
      ...providers,
    ],
  }).compileComponents();
}

describe('pages', () => {
  beforeEach(() => {
    sessionStorage.clear();
    (URL as unknown as { createObjectURL: () => string }).createObjectURL = () => 'blob:test';
    (URL as unknown as { revokeObjectURL: () => void }).revokeObjectURL = () => undefined;
  });

  afterEach(() => TestBed.resetTestingModule());

  const simplePages: [string, Type<unknown>][] = [
    ['audit', AuditPage],
    ['dashboard', DashboardPage],
    ['dispatch', DispatchPage],
    ['documents', DocumentsPage],
    ['drivers', DriversPage],
    ['dry-run', DryRunPage],
    ['forbidden', ForbiddenPage],
    ['letters', LettersPage],
    ['no-access', NoAccessPage],
    ['rules', RulesPage],
    ['templates', TemplatesPage],
    ['tenants', TenantsPage],
    ['trips', TripsPage],
    ['users', UsersPage],
    ['vehicles', VehiclesPage],
  ];

  for (const [name, page] of simplePages) {
    it(`renders ${name}`, async () => {
      await setup(page);
      const fixture = TestBed.createComponent(page);
      const http = TestBed.inject(HttpTestingController);
      fixture.detectChanges();
      await settle(http, fixture);
      expect(fixture.componentInstance).toBeTruthy();
      http.verify();
    });
  }

  it('renders the app shell signed out and signed in', async () => {
    await setup(App);
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelectorAll('nav a').length).toBe(0);

    const auth = TestBed.inject(AuthService);
    (auth as unknown as { userSignal: { set: (value: unknown) => void } }).userSignal.set({
      id: 'u1',
      name: 'Company Admin',
      email: 'c@acme.example',
      role: 'company_admin',
      isActive: true,
    });
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelectorAll('nav a').length).toBeGreaterThan(0);
    auth.logout();
  });

  it('signs in and signs out through the sign-in page', async () => {
    await setup(SignInPage, [
      {
        provide: ActivatedRoute,
        useValue: { snapshot: { queryParamMap: convertToParamMap({}) } },
      },
    ]);
    const fixture = TestBed.createComponent(SignInPage);
    const page = fixture.componentInstance as unknown as {
      tenantCode: string;
      email: string;
      password: string;
      submit: () => Promise<void>;
      error: () => string;
    };
    const http = TestBed.inject(HttpTestingController);
    fixture.detectChanges();

    page.tenantCode = 'ACME';
    page.email = 'company@acme.example';
    page.password = 'Company@12345';
    const done = page.submit();
    const login = http.expectOne('/api/v1/auth/login');
    login.flush({
      accessToken: 'token',
      refreshToken: 'refresh',
      expiresIn: 900,
      user: {
        id: 'u1',
        name: 'Admin',
        email: 'company@acme.example',
        role: 'company_admin',
        isActive: true,
      },
    });
    await done;
    expect(TestBed.inject(AuthService).isAuthenticated()).toBe(true);

    page.password = 'wrong';
    const failed = page.submit();
    http
      .expectOne('/api/v1/auth/login')
      .flush({ title: 'UNAUTHENTICATED' }, { status: 401, statusText: 'Unauthorized' });
    await failed;
    expect(page.error()).toContain('incorrect');
    TestBed.inject(AuthService).logout();
  });
});

async function resolveAction(
  action: Promise<void>,
  http: HttpTestingController,
  fixture: { detectChanges: () => void },
) {
  let done = false;
  action.then(
    () => (done = true),
    () => (done = true),
  );

  for (let i = 0; i < 40 && !done; i++) {
    await new Promise((resolve) => setTimeout(resolve, 0));
    const pending = http.match(() => true);
    for (const request of pending) {
      request.flush(bodyFor(request.request.url));
    }
    fixture.detectChanges();
  }

  await action;
}

describe('page actions', () => {
  beforeEach(() => {
    sessionStorage.clear();
    (URL as unknown as { createObjectURL: () => string }).createObjectURL = () => 'blob:test';
    (URL as unknown as { revokeObjectURL: () => void }).revokeObjectURL = () => undefined;
  });

  afterEach(() => TestBed.resetTestingModule());

  it('users page creates, edits, toggles and pages', async () => {
    await setup(UsersPage);
    const fixture = TestBed.createComponent(UsersPage);
    const http = TestBed.inject(HttpTestingController);
    fixture.detectChanges();
    await settle(http, fixture);
    const page = fixture.componentInstance as unknown as UsersApi;

    page.openAdd();
    expect(page.formOpen()).toBe(true);
    page.form = {
      employeeId: 'EMP-9',
      name: 'New',
      email: 'n@acme.example',
      role: 'fleet_manager',
      password: 'Test@12345',
      isActive: true,
    };
    await resolveAction(page.save(), http, fixture);

    const row = page.rows()[0];
    page.openEdit(row);
    page.form.name = 'Renamed';
    await resolveAction(page.save(), http, fixture);

    await resolveAction(page.toggle(row), http, fixture);

    page.search();
    await settle(http, fixture);
    page.go(1);
    await settle(http, fixture);
    expect(page.roleLabel('company_admin')).toContain('Company');
  });

  it('tenants and templates pages create and approve', async () => {
    await setup(TenantsPage);
    const tenants = TestBed.createComponent(TenantsPage);
    const http = TestBed.inject(HttpTestingController);
    tenants.detectChanges();
    await settle(http, tenants);
    const tenantPage = tenants.componentInstance as unknown as TenantsApi;
    tenantPage.openAdd();
    tenantPage.form = { code: 'EAST', name: 'East', defaultLanguage: 'bn' };
    await resolveAction(tenantPage.create(), http, tenants);
    expect(tenantPage.formOpen()).toBe(false);

    TestBed.resetTestingModule();
    await setup(TemplatesPage);
    const templates = TestBed.createComponent(TemplatesPage);
    const http2 = TestBed.inject(HttpTestingController);
    templates.detectChanges();
    await settle(http2, templates);
    const templatePage = templates.componentInstance as unknown as TemplatesApi;
    templatePage.openForm();
    templatePage.form = { code: 'CODE', language: 'en', subjectTemplate: 'S', bodyTemplate: 'B' };
    await resolveAction(templatePage.create(), http2, templates);
    const template = templatePage.rows().find((row: { isApproved: boolean }) => !row.isApproved)!;
    await resolveAction(templatePage.approve(template), http2, templates);
    expect(templatePage.rows().length).toBeGreaterThan(0);
  });

  it('vehicles page creates, edits, toggles and searches', async () => {
    await setup(VehiclesPage);
    const fixture = TestBed.createComponent(VehiclesPage);
    const http = TestBed.inject(HttpTestingController);
    fixture.detectChanges();
    await settle(http, fixture);
    const page = fixture.componentInstance as unknown as VehiclesApi;

    page.openAdd();
    page.form = { registration: 'NEW-1', make: 'Volvo', model: 'FH', year: 2024, isActive: true };
    await resolveAction(page.save(), http, fixture);

    const row = page.rows()[0];
    page.openEdit(row);
    page.form.make = 'Scania';
    await resolveAction(page.save(), http, fixture);

    page.search();
    await settle(http, fixture);
    page.go(1);
    await settle(http, fixture);
    expect(page.formOpen()).toBe(false);
  });

  it('trips page creates and opens details', async () => {
    await setup(TripsPage);
    const fixture = TestBed.createComponent(TripsPage);
    const http = TestBed.inject(HttpTestingController);
    fixture.detectChanges();
    await settle(http, fixture);
    const page = fixture.componentInstance as unknown as TripsApi;

    page.openForm();
    expect(page.formOpen()).toBe(true);
    page.form = {
      reference: 'TRIP-X',
      origin: 'Dhaka',
      destination: 'Chattogram',
      notes: '',
      start: '2026-12-14T10:00',
      end: '2026-12-14T12:00',
    };
    await resolveAction(page.create(), http, fixture);

    await resolveAction(page.openDetail({ id: 't1' }), http, fixture);
    expect(page.detail()?.reference).toBe('TRIP-1');
    page.query = 'TRIP';
    page.status = 'planned';
    expect(page.visible().length).toBe(1);
  });

  it('documents page creates, uploads and views a file', async () => {
    await setup(DocumentsPage);
    const fixture = TestBed.createComponent(DocumentsPage);
    const http = TestBed.inject(HttpTestingController);
    fixture.detectChanges();
    await settle(http, fixture);
    const page = fixture.componentInstance as unknown as DocumentsApi;

    page.openAdd();
    page.form = {
      documentType: 'licence',
      driverId: 'd1',
      vehicleId: '',
      number: 'L9',
      issueDate: '2026-01-01',
      expiryDate: '2027-01-01',
    };
    await resolveAction(page.create(), http, fixture);

    page.openAdd();
    page.pickFile({
      target: { files: [new File(['x'], 'scan.pdf', { type: 'application/pdf' })] },
    });
    page.form = {
      documentType: 'licence',
      driverId: 'd1',
      vehicleId: '',
      number: 'L10',
      issueDate: '2026-01-01',
      expiryDate: '2027-01-01',
    };
    await resolveAction(page.create(), http, fixture);

    const view = page.view({ id: 'doc1', fileName: 'scan.pdf', contentType: 'application/pdf' });
    await new Promise((resolve) => setTimeout(resolve, 0));
    http
      .expectOne('/api/v1/documents/doc1/file')
      .flush(new Blob(['x'], { type: 'application/pdf' }));
    await view;
    expect(page.viewer()).toBeTruthy();
    page.closeViewer();
    expect(page.viewer()).toBeNull();
    expect(page.owner({ owner: 'Karim' })).toBe('Karim');
    page.search();
    await settle(http, fixture);
    page.go(1);
    await settle(http, fixture);
  });

  it('letters page opens, prints and resends', async () => {
    await setup(LettersPage);
    const fixture = TestBed.createComponent(LettersPage);
    const http = TestBed.inject(HttpTestingController);
    fixture.detectChanges();
    await settle(http, fixture);
    const page = fixture.componentInstance as unknown as LettersApi;

    const row = page.rows()[0];
    await resolveAction(page.open(row), http, fixture);
    expect(page.detail()).toBeTruthy();

    const printed = page.print();
    await new Promise((resolve) => setTimeout(resolve, 0));
    http
      .expectOne(`/api/v1/letters/${row.id}/print`)
      .flush(new Blob(['<html></html>'], { type: 'text/html' }));
    await printed;
    expect(page.printView()).toBeTruthy();
    page.closePrint();
    expect(page.printView()).toBeNull();

    await resolveAction(page.resend(), http, fixture);
  });

  it('rules page edits, validates, runs, versions, disables and records a warning', async () => {
    await setup(RulesPage);
    const fixture = TestBed.createComponent(RulesPage);
    const http = TestBed.inject(HttpTestingController);
    fixture.detectChanges();
    await settle(http, fixture);
    const page = fixture.componentInstance as unknown as RulesApi;
    const draft = page.rows().find((row: { status: string }) => row.status === 'draft')!;
    const live = page.rows().find((row: { status: string }) => row.status === 'published')!;

    page.openAdd();
    page.form.templateCode = 'LICENCE_WARNING';
    await resolveAction(page.save(), http, fixture);

    page.openEdit(draft);
    page.form.offsetDays = 21;
    await resolveAction(page.save(), http, fixture);

    await resolveAction(page.validate(draft), http, fixture);
    await resolveAction(page.publish(draft), http, fixture);
    await resolveAction(page.run(live), http, fixture);
    await resolveAction(page.newVersion(live), http, fixture);

    const versions = page.openVersions(live);
    await new Promise((resolve) => setTimeout(resolve, 0));
    http.expectOne(`/api/v1/rules/${live.id}/versions`).flush([]);
    await versions;

    page.disableTarget.set(live);
    page.disableReason = 'Policy';
    await resolveAction(page.confirmDisable(), http, fixture);

    page.openWarning();
    page.warningForm = { driverId: 'd1', reason: 'Late' };
    await resolveAction(page.createWarning(), http, fixture);
    expect(page.templateCodes()).toContain('LICENCE_WARNING');
  });

  it('dispatch page assigns, opens details and cancels', async () => {
    await setup(DispatchPage);
    const fixture = TestBed.createComponent(DispatchPage);
    const http = TestBed.inject(HttpTestingController);
    fixture.detectChanges();
    await settle(http, fixture);
    const page = fixture.componentInstance as unknown as DispatchApi;

    page.form = { tripId: 't1', driverId: 'd1', vehicleId: 'v1' };
    await resolveAction(page.assign(), http, fixture);

    await resolveAction(page.openDetail({ id: 't1' }), http, fixture);
    expect(page.detail()?.reference).toBe('TRIP-1');

    const assignment = page.assignments()[0];
    await resolveAction(page.cancel(assignment), http, fixture);
    expect(page.route(page.trips()[0])).toContain('Dhaka');
  });

  it('dry run page runs a rule', async () => {
    await setup(DryRunPage);
    const fixture = TestBed.createComponent(DryRunPage);
    const http = TestBed.inject(HttpTestingController);
    fixture.detectChanges();
    await settle(http, fixture);
    const page = fixture.componentInstance as unknown as DryRunApi;

    page.ruleId = 'r2';
    const done = page.run();
    await new Promise((resolve) => setTimeout(resolve, 0));
    http.expectOne('/api/v1/rules/r2/dry-run').flush({
      rule: 'Rule two',
      from: '2026-12-14',
      to: '2027-02-12',
      candidates: [],
      summary: { wouldSend: 0, suppressed: 0, skipped: 0 },
    });
    await done;
    expect(page.result().summary.wouldSend).toBe(0);
  });

  it('audit page pages through entries', async () => {
    await setup(AuditPage);
    const fixture = TestBed.createComponent(AuditPage);
    const http = TestBed.inject(HttpTestingController);
    fixture.detectChanges();
    await settle(http, fixture);
    const page = fixture.componentInstance as unknown as AuditApi;
    page.go(1);
    await settle(http, fixture);
    expect(page.rows().length).toBeGreaterThan(0);
  });
});
