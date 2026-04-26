# Quarky

## Repo Shape
- No root package/task runner. Work from the subproject directory you are changing: `frontend/` for Angular, `backend/` for ASP.NET Core, `db-hydrator/` for seed scripts.
- `frontend/` is an Angular 21 standalone-component app, not an NgModule-based app. Entry wiring is `src/main.ts` -> `src/app/app.config.ts` -> `src/app/app.routes.ts`.
- `backend/` is a single .NET 10 Web API project (`Quarky.csproj`) with EF Core + Npgsql. Controllers live in `backend/Controllers/`; migrations are checked in under `backend/Migrations/`.

## Commands
- Frontend install: `npm ci` in `frontend/`.
- Frontend dev server: `npm start` in `frontend/` (`ng serve`, default Angular dev config, serves on `http://localhost:4200`).
- Frontend build: `npm run build` in `frontend/`. There is no separate lint or typecheck script; the Angular build is the main static verification step.
- Frontend tests: `npm test` in `frontend/` (Karma/Jasmine).
- Backend run: `dotnet run` in `backend/`. Launch settings bind HTTP to `http://localhost:8080` and open Scalar (not Swagger) in development.
- Backend build: `dotnet build Quarky.sln` in `backend/`.
- Full local stack: `docker compose --profile all up --build` from repo root starts API on `:8080`, UI on `:4200`, Postgres on `:5432`. Use `--profile app`, `--profile ui`, or `--profile db` to start individual services.
- Seed concepts: run `db-hydrator/hydrate.sh` from `db-hydrator/` after the backend is up on `http://localhost:8080`; it requires `jq`, `curl`, and `node`. The hydrator clears existing data first, then loads concepts from `db-hydrator/concept.json`.
- Reset data: `POST http://localhost:8080/api/concepts/reset` with `X-Admin-Key: dev-admin-key` header clears all concepts and stages.

## Verified Gotchas
- Use `npm`, not `pnpm` or a workspace tool. The only JS lockfile is `frontend/package-lock.json`.
- CI only builds the backend. `.github/workflows/ci.yaml` checks out an external `modulops` repo and runs a backend build script against `backend/Quarky.csproj`; frontend changes are not covered by CI.
- The concept frontend fetches the stage graph via `ConceptsApiService.getStageGraph()` calling `/api/stages/graph`. The notes feature still hardcodes `http://localhost:8080/api/notes` in `notes.component.ts`.
- Frontend path aliasing is limited: `@models/*` maps to `frontend/src/app/models/*` in `frontend/tsconfig.json`.
- Frontend styling/tooling stack is PrimeNG + Tailwind CSS v4. The graph uses Cytoscape + dagre for rendering the stage dependency graph.
- Backend expects PostgreSQL via `ConnectionStrings:Default`. Local appsettings point to `127.0.0.1:5432`, while Docker Compose overrides the host to `db`.
- Backend concept graph logic lives in `StageGraphService.cs`. The graph units are stages (not concepts), with conceptId as parent container. Use `ConceptStage.ConceptName` for display.
- Backend write protection is still a temporary shared `X-Admin-Key` model, and `Program.cs` currently enables permissive CORS with `AllowAnyOrigin`.

## Current Product Direction
- Treat Quarky as product-first for now. The long-term vision is a customizable host/platform with multiple abstraction levels, but the next step is foundations plus one real product, not a generic plugin framework.
- `Dependex` is the current primary product direction. It should be modeled as a dynamic prerequisite engine: when a user opens a concept, the app computes what they need to know first instead of reading from a stored roadmap entity.
- First release assumptions from planning: cloud-hosted, controlled by the project owner, and content authored by trusted authors only. Future dependency kinds may expand (`required`, `recommended`, `trivia`, etc.), but v1 behavior should stay simple.
- Keep progression modeling flexible. Concepts contain stages, and stages carry the real prerequisite edges; this is a better mental model than rigid linear levels, and dependencies should be able to evolve beyond strict prerequisites later.
- Stages are the atomic unit of dependency, shown in the graph. Concepts are visual containers grouping stages together. Each concept now has 10 stages in the seed data.

## Working With Vault
- The user keeps persistent planning and rationale notes in `/home/serhat/repos/vault`. For sessions that involve planning, product direction, decisions, or continuity across days, read `/home/serhat/repos/vault/AGENTS.md` first and use the vault alongside this repo.
- Put multi-session Quarky planning in `02-projects/`, date-specific recall in `01-daily/`, and reusable reference material in `03-knowledge/`, following the vault's own rules.
- Prefer updating the existing Quarky vault notes before creating more notes: `02-projects/quarky restart.md` for ongoing project state and the relevant `01-daily/YYYY-MM-DD.md` file for date-based history.
- Useful session opener for the user to paste in future sessions:

```text
Use `/home/serhat/repos/vault` as my persistent notes vault. Read the repo `AGENTS.md` and `/home/serhat/repos/vault/AGENTS.md` first. Use the repo for code context and the vault for planning, rationale, project continuity, and daily notes.
```

- Shorter variant:

```text
Check `/home/serhat/repos/vault` before working. Use it for project notes and daily notes for this repo.
```

## Verification Order
- Frontend-only change: run `npm run build`, then `npm test` if the touched area has specs or component behavior changed.
- Backend-only change: run `dotnet build Quarky.sln`; if behavior depends on DB/API flow, also run the API against Postgres (`docker compose --profile all up` is the repo-provided path, or `docker compose --profile db up` for Postgres only).
- Cross-stack change: prefer verifying with `docker compose --profile all up --build` because frontend and hydrator both assume the backend is reachable at `http://localhost:8080`.
