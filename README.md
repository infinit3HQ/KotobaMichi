# KotobaMichi (言葉道)

KotobaMichi is an open-source web app for studying Japanese and preparing for the Japanese-Language Proficiency Test (JLPT).

- Practise vocabulary and kanji, with Sinhala glosses in the vocabulary lists.
- Review flashcards with spaced repetition.
- Take timed JLPT N3, N2 and N1 mock exams. Sit a full paper or practise one section at a time.

## Run locally

You'll need Node.js 24 or newer and pnpm 12. The exact pnpm version is pinned in [package.json](package.json).

```sh
git clone https://github.com/infinit3HQ/KotobaMichi.git
cd KotobaMichi
pnpm install
pnpm dev:web
```

Open [localhost:3000](http://localhost:3000). To run both apps, follow the [local setup guide](CONTRIBUTING.md#setup) to configure the API and PostgreSQL with pgvector, then run `pnpm dev` from the repo root.

## Repository layout

| Path | Contents |
| --- | --- |
| [`apps/web`](apps/web) | Next.js web app |
| [`apps/api`](apps/api) | NestJS API backed by PostgreSQL |
| [`packages/srs`](packages/srs) | Spaced-repetition settings shared by the web app and API |
| [`content/exams`](content/exams) | JLPT mock exam source assets |

## Contributing

Bug reports, fixes, Sinhala translations and practice content are welcome. See the [contributing guide](CONTRIBUTING.md) for setup and pull request guidelines. Run `pnpm check` before opening a pull request to lint, type-check, test and build the project.

## License

The code is available under the [MIT License](LICENSE). See [NOTICE.md](NOTICE.md) for third-party data credits.
