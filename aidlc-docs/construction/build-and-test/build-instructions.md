# Build Instructions

**Project:** Project 3 - Acme Logistics Fleet and HR Letters
**Stage:** CONSTRUCTION - Build and Test
**Date:** 2026-12-13

## Prerequisites

- .NET SDK 10.0.405 or newer
- Node 20 or newer for the console
- Docker Desktop or an equivalent Docker engine for SQL Server 2022
- GNU Make

## Build

```powershell
dotnet restore
dotnet build --no-restore
```

The solution is `Acme.slnx` and contains:

- `api/Acme.Api.csproj`
- `tests/unit/Acme.UnitTests.csproj`
- `tests/api/Acme.ApiTests.csproj`

## Database

```powershell
docker compose up -d mssql
dotnet ef database update --project api --startup-project api
```

The initial migration is:

```text
api/Infrastructure/Migrations/20261213145712_InitialCreate.cs
```

It creates the 16-table schema, the D-01 `CHECK (ExpiryDate > IssueDate)`,
the exact-rule unique key, the both-language conflict key, the cool-down index
and the suppression covering index.

## Run

```powershell
make run
```

`make run` runs `scripts/start.ps1`, the one-command start. The script loads
`.env`, then selects a database:

1. **Docker Compose** when the engine can start containers. It probes the engine,
   proves a throwaway container runs, starts the `mssql` service and waits for the
   `acme-mssql` health check.
2. **SQL Server LocalDB** otherwise. It starts `MSSQLLocalDB` and sets
   `ConnectionStrings__Default` to
   `Server=(localdb)\MSSQLLocalDB;Database=AcmeLogistics;Trusted_Connection=True;TrustServerCertificate=True`.

The API applies the migration and seed on startup, so no separate
`dotnet ef database update` is needed. The banner prints the selected database,
the server and the API URL. Stop the API with Ctrl+C.

- API: `http://localhost:5080`
- OpenAPI JSON: `http://localhost:5080/openapi/v1.json`
- Liveness: `http://localhost:5080/health/live`
- Readiness: `http://localhost:5080/health/ready`

## Lint

```powershell
make lint
```

`make lint` runs all four checks and exits non-zero if any fails:

```text
dotnet format --verify-no-changes
cd web && npm run lint          # ng lint, Angular ESLint
cd web && npm run format:check  # Prettier over ts, html, scss, json
cd e2e && npm run format:check  # Prettier over ts
```

The console uses the flat `web/eslint.config.js` from
`@angular-eslint/schematics` 22.8.0 with the recommended TypeScript, template and
accessibility rule sets. Prettier 3.8.1 enforces 2-space indentation, single
quotes and a 100-column width. Run `npm run format` in `web` or `e2e` to apply
the style automatically.

## Current environment note

On this machine the Docker engine answers metadata calls (`docker info` reports
`29.10.1 | linux | Docker Desktop`) but cannot start a container: `docker start
acme-mssql` and `docker compose up -d mssql` hang, and `acme-mssql` stays in
`Created`. `scripts/start.ps1` detects this with a 30-second throwaway-container
probe and falls back to SQL Server LocalDB, so `make run` still works as one
command:

```text
Acme Logistics - starting API
------------------------------
  docker engine: linux containers available
  a test container did not start within 30 seconds
  docker cannot start containers on this machine
  falling back to SQL Server LocalDB

  database : SQL Server LocalDB
  server   : Server=(localdb)\MSSQLLocalDB;Database=AcmeLogistics;Trusted_Connection=True;TrustServerCertificate=True
  api      : http://localhost:5080
  the API applies the migration and seed on startup
```

The API then creates the database, applies the migration, seeds the data and
serves `/health/ready`. Docker Compose remains the preferred path: if the engine
can start containers, the script uses it and never touches LocalDB.

**Deviation record:** LocalDB is a documented fallback, not a silent
substitution. The banner states which database was selected, and the Docker
branch is taken automatically whenever the engine can run containers.
