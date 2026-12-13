# Production Runbook

**Project:** Project 3 - Acme Logistics Fleet and HR Letters
**Stage:** Operations (deployment preparation)
**Date:** 2026-12-13
**Status:** Prepared and committed. Execution waits for the target host and
credentials.

## 1. Target

One Linux host with Docker Engine 27 or newer and the Compose v2 plugin, 2 vCPU,
4 GB RAM and 20 GB disk minimum. SQL Server needs about 2 GB of that memory.

Three containers run from `docker-compose.prod.yml`:

| Container | Image | Exposure |
|---|---|---|
| `acme-mssql` | `mcr.microsoft.com/mssql/server:2022-latest` | private network only |
| `acme-api` | built from `api/Dockerfile` | private network, port 8080 |
| `acme-web` | built from `web/Dockerfile`, nginx | public `HTTP_PORT`, default 80 |

`acme-web` serves the Angular console and proxies `/api`, `/health`, `/openapi`
and `/swagger` to `acme-api`. The API applies the EF Core migration and the
idempotent seed on startup, so the first boot provisions the database.

## 2. Prepare the host

```bash
sudo apt-get update
sudo apt-get install -y ca-certificates curl git
curl -fsSL https://get.docker.com | sudo sh
sudo usermod -aG docker "$USER"
newgrp docker
docker compose version
```

Open the public port and keep everything else closed:

```bash
sudo ufw allow 22/tcp
sudo ufw allow 80/tcp
sudo ufw allow 443/tcp
sudo ufw enable
```

SQL Server (1433) and the API (8080) are never published, so they need no rule.

## 3. Configure

```bash
git clone https://github.com/fuadwasi/AcmeLogistics_FleetnHR.git
cd AcmeLogistics_FleetnHR
cp .env.production.example .env
```

Replace every `CHANGE_ME` value. The deploy script refuses to run while a
placeholder is present.

| Variable | Notes |
|---|---|
| `MSSQL_SA_PASSWORD` | 12+ characters with upper, lower, digit and symbol; used by both SQL Server and the API connection string |
| `JWT__SigningKey` | random, 32 bytes minimum; rotating it invalidates every access and refresh token |
| `JWT__Issuer`, `JWT__Audience` | may keep the defaults |
| `SMTP__Host`, `SMTP__Port`, `SMTP__From` | point at a working relay to deliver letters; with no relay the outbox retries and then dead-letters, which is the documented behaviour |
| `HTTP_PORT` | public port nginx binds, default 80 |

## 4. Deploy

```bash
chmod +x scripts/deploy.sh
./scripts/deploy.sh
```

The script builds the images, starts the stack, polls
`http://localhost:$HTTP_PORT/health/ready` for up to 180 seconds, prints
`docker compose ps`, and dumps the last 80 API log lines if readiness fails.

Manual equivalent:

```bash
docker compose -f docker-compose.prod.yml up -d --build
docker compose -f docker-compose.prod.yml ps
docker compose -f docker-compose.prod.yml logs -f api
```

## 5. Verify

```bash
curl -fsS http://localhost/health/live
curl -fsS http://localhost/health/ready
curl -fsS -o /dev/null -w '%{http_code}\n' http://localhost/openapi/v1.json
curl -fsS -X POST http://localhost/api/v1/auth/login \
  -H 'Content-Type: application/json' \
  -d '{"tenantCode":"ACME","email":"company@acme.example","password":"Company@12345"}'
```

Then in a browser: the console loads, sign-in works with a seeded account, and
`/swagger` redirects to the OpenAPI document.

Seeded accounts are created by the idempotent seed:

| Role | Email | Password |
|---|---|---|
| Platform admin | `admin@acme.example` | `Admin@12345` |
| Company admin | `company@acme.example` | `Company@12345` |
| Fleet manager | `fleet@acme.example` | `Fleet@12345` |
| HR officer | `hr@acme.example` | `Hr@12345` |
| Driver | `driver@acme.example` | `Driver@12345` |

## 6. TLS

Two supported options; choose one once the DNS name exists.

**Host nginx with certbot (no extra container):**

```bash
sudo apt-get install -y nginx certbot python3-certbot-nginx
sudo certbot --nginx -d fleet.example.com
```

Proxy `/` to `http://127.0.0.1:80` and set `HTTP_PORT=8081` in `.env` first so the
compose stack does not fight port 80.

**Caddy in front:**

```caddyfile
fleet.example.com {
    encode gzip
    reverse_proxy 127.0.0.1:80
}
```

with `HTTP_PORT=8081` in `.env`.

## 7. Operate

```bash
docker compose -f docker-compose.prod.yml ps
docker compose -f docker-compose.prod.yml logs -f api
docker compose -f docker-compose.prod.yml restart api
docker compose -f docker-compose.prod.yml down          # keeps the volume
docker compose -f docker-compose.prod.yml down -v       # deletes the database
```

**Backup** (logical backup, safe while running):

```bash
docker compose -f docker-compose.prod.yml exec mssql \
  /opt/mssql-tools18/bin/sqlcmd -S localhost -U sa -P "$MSSQL_SA_PASSWORD" -C \
  -Q "BACKUP DATABASE AcmeLogistics TO DISK='/var/opt/mssql/backup/AcmeLogistics.bak'"
docker compose -f docker-compose.prod.yml cp \
  mssql:/var/opt/mssql/backup/AcmeLogistics.bak ./AcmeLogistics.bak
```

**Upgrade:** `git pull`, then `./scripts/deploy.sh`. The API migrates on startup,
so no manual database step is needed.

**Rollback:** check out the previous release tag, then run `./scripts/deploy.sh`. A schema
change that cannot roll back requires restoring the backup into a fresh volume.

## 8. Known limitations

1. Single host, single SQL Server instance, no replica or load balancer.
2. The seed creates fixed demo passwords. Rotate them through the users API or
   replace the seed before exposing the site to the public for longer than an
   assessment window.
3. Without an SMTP relay, letters dead-letter by design. That is demonstrable
   behaviour, not a failure, but it means no mail leaves the host.
4. TLS termination is host-level; the compose stack itself speaks HTTP on the
   published port only.

## 9. Hosting checklist

- [ ] Host reachable and Docker Compose v2 present
- [ ] DNS record points at the host
- [ ] Firewall allows 22, 80, 443 only
- [ ] `.env` filled with no `CHANGE_ME`
- [ ] `./scripts/deploy.sh` exits 0
- [ ] `/health/ready` returns 200 through the public URL
- [ ] Console loads and sign-in succeeds
- [ ] `/openapi/v1.json` and `/swagger` reachable
- [ ] TLS certificate issued and HTTP redirects to HTTPS
- [ ] Backup taken and restored once into a scratch database
