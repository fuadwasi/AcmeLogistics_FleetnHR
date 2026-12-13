# Unit Test Instructions

**Project:** Project 3 - Acme Logistics Fleet and HR Letters
**Stage:** CONSTRUCTION - Build and Test
**Date:** 2026-12-13

## Command

```powershell
dotnet test tests/unit
```

With coverage:

```powershell
dotnet test tests/unit --collect:"XPlat Code Coverage"
```

## What the suite covers

- Dhaka date boundary: valid through the expiry day, expired at the next Dhaka midnight.
- Licence, registration and insurance refusal paths.
- Future expiry valid; missing, unparseable, not-after-issue and future-issue invalid.
- Template whitelist, unknown placeholder, missing value, script-text encoding.
- English and Bangla rendering with the same placeholders.
- Rule validation for missing English or Bangla templates.
- Cool-down suppression, same-business-key re-record and renewal subject reference.
- Friday/Saturday fire-date shift.

## Latest result

```text
Passed: 20, Failed: 0, Skipped: 0
```

Coverage output is written under `tests/unit/TestResults/<run-id>/coverage.cobertura.xml`.
