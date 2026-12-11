SHELL := /bin/sh
.DEFAULT_GOAL := help

.PHONY: help install run test lint

help:
	@echo "install  restore API and console dependencies"
	@echo "run      start SQL Server and the API"
	@echo "test     run unit, API and UI suites with coverage"
	@echo "lint     run formatters and linters in check mode"

install:
	dotnet restore
	cd web && npm ci

run:
	docker compose up -d mssql
	dotnet run --project api

test:
	dotnet test
	cd web && npm run test -- --watch=false --browsers=ChromeHeadless
	cd e2e && npx playwright test

lint:
	dotnet format --verify-no-changes
	cd web && npm run lint
	npx prettier --check .
