# Cadence — Async Standup & Focus Timer Hub

> **Stack:** Spring Boot 3.4 (Java 21) · React + TypeScript (Strict, Vite) · PostgreSQL 16 · Redis 7 · Mailpit

## Phase 1: Local Backend Quick Start

1. Start infrastructure (PostgreSQL 16, Redis 7, Mailpit):
   ```bash
   docker compose up -d
   ```
2. Run backend tests (isolated Testcontainers — PostgreSQL 16 + Redis 7):
   ```bash
   cd backend
   mvn test
   ```
3. Run backend locally:
   ```bash
   cd backend
   SPRING_PROFILES_ACTIVE=local mvn spring-boot:run
   ```
4. Inspect OpenAPI / Swagger UI:
   - Swagger UI: `http://localhost:8080/swagger-ui.html`
   - OpenAPI JSON: `http://localhost:8080/v3/api-docs`
   - Health: `http://localhost:8080/actuator/health`
   - Mailpit Web UI: `http://localhost:8025`
