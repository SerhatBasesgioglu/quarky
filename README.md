# Quarky

Quarky is currently a product-first codebase centered on a minimal `Dependex` slice rather than a general plugin platform.

## Current shape

- `frontend/` is an Angular 21 standalone app.
- `backend/` is a .NET 10 Web API with EF Core and PostgreSQL.
- `db-hydrator/` seeds 10 DevOps concepts with 10 stages each (100 total stages).

The main app surfaces today are:

- `/learn`: anonymous learner experience with a graph-first stage prerequisite explorer
- `/admin/concepts`: trusted-author concept and stage dependency editing
- `/notes`: a separate notes CRUD screen that still exists but is no longer the primary product surface

## Product direction

- Quarky is being treated as foundations plus one real product, not framework-first.
- `Dependex` is the current primary product direction.
- Prerequisite paths are computed dynamically from the stage dependency graph.
- Stages are the atomic unit of dependency; concepts are visual containers for grouping stages.

## Architecture snapshot

- The learner experience is the strongest implemented flow today.
- The learner graph shows stages (not concepts) with parent concept containers for grouping.
- Dependencies attach to stages, enabling per-stage progress tracking.
- Frontend uses `ConceptsApiService.getStageGraph()` to fetch stages via `/api/stages/graph`.
- Backend `StageGraphService` handles prerequisite traversal and cycle prevention.
- Admin writes are protected by a shared `X-Admin-Key`; there is no full authentication/authorization system yet.

## Commands

Frontend:

```bash
cd frontend
npm ci
npm start
npm run build
npm test
```

Backend:

```bash
cd backend
dotnet build Quarky.sln
dotnet run
```

Full stack from repo root:

```bash
docker compose --profile all up --build
```

Reset and seed data after the backend is up:

```bash
curl -X POST http://localhost:8080/api/concepts/reset -H "X-Admin-Key: dev-admin-key"
cd db-hydrator && ./hydrate.sh
```

## Notes

- Frontend and hydrator assume the backend is reachable at `http://localhost:8080`.
- Backend local appsettings expect PostgreSQL on `127.0.0.1:5432`; Docker Compose overrides the host to `db`.
- CI currently only builds the backend.
