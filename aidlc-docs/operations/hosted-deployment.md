# Hosted Deployment

**Project:** Project 3 - Acme Logistics Fleet and HR Letters
**Date:** 2026-12-13
**URL:** https://erp.radiowavehub.com
**Status:** Live

## 1. What runs where

The demo is hosted on the existing Ubuntu 22.04 server that already served
`erp.radiowavehub.com`. It reuses the host's resources instead of adding new
ones:

| Component | Where |
|---|---|
| API | `dotnet /opt/acme-logistics/api/Acme.Api.dll` under `acme-logistics-api.service` |
| Console | static files in `/opt/acme-logistics/web`, served by the host nginx |
| Database | shared SQL Server 2022 instance on `127.0.0.1:1433`, database `AcmeLogistics`, login `acme_app` |
| TLS | existing Let's Encrypt certificate for `erp.radiowavehub.com` |
| Reverse proxy | `/etc/nginx/sites-available/acme-logistics` |

The API listens on `127.0.0.1:5091`. Only nginx is public; SQL Server and the API
are not exposed. The container assets in the repository stay as the portable
alternative; they were not used here because the host already runs a shared SQL
Server and has limited free memory.

## 2. Replaced application

The previous site on the domain was an Orvionix HR application: a static SPA in
`/var/www/orvionix` plus `orvionix-hr-api.service` on port 5090.

Replaced in this order:

1. Full backup to `/home/fuad/backups/acme-20261213-225311` (nginx vhost, systemd
   unit, enabled state, `/opt/orvionix`, `/var/www/orvionix`, `/var/lib/orvionix`).
2. `orvionix-hr-api.service` stopped and disabled, which also freed its memory.
3. `acme-logistics-api.service` enabled and started; `/health/ready` passed.
4. nginx vhost swapped to the new site, `nginx -t` passed, nginx reloaded.
5. Old application directories and unit file removed. The backup is the restore
   path; the old PostgreSQL database was not touched.

## 3. Deployment steps actually used

1. `dotnet publish api -c Release` and `npm run build` on the workstation.
2. Tarball copied to the host and unpacked to `/opt/acme-logistics`.
3. `/etc/acme-logistics/acme.env` written with `0600` root ownership, holding the
   connection string, JWT key and SMTP settings.
4. systemd unit run as `www-data` with `ProtectSystem=full`, `ProtectHome=true`,
   `PrivateTmp=true` and a 768 MB memory cap.
5. Service started; it applied the EF Core migration and the idempotent seed.
6. nginx vhost enabled for `erp.radiowavehub.com` with the existing certificate.

## 4. Verification

```text
GET https://erp.radiowavehub.com/health/live       200 {"status":"live"}
GET https://erp.radiowavehub.com/health/ready      200 {"status":"ready"}
GET https://erp.radiowavehub.com/openapi/v1.json   200, 37363 bytes
GET https://erp.radiowavehub.com/swagger           302 to the OpenAPI document
GET https://erp.radiowavehub.com/                  200, console, title Acme Logistics
GET http://erp.radiowavehub.com/health/ready       301 to HTTPS
```

Seeded data through the public API:

| Check | Result |
|---|---|
| Sign-in, all five roles | 200, JWT with 900 s lifetime |
| Users in ACME | 5 |
| Vehicles in ACME | 80 |
| Drivers in ACME, English and Bangla names | 110 |
| Templates | 8 |
| Rules | 2 |
| Tenants | 3 |
| Mobile day payload, driver | 200 |

Graded behaviour observed live:

- a seeded vehicle registration expired on 2026-12-11 in Dhaka;
- `POST /api/v1/assignments` with that vehicle returned **409
  `DOCUMENT_EXPIRED`** with the document detail and the Dhaka date;
- `POST /api/v1/rules/{id}/dry-run` returned 200 with a zero-write summary.

## 5. Service management

```bash
sudo systemctl status acme-logistics-api
sudo journalctl -u acme-logistics-api -f
sudo systemctl restart acme-logistics-api
sudo nginx -t && sudo systemctl reload nginx
curl -s https://erp.radiowavehub.com/health/ready
```

## 6. Redeploying a new build

1. Publish the API and build the console on the workstation.
2. Copy the tarball to the host and unpack into `/opt/acme-logistics`.
3. `sudo systemctl restart acme-logistics-api`.

The API migrates on startup, so schema changes apply automatically. Keep the
environment file unchanged unless a secret or connection value changes.

## 7. Console access control rebuild

On 2026-12-13 the console was rebuilt and redeployed because the first version
rendered fixed sample data and had no authentication. The current build:

- requires sign-in on every screen; guests are redirected to `/sign-in` and the
  API answers 401 until a token is presented;
- builds the navigation from the signed-in role, so no role sees a link it
  cannot open; a forbidden deep link renders the 403 page;
- refreshes an expired access token once, then clears the session if the refresh
  fails;
- hides platform accounts from company administrators and refuses a platform
  role grant with 403 `ROLE_NOT_GRANTABLE`;
- restricts trips and assignments to fleet roles, and keeps drivers, documents,
  rules, letters and audit inside their own policies.

Redeploy used the same native layout: `/opt/acme-logistics` was replaced and
`acme-logistics-api.service` restarted; nginx was untouched. Verification ran
through a headless browser against the public URL (41 checks across
`e2e/live-check*.mjs`) plus API status probes.

## 7a. Tenancy enforcement

The API sets the tenant on each SQL connection through `sp_set_session_context`,
and a SQL Server security policy filters 17 tenant tables by that value. Startup
migration and seeding, the outbox worker and the rule evaluator run under an
explicit bypass; login, refresh and logout run under a scoped bypass because they
must find a user before a tenant is known. A restricted database user without the
session context sees no tenant rows, which is asserted by
`Tenancy_WhenSessionContextMissing_ReturnsNoRows`.

## 8. Known limitations

1. Single host, no TLS termination inside the app, no load balancer.
2. No SMTP relay is configured, so letters retry and dead-letter by design; that
   is the observable behaviour, not a fault.
3. The seed creates demo accounts with fixed passwords for assessment purposes.
4. Memory is shared with the photo service and the commerce sites already on the
   host; the API is capped at 768 MB and currently uses about 110 MB.
