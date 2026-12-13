# Integration and API Test Instructions

**Project:** Project 3 - Acme Logistics Fleet and HR Letters
**Stage:** CONSTRUCTION - Build and Test
**Date:** 2026-12-13

## Command

```powershell
dotnet test tests/api
```

With coverage:

```powershell
dotnet test tests/api --collect:"XPlat Code Coverage"
```

## Current harness

The API tests use `WebApplicationFactory<Program>` and a per-test SQL Server
database on the local instance:

```text
Server=(localdb)\MSSQLLocalDB;Database=AcmeTests_<guid>;Trusted_Connection=True;TrustServerCertificate=True
```

Program startup applies the EF Core migration and the idempotent seed to that
database. The tests therefore exercise the real schema, constraints, indexes,
query filters and seed. Docker Compose is still the documented deployment path;
the local Docker container did not start on this machine.

## What the suite covers

- Liveness endpoint.
- Valid sign-in returns access and refresh tokens.
- Missing token returns 401.
- Wrong role returns 403.
- A vehicle from another company returns 404.
- Platform-admin tenant creation returns 201 and a duplicate code returns 409.
- Seed creates tenants and users.
- Mobile start with the same idempotency key returns the stored response.
- The same key with a different body returns 409.
- A missing idempotency key returns 400.

## Latest result

```text
Passed: 10, Failed: 0, Skipped: 0
```

## SQL Server integration

When Docker starts the `acme-mssql` container, run the same suite with a SQL
Server test database by setting `ConnectionStrings__Default` and removing the
InMemory override from `tests/api/ApiTests.cs`. The migration and seed are then
exercised end to end.
