# KotobaMichi (言葉道)

The open-source platform designed to make learning the Japanese language fast, engaging, and accessible for everyone.

## Repository layout

A pnpm workspace, with tasks run through [Turborepo](https://turborepo.com).

```
apps/
  web/        @kotobamichi/web   Next.js 15 frontend: practice dojo, SRS flashcards, mock exams
  api/        @kotobamichi/api   NestJS REST API: PostgreSQL + pgvector, Drizzle, Google OAuth, JWT
packages/
  srs/        @kotobamichi/srs   FSRS scheduler settings shared by web (guest reviews) and api
content/
  exams/      JLPT mock exam sources; images are copied into apps/web/public/exams at build time
deploy/
  api/        Production compose stack for the API, database and migrations
  web/        Production compose stack for the frontend
scripts/      Repo-level content tooling
```

Each app's Dockerfile builds from the repository root, so the root `pnpm-lock.yaml` is the only lockfile.

## Quick start

Requires Node.js 24 or newer (26 recommended, see `.nvmrc`) and pnpm 12 (`corepack enable`).

```bash
pnpm install
pnpm dev          # web and api together
pnpm dev:web      # frontend only, http://localhost:3000
pnpm dev:api      # API only
```

See [CONTRIBUTING.md](./CONTRIBUTING.md) for environment files and the database.

## Checks

```bash
pnpm lint
pnpm typecheck
pnpm test
pnpm build
pnpm check        # all four, as CI runs them
```

Turbo builds `packages/*` before the apps that depend on them and caches results in `.turbo/`.
To run a task for one app and what it depends on: `pnpm turbo run test --filter=@kotobamichi/api...`

## CI/CD

Workflows live in [`.github/workflows/`](./.github/workflows/):

- **`ci.yml`**: lints, typechecks, tests and builds whichever app changed (a change in `packages/` checks both).
  For API changes it also applies every migration to an empty pgvector database, fails if `schema.ts`
  and the migrations are out of sync, and runs the e2e smoke test against that database.
  On pull requests it builds the Docker images without pushing them. It also runs `pnpm audit` on production dependencies.
- **`deploy-frontend.yml`**: builds `apps/web/Dockerfile`, publishes `ghcr.io/infinit3hq/kotobamichi-web`, and runs `deploy/web` on the server.
- **`deploy-backend.yml`**: builds `apps/api/Dockerfile` and `Dockerfile.migration`, publishes `ghcr.io/infinit3hq/kotobamichi-api` and `kotobamichi-migration`, and runs `deploy/api` on the server.

Both deploy workflows run lint, typecheck and test first and build nothing if they fail.
Images are built for amd64 and arm64 on native runners and tagged `latest`, `main`, `sha-<short>` and `sha-<full commit sha>`.
The server runs the `sha-<full commit sha>` image through `IMAGE_TAG`, so a deploy always runs the commit it was started for.
If the new container is not healthy within three minutes, the job puts back the image that ran before and fails.
Rollback covers the containers only: migrations stay applied, so they must be backward compatible (see [CONTRIBUTING.md](./CONTRIBUTING.md#database-changes)).
Deploys don't pull the database image, so a new upstream `pg17` build is never picked up by accident.

### Production settings

All API settings live in the `production` GitHub environment, which only `main` can deploy to:
`API_<NAME>` secrets for credentials and `API_<NAME>` variables for everything else.
`deploy-backend.yml` writes each one to `deploy/api/.env` as `<NAME>`, and stops if a required key is missing.
To add or change a setting, set it in the environment and re-run the workflow, for example:

```bash
gh secret set API_SMTP_PASS --env production -R infinit3HQ/KotobaMichi
```

In production the API refuses to start if `JWT_SECRET` is missing, shorter than 32 characters,
or one of the example values published in this repository.

## Contributing

See [CONTRIBUTING.md](./CONTRIBUTING.md).

## License

Code is released under the [MIT License](./LICENSE). Third-party data credits are in [NOTICE.md](./NOTICE.md).

---
Maintained by [infinit3HQ](https://github.com/infinit3HQ).
