# Performance Test Instructions

**Project:** Project 3 - Acme Logistics Fleet and HR Letters
**Stage:** CONSTRUCTION - Build and Test
**Date:** 2026-12-13

## Targets

| Target | Value |
|---|---|
| Eligibility decision | p95 under 100 ms with 80 vehicles and 110 drivers |
| Reads | p95 under 300 ms with 50 concurrent users |
| Writes | p95 under 800 ms with 50 concurrent users |
| Mobile writes | 20 per second with no duplicate and no lost write |

## Planned commands

Use `wrk`, `k6` or `bombardier` against the running API after the SQL Server
container is healthy:

```powershell
k6 run perf/eligibility.js
k6 run perf/mobile-start.js
```

The script must use seeded tenants, drivers, vehicles and a valid
`Idempotency-Key` per virtual user.

## Current status

Not executed. The SQL Server container did not start on this machine; no
performance claim is made.
