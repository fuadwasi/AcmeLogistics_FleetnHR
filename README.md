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

**Status:** pre-construction. Repository hygiene, the environment example, the
SQL Server Compose service and the AI-DLC document scaffold are in place. The
API and console projects are created in Phase 5.1, after the AI-DLC design gate,
so no feature code exists before the plan is approved.

## Setup

Prerequisites: .NET 10 SDK, Node 20 or newer, Docker with Compose, Python 3.10
or newer, and GNU Make.

```sh
cp .env.example .env
# replace every placeholder in .env before starting anything
make install
docker compose up -d mssql
```

## Usage

```sh
make run
```

`make run` starts SQL Server through Docker Compose and then the API. The API
listens on `http://localhost:5080` and publishes Swagger at `/swagger`. Apply
the database migrations and the idempotent seed with:

```sh
dotnet ef database update --project api --startup-project api
```

The Angular console is started with `cd web && npm start`; the Playwright
project starts both the API and the console through its `webServer` block.

## Test

```sh
make test
```

`make test` runs the xUnit unit suite, the API suite and the Playwright suite,
and writes a coverage report for the API and the console. `make lint` runs
`dotnet format --verify-no-changes`, the Angular linter and Prettier in check
mode. The target commands are the single source of truth; they are the same
commands the assessor runs.
