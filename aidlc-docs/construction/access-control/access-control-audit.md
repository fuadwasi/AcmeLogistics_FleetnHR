# Access Control and Console Audit

**Project:** Project 3 - Acme Logistics Fleet and HR Letters
**Date:** 2026-12-13
**Trigger:** Reported that guests see data without signing in, that users can see
options outside their permissions, and that the UI has a large number of bugs.

## 1. Findings

### Console (UI)

| ID | Severity | Finding | Evidence |
|---|---|---|---|
| UI-01 | Critical | Every console route renders the same hard-coded sample data. No screen calls the API, so guests see names, plates and letters without signing in, and real data is never shown. | `web/src/app/screen.ts` held fixed tables for all ten routes |
| UI-02 | Critical | No sign-in exists. The sign-in form inputs are inert; there is no auth service, token handling or refresh. | `screen.ts` sign-in case; no `HttpClient` anywhere in `web/src` |
| UI-03 | Critical | No route guards. Any route is reachable by URL, signed in or not. | `app.routes.ts` mapped every path with no `canActivate` |
| UI-04 | High | Navigation shows all ten links to every visitor, including guests, and never filters by role. | `app.ts` fixed `nav` array |
| UI-05 | High | No 401, 403 or 422 handling. Expired tokens, forbidden calls and validation failures have no user-visible outcome. | no interceptor or error mapping in `web/src` |
| UI-06 | High | No loading, empty or error states; every screen always looked populated. | static markup only |
| UI-07 | Medium | The sign-in screen advertised seeded credentials and a role cheat sheet to guests. | `screen.ts` sign-in card |
| UI-08 | Medium | Buttons and search inputs on dispatch, rules, dry run, letters and documents did nothing. | static markup only |
| UI-09 | Medium | No pagination or search wiring although the API supports both. | static tables |
| UI-10 | Medium | Dashboard counts, dead letters and dry-run numbers were invented. | `screen.ts` dashboard case |

### API and access control

| ID | Severity | Finding | Evidence |
|---|---|---|---|
| AC-01 | Critical | Privilege escalation: a company administrator could create a new user, or promote themselves or another user, to `platform_admin`. That role unlocks `PlatformAdmin` and is accepted by every staff policy. | `IdentityEndpoints.CreateUser`/`UpdateUser` accepted any `Roles.All` value without checking the caller |
| AC-02 | High | Company administrators could list, read, update and deactivate `platform_admin` accounts in their tenant, exposing and disabling the platform account. | `ListUsers`/`GetUser`/`UpdateUser`/`DeactivateUser` had no target-role check |
| AC-03 | High | Several update endpoints dereferenced nullable JSON fields, so a missing field produced a 500 instead of a 422: `UpdateVehicle.Registration.Trim()`, `UpdateDriver.Code.Trim()`, `CreateUser.Name.Trim()`, `CreateDocument.Number.Trim()`. | code inspection |
| AC-04 | Medium | Vehicle, driver and document writes accepted empty required fields on update. | `UpdateVehicle`, `UpdateDriver` |
| AC-05 | Medium | Rule creation accepted null names, event types, document types, directions, template codes and recipient lists, which reached non-nullable columns. | `CreateRule`/`UpdateRule` |
| AC-06 | Low | CORS allowed only two localhost origins; a console served from another host could not call the API. | `Program.cs` fixed origin list |
| AC-07 | Low | No test asserted that a role is refused on an endpoint outside its policy, or that a company administrator cannot grant the platform role. | `tests/api` coverage |

Data isolation itself was sound: query filters scope every tenant entity, and
cross-tenant reads return 404. The gap was role assignment and the console.

## 2. Fix plan

1. **API roles** - allow only a platform administrator to grant or modify
   `platform_admin`; hide platform accounts from company administrators; return
   403 for a role the caller may not grant and 404 for a target they may not see.
2. **API input** - validate required fields before dereferencing them on every
   create and update endpoint, so bad input returns the 422 field map.
3. **Console auth** - add an auth service with in-memory plus session-storage
   tokens, a bearer interceptor with single-flight refresh, and sign-out.
4. **Console guards** - authentication guard on every screen and a role guard per
   route, with a 403 page instead of a silent redirect.
5. **Console navigation** - build the menu from the signed-in role, so no role
   ever sees a link it cannot use.
