# Environment variables

Both services read `.env` from their own directory. `npm run setup:env` creates
them from the committed `.env.example` files.

`.env` is gitignored; `.env.example` is committed. **Add every new variable to
`.env.example`** with a safe placeholder in the same PR, or the next person's
setup breaks.

---

## Backend — `backend/.env`

Validated at boot by `src/config/env.ts`. A missing or malformed value exits the
process immediately with a message naming the field — it never surfaces as a
confusing runtime error inside a request handler.

| Variable | Required | Default | Notes |
|---|---|---|---|
| `NODE_ENV` | no | `development` | `development` \| `test` \| `production`. Controls log formatting and error verbosity |
| `PORT` | no | `4000` | Positive integer |
| `DATABASE_URL` | **yes** | — | Full `postgresql://` connection string. No default on purpose — a silent fallback to localhost in production is worse than a crash |
| `CORS_ORIGINS` | no | `http://localhost:5173` | Comma-separated. Parsed into an array. **Add the deployed frontend origin before going live** |
| `TRUST_PROXY_HOPS` | no | `1` | Proxies between the visitor and the API, 1 to 5. Rate limits find the visitor's address by it. `3` on Render ([how it was measured](./deployments.md#how-many-proxies)) |
| `LOG_LEVEL` | no | `info` | `fatal` \| `error` \| `warn` \| `info` \| `debug` \| `trace` |
| `SESSION_SECRET` | **yes** | — | Min 32 characters. Generate with `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"` |
| `SESSION_TTL_DAYS` | no | `30` | Session cookie and store TTL in days |
| `SUPABASE_URL` | **yes** | — | Project URL, e.g. `https://abc.supabase.co`. Used only by the backend storage client |
| `SUPABASE_SERVICE_ROLE_KEY` | **yes** | — | Service role secret from Settings → API. **Never** put this in `frontend/` or a `VITE_` variable |
| `SUPABASE_STORAGE_BUCKET` | no | `media` | Public bucket for avatars, organisation logos, offer images and video posters |
| `SUPABASE_ID_BUCKET` | no | `ids` | **Private** bucket for ID photos ([ADR 0057](../decisions/0057-new-accounts-are-verified-with-a-biliran-id.md)). A plain bucket name (lowercase letters, digits, `.`, `-`, `_`). Refused at boot if it equals `SUPABASE_STORAGE_BUCKET` in any letter case. The bucket must be private with a 10 MB file size limit and `image/webp, image/jpeg` allowed; until it is, ID uploads are refused and boot logs a warning |
| `MEDIA_UPLOAD_KINDS` | no | empty | Kinds besides images that accept uploads ([ADR 0046](../decisions/0046-offers-and-profiles-carry-audio-video-and-pdf.md)): a comma-separated list of `audio`, `video`, `document`. Empty or unset: images only. Set on staging first, and on production only once Supabase Pro is active there. Turning a kind off stops new uploads; published items stay |
| `MESSAGE_ATTACHMENTS` | no | off | `true` lets people attach photos, audio, video and PDFs to messages ([ADR 0060](../decisions/0060-message-files-are-private-and-photos-audio-video-expire.md)). Anything else, or unset: off. Set it only once `npm run media:buckets` has created the four private message buckets — on staging first, and on production once Supabase Pro is active there. Turning it off stops new files; files already sent stay readable, and the hourly sweep still deletes them at 30 days and sends the three-day notice |
| `TAXONOMY_EDITING` | no | off | `true` lets administrators change domains and crafts at `/admin/taxonomy`. Anything else, or unset: the page is read-only and the API refuses every change with `403 TAXONOMY_EDITING_OFF`. Migrations and the seed are not affected |
| `ID_HASH_SECRET` | no | — | Keys the HMAC that recognises a repeated ID number ([plan 0053](../plans/0053-id-verification-for-new-accounts.md), Step 1.7). At least 32 characters; blank means unset, and `.env.example` leaves it blank. A value containing `replace-me` is refused, so a placeholder can never key real hashes. Generate with `openssl rand -hex 32`, a different value per environment. **Never rotate it**: a new secret makes every stored hash unmatchable. Unset: boot logs a warning and ID decisions that need a number answer 503 — since plan 0053 Phase 5, no new account can be verified with an ID number |
| `SENTRY_DSN` | no | — | Sentry DSN for the API's error reports ([ADR 0053](../decisions/0053-errors-are-reported-to-sentry-without-personal-data.md)). Empty or absent: nothing is reported, everything else works |
| `RENDER_GIT_BRANCH` | no | — | **Set by Render, never by hand.** Names the environment errors are reported under: `production` branch → production, any other → staging, absent → local |
| `RENDER_GIT_COMMIT` | no | — | **Set by Render, never by hand.** Its first 12 characters are the release in error reports, matching the frontend's build id |
| `RENDER_EXTERNAL_URL` | no | — | **Set by Render, never by hand.** This service's own address. Shared links and preview images are written with it |

