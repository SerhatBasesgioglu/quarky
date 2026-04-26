# Quarky

Quarky is currently a product-first codebase centered on a minimal `Dependex` slice rather than a general plugin platform.

## Current shape

- `frontend/` is an Angular 21 standalone app.
- `backend/` is a .NET 10 Web API with EF Core and PostgreSQL.
- `db-hydrator/` seeds both a curated dependency graph and a generated 200-concept load dataset.

The main app surfaces today are:

- `/learn`: anonymous learner experience with a graph-first prerequisite explorer
- `/admin/concepts`: trusted-author concept and dependency editing
- `/notes`: a separate notes CRUD screen that still exists but is no longer the primary product surface

## Product direction

- Quarky is being treated as foundations plus one real product, not framework-first.
- `Dependex` is the current primary product direction.
- Prerequisite paths are computed dynamically from the concept graph instead of being stored as roadmap entities.
- The current implementation still models only concept-to-concept required dependencies.

## Architecture snapshot

- The learner experience is the strongest implemented flow today.
- The frontend concept domain uses `ConceptsApiService` plus `environment.apiUrl`.
- The notes feature still hardcodes its backend URL and is less integrated than the concept flow.
- Backend prerequisite traversal, cycle prevention, and admin-key checks still live directly in `ConceptsController`.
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

Seed data after the backend is up:

```bash
cd db-hydrator
./hydrate.sh
```

## Notes

- Frontend and hydrator assume the backend is reachable at `http://localhost:8080`.
- Backend local appsettings expect PostgreSQL on `127.0.0.1:5432`; Docker Compose overrides the host to `db`.
- CI currently only builds the backend.
