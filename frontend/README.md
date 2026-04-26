# Quarky Frontend

Angular 21 standalone frontend for the current `Dependex` slice.

## Current shape

- `/learn` is the primary anonymous learner experience.
- `/admin/concepts` is the authoring screen for concepts and dependencies.
- `/notes` still exists as a separate CRUD screen, but it is secondary to the current `Dependex` product slice.
- Learner progress is stored in browser `localStorage`.
- The learner experience now centers on an interactive dependency graph built with `cytoscape` and `cytoscape-dagre`.
- Concept API calls go through `ConceptsApiService` using `environment.apiUrl`.

## Commands

Install dependencies:

```bash
npm ci
```

Start the dev server:

```bash
npm start
```

Build the app:

```bash
npm run build
```

Run tests:

```bash
npm test
```

## Graph notes

- The learner graph supports `Whole tree`, `Journey`, and `Direct only` modes.
- Unrelated nodes can be dimmed or hidden.
- Clicking empty graph space clears the current focus.
- Fullscreen mode is available from the learner graph toolbar.

## Backend assumptions

- The frontend expects the API at `http://localhost:8080`.
- Admin write requests must send the configured `X-Admin-Key`.
- The admin key is currently stored client-side for the local admin session flow.
- The notes feature still hardcodes its API URL instead of using the same abstraction as concepts.

## Seed data

- Run `../db-hydrator/hydrate.sh` after the backend is up to load the curated concept graph plus the generated 200-concept load-test dataset.

## Current limitations

- The concept model still supports only strict concept-to-concept dependencies.
- Learner progress is browser-local only and is not persisted server-side.
- The notes screen is still less integrated and less polished than the learner/admin concept flows.
