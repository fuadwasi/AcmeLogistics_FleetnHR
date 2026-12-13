# Directory, Company and Document Update

**Project:** Project 3 - Acme Logistics Fleet and HR Letters
**Date:** 2026-12-14
**Trigger:** Reported that companies could not be added, users/drivers/vehicles
could not be edited, employee IDs were missing, and fleet documents had no
attachment or view option.

## 1. What changed

| Request | Change |
|---|---|
| Add a new company | `POST /api/v1/tenants` now takes an optional default language; the Companies screen has a New company modal for platform administrators |
| Edit users | Users screen has a modal form for create and edit: employee ID, name, email, role, temporary password on create, active flag on edit |
| Edit drivers | Drivers screen has a modal form for create and edit: employee ID (driver code), English and Bangla names, phone, email, licence, language, active flag |
| Edit vehicles | Vehicles screen has a modal form for create and edit: registration, make, model, year, active flag |
| Company-wise employee ID | `Users.EmployeeId`, unique per company through a filtered unique index; searchable and shown in the user list and in the edit form. Drivers already carried a company-scoped code, now labelled Employee ID |
| Optional file on a fleet document | `POST /api/v1/documents/upload` accepts the document fields plus an optional file in a multipart form; files are stored with the document |
| View an added document | `GET /api/v1/documents/{id}/file` returns the stored bytes; the Documents screen opens them in an in-app viewer (image or PDF frame) with a download link |
| Role of the fleet manager | Documented below; no fleet entity was introduced |

### Attachment rules

- PDF, JPEG, PNG or WebP.
- 5 MB maximum.
- The attachment is optional; the JSON `POST /api/v1/documents` path is unchanged.
- Upload and file read stay inside the existing policies: fleet roles create,
  all staff read, other tenants get 404 through the query filter.

### Role of the fleet manager

There is no fleet entity in the brief or the model. A company owns vehicles and
drivers directly; the fleet manager is the company role responsible for them:

- create and edit vehicles and drivers;
- record licences, registrations and insurance, including scans;
- create and cancel trip assignments, which the eligibility gate blocks when a
  document is not valid in Dhaka;
- read trips and assignments; they cannot manage users, rules, letters, audit or
  companies.

Employees are **not** tagged to a fleet. Every user, driver and vehicle belongs
to exactly one client company, and the company is the tenancy boundary. A fleet
or depot dimension would be a new entity with its own tables, assignment rules
and tests; it is deliberately out of scope for this assessment.

## 1a. Trips and assignment filtering (2026-12-14)

| Request | Change |
|---|---|
| Create a trip | `POST /api/v1/trips` takes a reference and planned start/end; the Dispatch screen has a New trip modal with Dhaka date-times and a generated reference |
| Show trip details | `GET /api/v1/trips/{id}` returns the trip, its latest assignment, driver and vehicle names and the stored eligibility snapshot; the Trips table has a Details popup |
| Do not offer invalid drivers | `GET /api/v1/dispatch/options` evaluates every active driver's licence and every active vehicle's registration and insurance; the assign lists show only eligible ones and state how many were hidden |
| Correct time display | Planned and checked times are rendered in Asia/Dhaka instead of the raw UTC value |
| Ordering | Trips are listed newest planned start first so a new trip appears at the top |

The assignment endpoint still re-checks eligibility and returns 409
`DOCUMENT_EXPIRED`; the filtered list is a usability guard, not the authority.

### Trip route (2026-12-14)

A trip had no route. Added origin, destination and optional route notes:

- `POST /api/v1/trips` requires origin and destination and accepts route notes;
- `GET /api/v1/trips` and `GET /api/v1/trips/{id}` return the route;
- the New trip modal has Origin, Destination and Route notes fields;
- the trips table has a Route column and the details popup shows a Route block;
- existing trips are backfilled with `Dhaka Depot` to `Chattogram` on startup, and
  the seeded trip carries a route with notes;
- migration `20261213205933_AddTripRoute`.

### Trips screen (2026-12-14)

Trip creation was only reachable inside Dispatch, which only fleet and platform
roles can open, so a company administrator never saw it. Added:

- a **Trips** menu item for every staff role, with a searchable, status-filtered
  trip list and a Details popup on every row;
- New trip on that screen for platform administrators and fleet managers;
  company administrators and HR officers get read-only access;
- `GET /api/v1/trips` and `GET /api/v1/trips/{id}` moved to the staff policy;
  `POST /api/v1/trips`, assignment and options stay fleet-only;
- the app shell is served with `Cache-Control: no-cache` so a stale bundle cannot
  hide new menu items.

## 2. Data model

```text
Users
  EmployeeId nvarchar(40) null
  unique index (TenantId, EmployeeId) filter [EmployeeId] IS NOT NULL

Documents
  FileName    nvarchar(260) null
  ContentType nvarchar(100) null
  FileSize    bigint        null
  FileData    varbinary(max) null
```

Migration: `20261213180223_AddEmployeeIdAndDocumentFiles`.

Existing users receive an employee ID on the next startup through an idempotent
backfill (`EMP-<COMPANY>-<sequence>`); new seed users get one during seeding.

### Viewer fix (2026-12-14)

The first viewer bound the blob URL directly to the iframe. Angular treats an
iframe `src` as a resource URL and raised `NG0904: unsafe value used in a
resource URL context`, so the frame stayed empty even though the API returned the
file. The viewer now marks the object URL with
`DomSanitizer.bypassSecurityTrustResourceUrl` and binds the safe value. The modal
also offers Open and Download links as a fallback when a browser blocks the
inline PDF viewer.

Verified on the live site with the document `w4235345234523`
(`DHAKA-ACME-002`): the iframe source is a `blob:` URL, fetching it returns 200
`application/pdf` and 1,335,048 bytes, and no console or page error is raised.
A Playwright regression test asserts the same behaviour with a mocked PDF.

## 3. Verification

Local gates:

```text
dotnet test   20 unit + 70 API passed (8 new trip tests)
ng test       12 Angular tests passed
playwright    19 access-control, form and trip tests passed
make lint     exit 0
```

Live checks on https://erp.radiowavehub.com (`e2e/live-check5.mjs`, 14/14):

```text
users table shows employee IDs
user created from the modal, listed with its employee ID, edited, deactivated
vehicle edited from the modal and restored
driver created from the modal and edited
document saved with an attachment, row shows View
attachment opens in the document viewer
company created and listed
company administrator still blocked from companies
```

API tests cover duplicate employee IDs (409), employee ID updates, upload and
byte-for-byte download, unsupported attachment type (422), company creation by a
platform administrator and refusal for a company administrator, a driver edit,
trip creation, duplicate references, invalid date ranges, trip detail after
assignment, and options hiding drivers with an expired licence and vehicles with
an expired registration.

Live checks on the hosted site (`e2e/live-check7.mjs`, 12/12): 36 drivers and 16
vehicles hidden as ineligible, eligible-only pickers, trip creation, Dhaka time
display, assignment, and the detail popup showing driver, vehicle and the
eligibility snapshot.
