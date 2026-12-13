SHELL := C:/Windows/System32/cmd.exe
.DEFAULT_GOAL := help

.PHONY: help install run test test-api test-ui lint

help:
	@echo "install  restore API, console and e2e dependencies"
	@echo "run      start SQL Server (Docker, else LocalDB) and the API"
	@echo "test     run the API, unit and Playwright suites with coverage"
	@echo "test-api run the API suite only"
	@echo "test-ui  run the Playwright suite"
	@echo "lint     run dotnet format, ESLint and Prettier checks"

install:
	dotnet restore
	cd web && npm ci
	cd e2e && npm ci

run:
	powershell -NoProfile -ExecutionPolicy Bypass -File scripts/start.ps1

test:
	dotnet test --collect:"XPlat Code Coverage"
	cd web && npm test -- --watch=false --coverage
	cd e2e && npx playwright test

test-api:
	dotnet test tests/api --collect:"XPlat Code Coverage"

test-ui:
	cd e2e && npx playwright test

lint:
	dotnet format --verify-no-changes
	cd web && npm run lint
	cd web && npm run format:check
	cd e2e && npm run format:check
