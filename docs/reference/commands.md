# Commands

Every script, what it does, and when you want it.

Root scripts delegate into the services, so you rarely need to `cd`. Where a
root alias exists, prefer it.

---

## Root

Run from the repository root.

| Command | Does | Use when |
|---|---|---|
| `npm run setup` | Creates missing `.env` files, installs the git hooks, then installs both services | First clone; after a dependency change |
| `npm run setup:env` | Creates missing `.env` files from `.env.example`. Never overwrites | You deleted a `.env`, or a new variable was added |
| `npm run hooks:install` | Points `core.hooksPath` at `.githooks/`. Run by `setup` | Hooks are not firing; you cloned without running setup |
| `npm run db:up` | Starts the Postgres container | Start of a work session |
| `npm run db:down` | Stops it, keeps the data volume | End of a session |
| `npm run db:reset` | **Destroys the volume** and restarts clean | Schema is tangled locally; you want a known state |
| `npm run db:migrate` | Applies pending migrations | After pulling schema changes |
| `npm run db:seed` | Inserts any missing domains, sub-domains, municipalities | After a migrate or reset |
| `npm run dev:api` | Backend on :4000, watch mode | Always |
| `npm run dev:web` | Frontend on :5173, watch mode | Always |
| `npm run build` | Production build, both services | Before deploying; to check nothing broke |
| `npm run lint` | oxlint over the frontend | Before committing |
| `npm run typecheck` | `tsc` over both services, no emit | Before committing |
| `npm run docs:check` | Verifies every relative link in the docs resolves | After editing documentation |
| `npm run check:commits` | Rejects AI attribution in `origin/main..HEAD`. Runs in CI too — see [ADR 0041](../decisions/0041-ai-attribution-is-blocked-by-a-hook-not-a-rule.md) | Before pushing work an agent committed |
| `npm run check:pr -- --body-file pr.md` | Runs the `pr-audit` check locally: the description in `pr.md` against `origin/main...HEAD` — see [Open a pull request](../guides/open-a-pull-request.md) | Before opening a pull request |
| `npm run check:bundle` | Measures the first page load (gzip) against `frontend/bundle-budget.json`. Needs `npm run build` first. Runs in CI | Before pushing a change that adds to the first page load |
| `npm run test:scripts` | Tests the repo tooling in `scripts/`. Part of `npm test` | After changing a script |

`db:reset` deletes all local data. It does not touch anything deployed, but you
will re-run migrate and seed afterwards.

---

## Backend

`npm --prefix backend run <script>`, or from `backend/`.

