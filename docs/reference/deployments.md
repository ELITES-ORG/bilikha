# Deployments

Live environments and the settings that are not obvious from the code.

**No secret values appear here.** This records variable *names* and where they
live, never their contents. Secrets exist only in each host's dashboard.

Set up by following [plan 0002](../plans/0002-deployment.md), then split into
staging and production by [plan 0039](../plans/0039-staging-and-production.md),
then moved to Render alone by
[ADR 0062](../decisions/0062-everything-runs-on-render-one-service-per-environment.md).

---

## Live URLs

| | Production | Staging |
|---|---|---|
| Website and API | <https://bilikha-app.onrender.com> | <https://bilikha-staging.onrender.com> |
| Branch | `production` | `main` |
| Database | Supabase `bilikha-production` | Supabase `BILIKHA` (the original project) |

Repository: <https://github.com/ELITES-ORG/bilikha> (public).

Two complete stacks, nothing shared between them — see
[ADR 0042](../decisions/0042-main-is-staging-production-is-a-branch.md). The
original deployment became staging and kept its data; production started from
an empty database.

### Releasing

The full procedure — checks before, the command, what success and failure look
like, rolling back — is [Release to production](../guides/release-to-production.md).
In short: every merge to `main` deploys to staging, and production changes only
by fast-forwarding the `production` branch to a commit already on `main`:

```bash
git fetch origin
git push origin origin/main:production
```

Never `--force`, never commit to `production` directly, never merge from it.
Rulesets on GitHub block force-pushes and deletion, accept only commits CI has
already passed, and let only reyxdz update the branch
([ADR 0043](../decisions/0043-only-reyxdz-merges-and-releases.md)).

No ruleset can require the released commit to be on `main` already, so the
**Release guard** workflow checks it after every push to `production` and fails
— with an email to whoever pushed — if it is not. The command above can never
trip it; it catches the wrong ref pushed by mistake. Its run summary has the
recovery: roll back in Render, get that exact commit onto `main` with a merge
commit (reverting it there if it should not ship), then release from `main`.

---

## The arrangement

```
browser
   │
   ▼
bilikha-app.onrender.com            Render — Express (Singapore)
   │   /            the website, from frontend/dist
   │   /api/v1      the API
   │   /e/<id>      error reports, passed on to Sentry
   ▼
aws-0-ap-southeast-1                Supabase — Postgres 17 (Singapore)
   .pooler.supabase.com
```

Staging is the same shape: `bilikha-staging.onrender.com` → the original
Supabase project.

**The website and the API must stay on one address.** On two, the session
cookie would need `SameSite=None`, making it a third-party cookie that Safari
blocks and Firefox isolates. So `VITE_API_BASE_URL` must stay **relative**
(`/api/v1`).

`backend/src/modules/site/` serves the website: the files, the fallback to
`index.html`, the cache headers, the crawler rule and `/e`. It runs before the
session middleware, so a page never costs a database read.

### Which environment is this?

The branch decides, in the browser and on the API: `production` is production,
any other branch is staging, no branch is a laptop. Everything but production
shows the "Staging" banner and sends `X-Robots-Tag: noindex`.

### Link previews for crawlers

