# Submission

## About you and the project

| | |
|---|---|
| Name | Fuad Hasan |
| Repo | https://github.com/fuadwasi/AcmeLogistics_FleetnHR (public) |
| Project | project-3 |
| Track | code |
| Stack | ASP.NET Core API on .NET 10, SQL Server 2022, Angular console, Playwright e2e |
| Hosted demo | https://erp.radiowavehub.com |
| Tag | `submission-v1` |

## For the learner list

```yaml
  - name: Fuad Hasan
    repo: fuadwasi/AcmeLogistics_FleetnHR
    project: project-3
    track: code
    parts:
      - { path: api, stack: dotnet }
      - { path: web, stack: angular }
      - { path: e2e, stack: playwright }
```

## How to run it

```sh
cp .env.example .env     # replace every placeholder
make install
make run
```

`make run` is the single start command. `scripts/start.ps1` loads `.env`, probes
the Docker engine, proves a throwaway container can start, and then either starts
the `mssql` service from `docker-compose.yml` or falls back to SQL Server
LocalDB. The banner prints the selected database. The API applies the EF Core
migration and the idempotent seed itself.

- API: `http://localhost:5080`
- Swagger UI: `http://localhost:5080/swagger`
- OpenAPI: `http://localhost:5080/openapi/v1.json`
- Console: `cd web && npm start` on `http://localhost:4200`

## How to test it

```sh
make test    # 20 unit, 71 API, 12 Angular, 18 Playwright, with coverage
make lint    # dotnet format, ng lint, Prettier for web and e2e
```

Current results: all suites pass, API line coverage above 80 percent, console
coverage 100 percent, no vulnerable NuGet packages. The hosted console requires
sign-in; a guest is redirected and receives no records, and each role sees only
its own navigation and data.

## Graded behaviours

| Behaviour | Where |
|---|---|
| Expired documents block assignment and trip start in Dhaka time | `api/Domain/Eligibility.cs`, `api/Api/FleetEndpoints.cs`, `api/Api/MobileEndpoints.cs` |
| Versioned mobile API with idempotent retry | `api/Api/MobileEndpoints.cs`, `tests/api/IdempotencyTests.cs` |
| No client-company data crosses tenants | `api/Infrastructure/AppDbContext.cs` query filters, `tests/api/ApiTests.cs` |
| HR rules as data, one letter per cool-down, driver language, mail retry | `api/Application/Services.cs`, `api/Infrastructure/OutboxDispatcher.cs`, `tests/api/OutboxTests.cs` |
| Dry run sends and writes nothing | `api/Api/RuleEndpoints.cs`, `DryRun_WhenRun_WritesNoLetter` |
| Templates are text, never code | `api/Application/Services.cs` whitelist renderer, `tests/unit/DomainAndApplicationTests.cs` |

## Hosted demo

https://erp.radiowavehub.com

The demo runs the API and the console on a single Ubuntu host with the shared
SQL Server instance and the existing TLS certificate. Seeded data is in place:
three tenant companies, five users per role, 80 vehicles and 110 drivers per
company, English and Bangla templates and two published rules. Sign in with the
seeded accounts listed in the README. Deployment and service management are
recorded in `aidlc-docs/operations/hosted-deployment.md`; no credentials are
stored in the repository.

## Notes

- `docs/api/openapi.yaml` is the committed OpenAPI 3.1 document, exported from
  the running API. It lists 41 paths and 55 operations and matches every route
  the code maps.
- `aidlc-docs/` holds the full AI-DLC record: requirements, design, units,
  construction, build and test evidence, the access-control audit and the
  operations runbook.
- LocalDB is a documented fallback, used only when the Docker engine cannot
  start Linux containers. Both paths are SQL Server and run the same migration,
  constraints, indexes, query filters and seed.
- Deployment for the hosted demo is described in
  `aidlc-docs/operations/production-runbook.md` and driven by
  `docker-compose.prod.yml` and `scripts/deploy.sh`.
