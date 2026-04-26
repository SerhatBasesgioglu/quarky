# Quarky Frontend

Angular 21 standalone frontend for the current `Dependex` slice.

## Current shape

- `/learn` is the primary anonymous learner experience.
- `/admin/concepts` is the authoring screen for concepts and dependencies.
- Learner progress is stored in browser `localStorage`.
- The learner experience now centers on an interactive dependency graph built with `cytoscape` and `cytoscape-dagre`.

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

## Seed data

- Run `../db-hydrator/hydrate.sh` after the backend is up to load the curated concept graph plus the generated 200-concept load-test dataset.