| Command | Does |
|---|---|
| `dev` | `tsx watch src/index.ts` — restarts on change |
| `build` | `tsc` to `dist/` |
| `start` | Runs the built output. Production entry point |
| `typecheck` | `tsc --noEmit` |
| `db:generate` | Writes a migration from the schema diff. **Review the SQL** |
| `db:migrate` | Applies pending migrations |
| `db:push` | Syncs schema with no migration file. Needs a TTY; not the default — see [ADR 0009](../decisions/0009-migrations-over-db-push.md) |
| `db:studio` | Opens Drizzle Studio to browse data |
| `db:seed` | Idempotent reference-data load, matched on slug. The creative taxonomy is **insert-only** — it never overwrites an administrator's edit ([ADR 0049](../decisions/0049-the-database-is-the-taxonomy-source-of-truth.md)) |
| `admin:reset-password` | Sets a new password for a username. **Prefer the admin area** (Accounts → Reset password), which audits the reset and revokes sessions ([ADR 0051](../decisions/0051-an-admin-reset-issues-a-one-time-password.md)). This is for the first administrator and for a broken environment — verify identity out of band first |
| `admin:grant` | Promotes an existing account to `admin`. **The only way to create the first administrator** |
| `migrate:offers` | Manual fallback and verifier for the portfolio → offers move. **The move itself is in migration 0013**, because `db:migrate` applies every pending migration in one pass and leaves no window for a script between creating `offers` and dropping `portfolio_items`. Idempotent; exits 0 if the table is already gone |
| `media:prune` | Dry-run list of stored files that nothing refers to and that are at least 48 hours old, across the four offer buckets and the four private message buckets. Pass `--delete` to remove them, after first deleting expired upload tickets. The API does the same once a day ([ADR 0063](../decisions/0063-uploads-are-kept-small.md)). Never touches the ID bucket |
| `media:buckets` | Creates or updates the four public offer buckets and the four private message buckets so their privacy, size limits and allowed types match the upload limits ([ADR 0046](../decisions/0046-offers-and-profiles-carry-audio-video-and-pdf.md), [ADR 0060](../decisions/0060-message-files-are-private-and-photos-audio-video-expire.md)). `-- --check` reports differences and changes nothing (exit 1 if any). `-- --max-file-size <bytes>` caps every bucket's limit, for a plan whose global limit is smaller. Never touches the ID bucket |
| `messages:sweep` | Runs the message files sweep once, as the API does hourly: deletes photos, audio and video past their 30 days and stamps `file_deleted_at`, and sends both people in a conversation the three-day notice ([ADR 0060](../decisions/0060-message-files-are-private-and-photos-audio-video-expire.md)). Deletes nothing when storage is not configured |
| `ids:purge` | Runs the ID retention passes once, as the API does hourly: deletes the images of IDs decided at least 7 days ago (not while an appeal is open), and ID objects older than a day that no row references. Refuses the second pass when the database is local and storage is hosted ([ADR 0057](../decisions/0057-new-accounts-are-verified-with-a-biliran-id.md)) |

---

## Admin

Sprint 1 admin operations:

**Grant administrator role**

```bash
npm --prefix backend run admin:grant -- <username>
```

The account must already exist (register through the app first). There is no
UI for role management — this script is how the first admin is created.

**Reset a forgotten password**

```bash
npm --prefix backend run admin:reset-password -- <username> <new-password>
```

Password must be at least 10 characters. Confirm the person's identity before
running this — email and phone are unverified in this sprint.

**Publish a creative profile**

Use the admin review queue at `/admin` once plan 0003 is running. Until then:

```sql
UPDATE creative_profiles SET status = 'published', updated_at = now()
WHERE slug = '<username>';
```

---

## Frontend

`npm --prefix frontend run <script>`, or from `frontend/`.

| Command | Does |
|---|---|
| `dev` | Vite on :5173, proxying `/api` to :4000 |
| `build` | `tsc -b` then `vite build` to `dist/` |
| `preview` | Serves the production build locally. Use to check the real bundle |
| `lint` | oxlint |

---

## Docker

| Command | Does |
|---|---|
| `docker compose ps` | Container status — look for `(healthy)` |
| `docker compose logs -f postgres` | Follow database logs |
| `docker compose down -v` | Stop and **delete the data volume** |

---

## Common sequences

**Fresh clone**

```bash
npm run setup
npm run db:up
npm run db:migrate
npm run db:seed
npm run dev:api     # and npm run dev:web in a second terminal
```

**After pulling schema changes**

```bash
npm run setup          # picks up new dependencies and env variables
npm run db:migrate
npm run db:seed        # only if reference data changed; always safe, never overwrites
```

**Before committing**

```bash
npm run typecheck
npm run lint
npm run build
```

The `commit-msg` hook runs on its own and rejects a message that credits an AI
tool. If it fires, delete the offending line and commit again — do not reach for
`--no-verify`, because CI runs the same check and a trailer that reaches GitHub
once is credited there permanently.

The `pre-commit` hook rejects a staged `.env` file — anything but
`.env.example`. Unstage it with `git restore --staged <file>`. The repository
is public, so a `.env` that reaches a pushed branch is exposed even though
`pr-audit` would later refuse it.

**Local database is a mess**

```bash
npm run db:reset && npm run db:migrate && npm run db:seed
```