Local default:

```bash
NODE_ENV=development
PORT=4000
DATABASE_URL=postgresql://bilikha:bilikha@localhost:5432/bilikha
CORS_ORIGINS=http://localhost:5173
TRUST_PROXY_HOPS=1
LOG_LEVEL=debug
SESSION_SECRET=replace-me-with-64-hex-characters-minimum-32-chars
SESSION_TTL_DAYS=30
SUPABASE_URL=https://your-project-ref.supabase.co
SUPABASE_SERVICE_ROLE_KEY=replace-me-with-service-role-key
SUPABASE_STORAGE_BUCKET=media
SUPABASE_ID_BUCKET=ids
ID_HASH_SECRET=
SENTRY_DSN=
```

### Production notes

- `DATABASE_URL` on a managed host usually needs `?sslmode=require`.
- `CORS_ORIGINS` must list every origin that will call the API — the web app,
  and later any mobile wrapper's origin. A missing entry fails as a CORS error
  in the browser, not as a server error, which is easy to misdiagnose.
- `LOG_LEVEL=info` in production. `debug` will log request bodies at volume.
- Connection pool size is set in code (`src/db/index.ts`), not by environment:
  10 in production, 5 otherwise. Managed Postgres tiers cap total connections
  well below what a naive default opens.
- `SUPABASE_SERVICE_ROLE_KEY` is a full read-write bypass of every storage
  policy. It must exist only in the backend environment — never in the frontend
  bundle, never in a response body.

---

## Frontend — `frontend/.env`

Vite exposes only variables prefixed `VITE_`, and **inlines them into the bundle
at build time**. Anything here is public. Never put a secret in this file.

| Variable | Required | Default | Notes |
|---|---|---|---|
| `VITE_API_BASE_URL` | no | `/api/v1` | Relative by default so the Vite dev proxy and same-origin production both work |
| `VITE_SENTRY_DSN` | no | — | Sentry DSN for browser error reports ([ADR 0053](../decisions/0053-errors-are-reported-to-sentry-without-personal-data.md)). Empty: the reporting code never loads. Public by design — a DSN can submit events, not read them. The environment comes from the branch, not from here |
| `VITE_PRODUCTION_ORIGIN` | no | — | The live site's address, for the staging banner's link. Set on staging only; empty: the banner has no link |

Local default:

```bash
VITE_API_BASE_URL=/api/v1
VITE_SENTRY_DSN=
VITE_PRODUCTION_ORIGIN=
```

### When to change it

Leave it relative if the frontend and API are served from the same origin —
this keeps cookies first-party, which matters for session auth.

Set an absolute URL only if they are deployed to different origins:

```bash
VITE_API_BASE_URL=https://api.bilikha.ph/api/v1
```

Doing that also requires the frontend origin in the backend's `CORS_ORIGINS`,
and makes session cookies cross-site — which Safari and mobile browsers
increasingly restrict. Prefer same-origin.

---

## Adding a variable

1. Add it to the service's `.env.example` with a safe placeholder
2. Backend only: add it to the zod schema in `src/config/env.ts` with a sensible
   default, or make it required if there is no safe default
3. Add a row to the table above
4. Tell the team — existing `.env` files are never overwritten, so everyone
   re-runs `npm run setup:env` or adds it by hand