6. **Console screens** - replace all mock data with real API calls, loading and
   empty states, error banners and role-aware actions.
7. **Tests** - API tests for role escalation, hidden platform accounts and 422 on
   null input; Playwright tests for guest redirect, role-aware navigation, sign-in
   failure and role-specific screens.
8. **Deploy** - rebuild, redeploy and verify on the live host.

## 3. Role matrix used by both layers

| Area | platform_admin | company_admin | fleet_manager | hr_officer | driver |
|---|---|---|---|---|---|
| Dashboard | yes | yes | yes | yes | no console |
| Users | yes | yes | no | no | no |
| Tenants | yes | no | no | no | no |
| Vehicles | yes | no | yes | no | no |
| Drivers | yes | read | yes | read | no |
| Documents | yes | read | yes | read | no |
| Dispatch and assignments | yes | no | yes | no | no |
| Rules and templates | yes | no | no | yes | no |
| Dry run | yes | no | no | yes | no |
| Letters | yes | no | no | yes | no |
| Audit | yes | yes | no | no | no |

The console hides every route and action outside the caller's column; the API
enforces the same rules independently.


## 4. Fixes applied

| ID | Fix |
|---|---|
| UI-01 | Deleted the static `screen.ts`; every route is now a component that calls the API and renders the response. |
| UI-02 | Added `AuthService` with sign-in, session restore, single-flight refresh and sign-out; tokens live in memory and session storage, never in a tracked file. |
| UI-03 | `authGuard` on every private route; unauthenticated deep links redirect to `/sign-in` with `returnUrl`. |
| UI-04 | `navFor(role)` builds the menu from the role; guests and drivers get no navigation. |
| UI-05 | `authInterceptor` attaches the bearer token, refreshes once on 401 and otherwise clears the session; `describeError` maps 401/403/404/409/422. |
| UI-06 | Every screen has loading, empty and error states. |
| UI-07 | The sign-in page no longer lists accounts or passwords. |
| UI-08 | Buttons and filters are wired: create user/vehicle/driver/document/rule, validate, publish, disable, assign, cancel, dry run, resend. |
| UI-09 | Search and paging wired on users, vehicles, drivers, documents and audit. |
| UI-10 | Dashboard counts come from the API and only call endpoints the role may use. |
| AC-01 | Role assignment is checked against the caller: only a platform administrator may grant or modify `platform_admin`. A company administrator attempt returns 403 `ROLE_NOT_GRANTABLE`. |
| AC-02 | Platform accounts are hidden from company administrators: excluded from the list and 404 by id. |
| AC-03 | Required-field validation runs before any dereference, so null bodies return the 422 field map. |
| AC-04 | Vehicle and driver updates validate registration, make, model, year, code, names, licence and language. |
| AC-05 | Rule create and update validate name, event, document type, direction, template code and recipients. |
| AC-06 | CORS remains localhost for development; production is same-origin through nginx, so no change was needed. |
| AC-07 | Added `tests/api/AccessControlTests.cs` with guest 401s, role refusals, escalation refusals, hidden platform accounts, 422 input checks and a cross-tenant 404. |
| NEW-01 | Trips were readable by all staff; the list is now fleet-only, matching the matrix. |
| NEW-02 | Document responses include an owner label so company and HR staff see the registration instead of a blank. |
| NEW-03 | The open-redirect attempt through `returnUrl` is rejected, and a dry run cannot start without a published rule. |

## 5. Verification

Local gates:

```text
dotnet test  20 unit + 53 API passed
ng test      12 Angular tests passed
playwright   9 access-control tests passed
make lint    exit 0
```

Live checks against https://erp.radiowavehub.com after redeploy:

| Suite | Checks | Result |
|---|---|---|
| `e2e/live-check.mjs` | 21 | 21 passed |
| `e2e/live-check2.mjs` | 11 | 11 passed |
| `e2e/live-check3.mjs` | 9 | 9 passed |
| Role status probe | 3 | HR 403, company 403, fleet 200 on `/api/v1/trips` |

Covered live: guest redirect and 401, no data before sign-in, per-role navigation,
403 on a forbidden deep link, real seeded rows, driver refusal, session restore,
tampered-token rejection, silent refresh, platform-only companies, escalation
refusal, vehicle create/deactivate, document owner labels, safe `returnUrl`, dry
run, and no seeded credentials in the sign-in page.