`/creatives/:slug` and `/offers/:id` answer with a small preview page **only**
when the `User-Agent` names a preview crawler (`facebookexternalhit`, `Facebot`,
`Twitterbot`, `Slackbot`, `WhatsApp`, `TelegramBot`, `Discordbot`,
`LinkedInBot`). People, including Messenger's in-app browser, get the app
([ADR 0056](../decisions/0056-link-previews-come-from-a-crawler-only-html-endpoint.md)).
To check one: `curl -A "facebookexternalhit/1.1" <site>/creatives/<slug>`. If
Facebook keeps an old card, run the link through its
[Sharing Debugger](https://developers.facebook.com/tools/debug/) and press
**Scrape Again**.

---

## Where everything is

| Place | Top level | Inside it |
|---|---|---|
| GitHub | organisation **ELITE SYS** (`ELITES-ORG`) | one repository per product |
| Render | workspace **Elite Sys** | one project per product, each with **Production** and **Staging** |
| Supabase | organisation **Elite Sys** | `<product>-production` and `<product>-staging` |

All three are signed in to with the `elites-adm` GitHub account.

### Adding another product

1. Give its repository a `render.yaml`: copy Bilikha's and change the project
   name, the service names (`<product>-app`, `<product>-staging`), the addresses
   and the variables.
2. Supabase → **Elite Sys** → **New project**, twice, named as above, in
   Singapore.
3. Render → workspace **Elite Sys** → **Blueprints** → **New Blueprint
   Instance** → the repository. Render creates the project and asks for the
   secrets.

Check the [free limits](#free-tier-behaviour) first: Bilikha already uses both
free Supabase projects, and every free Render service shares one set of hours.

---

## Render

Every setting is in `render.yaml` at the root of the repository. A merge to
`main` that changes it applies to **both** environments at once.

| Setting | Production | Staging |
|---|---|---|
| Service | `bilikha-app` | `bilikha-staging` |
| Branch | `production` | `main` |
| Deploys | once CI and the release guard pass | on every merge |

A service's `onrender.com` address is fixed when it is created. If the name is
taken, Render adds characters to it, and the addresses in `render.yaml`,
`.github/workflows/keep-awake.yml` and these docs must be changed to match.

These are typed into the dashboard and nowhere else. **No secret is shared
between environments:**

| Name | Notes |
|---|---|
| `DATABASE_URL` | Supabase **session pooler**, with `?sslmode=require` |
| `SUPABASE_URL` | Project URL (`https://<ref>.supabase.co`). Optional: if absent the API still boots and images are simply disabled |
| `SUPABASE_SERVICE_ROLE_KEY` | Service role secret — never the anon key. Optional, as above |
| `ID_HASH_SECRET` | `openssl rand -hex 32`, **a different value on each service**. **Never rotate it** — a new secret makes every stored ID-number hash unmatchable. Without it no new account can be verified with an ID number |
| `SENTRY_DSN` | The `bilikha-api` DSN, the same on both services — see [Sentry](#sentry--error-reports). Optional |
| `VITE_SENTRY_DSN` | The `bilikha-web` DSN, the same on both. Optional. Put into the website when it is built, so a change needs a redeploy |
| `MEDIA_UPLOAD_KINDS`, `MESSAGE_ATTACHMENTS`, `TAXONOMY_EDITING` | Not in `render.yaml`. Added by hand where they are switched on — see [Environment variables](./environment.md) |

`SESSION_SECRET` is made by Render, different on each service. The ID bucket is
**private**, 10 MB, `image/webp, image/jpeg`, no policies; ID uploads are
refused until it is.

**Never set `PORT`.** Render provides it; overriding it breaks routing.

### How many proxies

`TRUST_PROXY_HOPS` is `3`: Cloudflare and Render's own proxies stand between the
visitor and the API. Too low, and strangers share one sign-in limit. Too high,
and anyone can forge an address to escape it.

It was measured on 2026-12-28 with sign-ins for a username that does not exist.
At `2`, the `RateLimit` header's `remaining` jumped about, because the address
counted was Cloudflare's. To check it: send four such sign-ins from one
connection, two of them with a made-up `X-Forwarded-For`. `remaining` must drop
by exactly one each time.

### Why `--include=dev`

Render sets `NODE_ENV=production`, so npm omits `devDependencies` — and
`typescript`, `vite`, `tsx`, and `drizzle-kit` all live there. Without the flag
the build fails at `tsc: not found`, which reads like a broken project rather
than a missing flag.

### Migrations run on every deploy

The build command applies migrations and re-seeds, after everything has been
built. The seed is idempotent (upserts on slug), so this is safe. The tradeoff
is that a bad migration blocks a deploy.

---

## Supabase — database

| Setting | Value |
|---|---|
| Projects | `bilikha-production` and `BILIKHA` (staging), in organisation **Bilikha** until they are transferred to **Elite Sys**. A transfer keeps the address, the keys and the data |
| Region | Southeast Asia (Singapore), `ap-southeast-1` |
| Connection | **Session pooler**, port 5432 |
| Data API | **Disabled**, on both |
| GitHub integration | Not connected |

### Session pooler, specifically

- **Direct connection** is IPv6-only without the paid IPv4 add-on.
- **Transaction pooler** (6543) does not support prepared statements, which
  `postgres.js` uses by default — it would need `prepare: false`.
- **Session pooler** (5432 on the pooler host) is IPv4 and supports prepared
  statements, so the database code works unchanged.

### The Data API is off on purpose

Supabase enables PostgREST and "automatically expose new tables" by default.
Left on, every table — including `users` with its password hashes — becomes
readable over the internet with the anon key, which is designed to be public.
Nothing here uses it; the API connects over the Postgres wire protocol.

**Do not enable it.** Supabase is a Postgres host, nothing more. In particular
do not wire up Supabase Auth — see
[ADR 0013](../decisions/0013-username-password-auth-sprint-1.md).

---

## Sentry — error reports

What reaches it, and what never does:
[ADR 0053](../decisions/0053-errors-are-reported-to-sentry-without-personal-data.md).

| Setting | Value |
|---|---|
| Plan | Developer (free) |
| Projects | `bilikha-web` (Browser JavaScript) and `bilikha-api` (Node.js) |
| Environments | `production`, `staging`, `local` — set by the code, not by a variable |
| Alerts | Filtered to the `production` environment |

**One project per side, not per environment.** Staging and production send to
the same DSN and are told apart by the environment on every report — decided
by Render's `RENDER_GIT_BRANCH`, which cannot be set wrongly by hand. Filter the issue list to
`production` and staging noise never hides a production problem. If staging
ever threatens the free plan's monthly quota, give it its own projects and DSNs;
the code does not change.

On **both** projects, when they are created:

- Settings → Security & Privacy → **Prevent Storing of IP Addresses**: on.
- Settings → Security & Privacy → **Data Scrubber** and **Use Default
  Scrubbers**: on (the default). A second net behind the code's own scrubbing.

### `/e` — browser reports through our own domain

Brave and most ad-blockers block `sentry.io`, so the browser posts reports to
`/e/<project id>` on the site itself, and the server forwards them to
`o4512218682359808.ingest.us.sentry.io` — the `elites-jh` organisation.

The organisation is written in two places — `TUNNEL_HOST` in
`backend/src/modules/site/site.ts` and in
`frontend/src/lib/error-reporting-client.ts` — and a test fails if they differ.
A new DSN from the **same** organisation needs no change. A DSN from a
**different** organisation is sent straight to Sentry, past nothing, until both
places are updated.

Not set up: **source maps.** Browser stack traces arrive minified. Uploading
maps needs an auth token in both Render builds; see the ADR's consequences.

### Checking it works

Signed in as an administrator on the environment being checked, both from the
browser console:

- **API:** `fetch('/api/v1/admin/error-check', { method: 'POST' })`. Answers
  500; `bilikha-api` gets *Deliberate error check, sent by an administrator*.
- **Frontend:**
  `setTimeout(() => { throw new Error('Deliberate error check from the console') })`.
  `bilikha-web` gets it, with the route as `:param` wherever the URL had a slug
  or an id. Reload before checking again: identical consecutive errors are
  deduplicated.

Each should arrive under the right environment, with no cookie, no request
body and no URL — only the route pattern. **Contexts → User** shows only
*Geography: Not collected*. A real city there means the location placeholder
has stopped working (ADR 0053).

---

## Free-tier behaviour

| Limit | Effect |
|---|---|
| Render spins down after ~15 min idle | The next visitor sees nothing for about a minute: the website is on the same server |
| Supabase pauses after ~7 days idle | Database unreachable until resumed manually |
| Render free hours | 750/month **for the whole workspace**. Running out suspends every free service in it until the next month. One service kept awake all month uses ~744 |

`.github/workflows/keep-awake.yml` is **scheduled** to hit production's
`/api/v1/health/ready` every 10 minutes during Philippine waking hours, which
would keep Render awake and put a query through to Postgres. **It does not keep
production awake in practice.** GitHub runs scheduled workflows best-effort:
from 23 September to 4 October 2026 it ran 4 or 5 times a day in total, hours
apart, against about 103 scheduled runs a day. Production sleeps between them,
and visitors see the cold-start screen. What replaces it — Render Starter or an
external pinger — is undecided; see
[#21](https://github.com/ELITES-ORG/bilikha/issues/21). **ID verification
depends on it:** the hourly pass that deletes ID photos 7 days after their
decision runs inside the API, and a minute after every start, so on a sleeping
instance it runs at the next wake. reyxdz accepted that on 2026-12-28
([ADR 0062](../decisions/0062-everything-runs-on-render-one-service-per-environment.md));
no ID can be opened after the 7 days either way. The workflow still fails
loudly when the API is down, so it stays as a monitor.

**Staging is scheduled once a day only.** It shares production's 750 hours, and
nobody is waiting on staging, so it sleeps and its first request after idle
takes about a minute. The daily ping is there
to stop the staging database pausing; it is subject to the same best-effort
scheduling, so it may not fire every day.

Supabase's free plan allows two active projects for each person who owns or
administers them, across all their organisations. Production and staging use
both.

**Budget ~$7/month for Render's starter instance before any stakeholder demo.**
A link that hangs for a minute is the whole first impression.

---

## Deploying

Pushes to `main` deploy staging; pushes to `production` deploy production
(see [Releasing](#releasing)). Render rebuilds only when `backend/`,
`frontend/` or the root `package.json` changes.

To roll back: Render → the service → Events → *Rollback* on a previous deploy.

---

## Not yet set up

| Item | Why it matters |
|---|---|
| Database backups | Supabase free retains very little. Needed before real accounts |
| Custom domain | The `onrender.com` address cannot be changed or taken elsewhere |
