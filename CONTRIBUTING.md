# Contributing to KotobaMichi

Thanks for helping. Bug reports, fixes, Sinhala translations, and new practice
content are all welcome.

## Setup

You need Node.js 24 or newer (26 is what CI and the Docker images use, see
`.nvmrc`) and pnpm 12.

```bash
corepack enable          # gives you the pnpm version pinned in package.json
pnpm install
```

pnpm only installs package versions that are at least one day old
(`minimumReleaseAge` in `pnpm-workspace.yaml`). If a brand-new release won't
install, that is why.

### Frontend

```bash
pnpm dev:web             # http://localhost:3000
```

Copy `apps/web/example.env` to `apps/web/.env.local` and point
`NEXT_PUBLIC_API_URL` at your backend.

### Backend

The API needs PostgreSQL with the pgvector extension, running on your machine
([Postgres.app](https://postgresapp.com) on macOS includes pgvector). The database
in the root `docker-compose.yml` publishes no port, so only the containers in that
stack can reach it.

```bash
cp apps/api/.env.example apps/api/.env
createdb kotobamichi
# in apps/api/.env: DATABASE_URL=postgresql://$USER@localhost:5432/kotobamichi
pnpm --filter @kotobamichi/api db:drizzle:migrate
pnpm dev:api
```

Point `DATABASE_URL` at this local database, not at a shared or production one.

## Before you open a pull request

Run the same checks CI runs:

```bash
pnpm check               # lint, typecheck, test, build
```

- Lint must have no errors. Warnings are fine for now, but please don't add new ones.
- Add or update tests when you change scoring, scheduling, or sync logic.
  Backend tests sit next to the code as `*.spec.ts` (Jest). Frontend tests sit
  next to the code as `*.test.ts` (Vitest).
- Backend formatting follows `apps/api/.prettierrc`. Run
  `pnpm --filter @kotobamichi/api format`.

## Database changes

Edit `apps/api/src/db/schema.ts`, then generate the migration:

```bash
pnpm --filter @kotobamichi/api db:drizzle:generate
```

Commit the new SQL file and the files drizzle-kit wrote under `meta/`. Don't edit
`meta/_journal.json` or the snapshots by hand; CI regenerates them and fails if
they don't match `schema.ts`.

Read the generated SQL before you commit it. Migrations must be safe to run on a
live database: add columns as nullable or with defaults, and don't drop data in
the same release that stops using it. A failed deploy rolls the API back to the
previous image but never rolls back the database, so the previous release must
keep working on the new schema.

### End-to-end test

`apps/api/test/` boots the whole API against a migrated database. It only reads
`E2E_DATABASE_URL`, never the `DATABASE_URL` in `apps/api/.env`. Use a throwaway
database, for example on a local PostgreSQL with pgvector (Postgres.app ships it):

```bash
createdb kotobamichi_e2e
export E2E_DATABASE_URL=postgresql://$USER@localhost:5432/kotobamichi_e2e
DATABASE_URL=$E2E_DATABASE_URL pnpm --filter @kotobamichi/api db:drizzle:migrate
pnpm turbo run build --filter=@kotobamichi/api^...   # builds packages/srs, which the API imports
pnpm --filter @kotobamichi/api test:e2e
dropdb kotobamichi_e2e
```

## Shared code

Code that both apps need goes in `packages/`. `@kotobamichi/srs` holds the FSRS
settings: guest reviews are scheduled in the browser and later synced to the API,
so both sides must use the same scheduler. Packages compile to `dist/`; Turbo builds
them before the apps, and `pnpm dev` rebuilds them on change.

## Content

`content/exams/` is the only copy of the mock exam sources. `apps/web` copies the
images into `public/exams/` (gitignored) before `dev` and `build`, or on demand with
`pnpm --filter @kotobamichi/web sync:exams`.

## Dependencies

There is one lockfile, `pnpm-lock.yaml` at the root. Add packages with
`pnpm --filter @kotobamichi/<app> add <package>`. The Docker images build from the
repository root and install from that lockfile, so nothing else needs refreshing.

## Commits

Use [Conventional Commits](https://www.conventionalcommits.org/), as the history does:
`feat(practice): ...`, `fix(ci): ...`, `chore: ...`.

## License

By contributing you agree that your work is released under the [MIT License](./LICENSE).
