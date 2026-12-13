# Acme Logistics - Fleet and HR Letters

Backend and web console for Project 3 of the HR module. The API is the graded
product: it blocks assignment and trip start when a driver licence, vehicle
registration or insurance is expired in Dhaka time; it exposes a versioned
mobile API whose retries never create a second trip; it keeps every record
inside one client company; it stores HR letter rules as data, sends one letter
per cool-down in the driver's language and retries delivery; it previews rules
with a dry run that writes nothing; and it renders templates as text, never as
code. A small Angular console covers sign-in, user administration, fleet data,
dispatch, rules, dry runs and letters.

**Status:** construction complete for the API, console and tests, and the demo is
hosted at https://erp.radiowavehub.com. The graded behaviours are implemented, the
SQL Server schema and seed apply, and the unit, API, Angular and Playwright suites
pass. `make run` starts the whole stack in one command: it uses Docker Compose
when the engine can run containers and otherwise falls back to SQL Server LocalDB,
naming the selected database on every run.

## Setup

Prerequisites: .NET 10 SDK, Node 20 or newer, Docker with Compose, Python 3.10
or newer, and GNU Make.

```sh
cp .env.example .env
# replace every placeholder in .env before starting anything
make install
make run
```

`make run` is the single start command. `scripts/start.ps1` loads `.env`, then:

1. probes the Docker engine and proves a test container can actually start;
2. starts the `mssql` service from `docker-compose.yml` and waits for its health
   check when Docker works;
3. otherwise starts SQL Server LocalDB and points the API at it.

The API then applies the migration and the idempotent seed itself, so no separate
`dotnet ef` step is required. The chosen database is printed in the banner
(`database : docker compose` or `database : SQL Server LocalDB`).

LocalDB is only a fallback for hosts whose Docker engine cannot start Linux
containers. Both paths are SQL Server, so the schema, constraints, indexes,
query filters and seed are identical.

## Usage

`make run` starts the API on `http://localhost:5080`. The OpenAPI document is at
`http://localhost:5080/openapi/v1.json` and `/swagger` redirects to it. Health
checks are at `/health/live` and `/health/ready`.

Hosted demo: https://erp.radiowavehub.com (see
`aidlc-docs/operations/hosted-deployment.md`).

The seed creates three client companies, one user per role, 80 vehicles, 110
drivers, documents on both sides of expiry, English and Bangla templates, and
two published rules. Example local users in each company:

| Role | Email | Password |
|---|---|---|
| Platform admin | `admin@acme.example` | `Admin@12345` |
| Company admin | `company@acme.example` | `Company@12345` |
| Fleet manager | `fleet@acme.example` | `Fleet@12345` |
| HR officer | `hr@acme.example` | `Hr@12345` |
| Driver | `driver@acme.example` | `Driver@12345` |

The Angular console is started with `cd web && npm start` and runs on
`http://localhost:4200`. It requires sign-in and renders only data returned by
the API. The menu is built from the signed-in role: company administrators see
users and audit, fleet managers see vehicles and dispatch, HR officers see rules,
dry run and letters, and a driver is pointed at the mobile application. Guests
and forbidden deep links are redirected, and every API call is authorised
server-side, not just hidden in the interface.

The **Trips** screen is available to every staff role: it lists trips with their
route (origin and destination), a search and status filter, and every row opens
a Details popup with the route, assignment, driver, vehicle and the eligibility
snapshot captured at assignment. Trip creation takes a reference, origin,
destination, optional route notes and Dhaka planned start/end.
Platform administrators and fleet managers can create a trip there; company
administrators and HR officers have read-only access. Dispatch keeps the
assignment form and offers only drivers and vehicles whose documents are valid
in Dhaka; the ineligible ones are hidden and counted. Times are shown in Dhaka
time.

Companies, users, drivers and vehicles are created and edited from modal forms.
Each user has a company-scoped employee ID, shown and searchable in the user
list; drivers use their driver code as their employee ID. Fleet documents accept
an optional PDF, JPEG, PNG or WebP scan up to 5 MB and can be opened in an
in-app viewer. Platform administrators create companies from the Companies
screen.

**Fleet manager role.** There is no fleet entity: a company owns its vehicles and
drivers directly. The fleet manager maintains both, records documents, and
creates or cancels assignments; the eligibility gate blocks an assignment when a
licence, registration or insurance is not valid in Dhaka. Employees are not
tagged to a fleet; every record belongs to exactly one client company, and that
company is the tenancy boundary.

The committed API contract is `docs/api/openapi.yaml`, exported from the running
service. Swagger UI is at `/swagger` and the JSON document at
`/openapi/v1.json`.

## Deploy

`docker-compose.prod.yml` runs SQL Server, the API and the nginx front end on one
host. Only nginx publishes a port; it serves the console and proxies the API,
health, OpenAPI and Swagger paths.

```sh
cp .env.production.example .env   # fill every CHANGE_ME value
./scripts/deploy.sh
```

The script builds, starts and waits for `/health/ready`, then prints the service
state. TLS, backups, upgrades and rollback are covered in
`aidlc-docs/operations/production-runbook.md`.

## Test

```sh
make test
```

`make test` runs the xUnit unit suite, the API suite against SQL Server, the
Angular unit suite and the Playwright UI suite. It writes Cobertura coverage for
the API and V8 coverage for the console.

`make lint` runs `dotnet format --verify-no-changes`, the Angular ESLint suite
(`ng lint`) and Prettier in check mode for both the console and the Playwright
project. The target commands are the single source of truth; they are the same
commands the assessor runs.
