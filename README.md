# NewsPulse AI

**Less noise. More perspective.** A personalized news reader with a distraction-free feed, persistent saved stories, and transparent simulated intelligence.

Built for the Quantiphi Vibe Coding Challenge. The application keeps news aggregation, validation, summaries, question answering, and recommendation scoring on the Express server. React handles presentation and interactions.

> **Current verification:** the application runs end to end with **MongoDB Atlas** (and local MongoDB) plus **live GNews** headlines. GNews and NewsAPI integrations are implemented and tested using controlled provider responses; authenticated GNews requests have been verified successfully with real headlines across Technology, Finance, Global, and Sports. NewsAPI remains fixture-tested because no NewsAPI key was supplied. No external LLM is used or required.

![NewsPulse AI with live GNews headlines](docs/live-desktop.jpg)

## Quick start

Requires **Node.js 22+**, npm, and MongoDB 8 (local installation, Docker, or Atlas). Development was verified on macOS with Node 24.12.0 and MongoDB 8.0.15.

```bash
git clone https://github.com/Athar786-Ali/quantiphi-news-aggregator.git
cd quantiphi-news-aggregator
npm ci
cp backend/.env.example backend/.env
```

Choose **one** MongoDB option:

```bash
# A: mongod already installed; starts an isolated instance on port 27019.
npm run db:start

# B: Docker already installed and running.
docker compose up -d

# C: Set MONGODB_URI in backend/.env to your MongoDB Atlas connection string.
# Grant your database user read/write access and allow your development IP.
```

Then start both applications:

```bash
npm run dev
```

- Frontend: **http://127.0.0.1:5173**
- Backend: **http://127.0.0.1:4000/api/health**
- Demo mode is enabled in `backend/.env.example`; no news key is needed for this explicit demonstration mode.
- Use the same hostname (`127.0.0.1`) consistently so the anonymous user cookie remains consistent.
- Stop development servers with Ctrl+C. Stop the project-owned native database with `npm run db:stop`; for Docker, use `docker compose down`.

A built frontend can also be served by Express:

```bash
npm run build
npm start
# Open http://127.0.0.1:4000
# If using this mode for browser writes, set CLIENT_ORIGIN=http://127.0.0.1:4000 in backend/.env.
```

Do not run `npm start` alongside the development backend on the same port. For a public deployment, put Express behind HTTPS, set `NODE_ENV=production`, configure a private `COOKIE_SECRET`, and set `CLIENT_ORIGIN` to the HTTPS application origin. The supplied server binds to loopback and expects a reverse proxy for deployment.

## Requirement coverage

| Requirement                            | Implementation                                                                  | Verification                                                                 |
| -------------------------------------- | ------------------------------------------------------------------------------- | ---------------------------------------------------------------------------- |
| Infinite scrolling feed                | IntersectionObserver, server pagination, stable snapshot token, in-flight guard | Browser: 8 → 16 → 24 stories; API: 32 unique stories                         |
| Thumbnail, headline, source, timestamp | Responsive editorial cards, local fallback artwork                              | Desktop and mobile browser checks                                            |
| Sticky category tabs                   | All, Technology, Finance, Global, Sports; server filtering                      | All four categories tested                                                   |
| Reading mode                           | Native dialog, body text, source notice, original link for live articles        | Open/close, Escape, history and bookmark controls tested                     |
| News aggregation                       | GNews and NewsAPI adapters, normalized article model, URL deduplication         | GNews live HTTP 200 verified; both adapters and failure paths fixture-tested |
| MongoDB persistence                    | Users, articles, bookmarks, history; signed anonymous cookie                    | Real MongoDB integration tests                                               |
| User-specific saved data               | Server derives user ID only from signed HttpOnly cookie                         | Two independent users tested                                                 |
| Three-bullet summary                   | Extractive sentence ranking, redundancy reduction, asynchronous simulation      | All 32 synthetic articles and short/empty text tested                        |
| Extra feature 1                        | Article-specific context-grounded Q&A                                           | Suggested and unsupported questions tested                                   |
| Extra feature 2                        | Personalized news briefing                                                      | Cold start, preference weights, deduplication tested                         |
| Server business logic                  | Filtering, validation, normalization, summaries, retrieval, ranking             | Implemented in backend services/routes                                       |
| Meaningful commits                     | Milestone commits for setup, adapters, APIs, UI, tests, docs                    | Inspect `git log --oneline`                                                  |

## Features and usage

1. Browse **Discover** and switch categories. Scroll to load the next page; the manual Load more control is also available.
2. Select **Summarize** on a card. The description is replaced with exactly three source-grounded bullets. Select **Collapse summary** to restore the description.
3. Open a story to read its available body. Use **Bookmark story** or **Add to history**. History is explicit, so accidentally opening a card does not count as reading it.
4. Open **Ask AI** in the reader. Ask a suggested question or enter a question about the source. The assistant retrieves source passages and declines unsupported questions.
5. Visit **My briefing**. Bookmarks contribute three preference points; reading history contributes one. Recency and an unread bonus help rank recommendations. New users receive a balanced selection across available categories.
6. Revisit **Bookmarks** and **Reading history** after refreshing. Data is stored in MongoDB, not localStorage.

The UI includes skeleton loading, empty/error/retry states, image fallback, pending action states, keyboard focus, native dialog focus containment, Escape close, and reduced-motion support. Clearing cookies creates a new anonymous profile; there is no account recovery or cross-device sync.

## Environment configuration

Copy `backend/.env.example` to `backend/.env`. Backend scripts load this ignored file directly. Never commit `backend/.env`.

| Variable             | Purpose                                                  | Default/example                                                                |
| -------------------- | -------------------------------------------------------- | ------------------------------------------------------------------------------ |
| `MONGODB_URI`        | Real MongoDB connection string                           | `mongodb://127.0.0.1:27019/newspulse`                                          |
| `DEMO_MODE`          | Explicitly select synthetic articles                     | `true`; set `false` for live providers                                         |
| `CACHE_TTL_MINUTES`  | Provider and edition cache lifetime, at least 20 minutes | `60`                                                                           |
| `GNEWS_DAILY_BUDGET` | Persisted UTC-day GNews request cap, at most 100         | `90`                                                                           |
| `GNEWS_API_KEY`      | GNews API key, backend only                              | Empty                                                                          |
| `NEWSAPI_KEY`        | NewsAPI API key, backend only                            | Empty                                                                          |
| `PORT`               | Express port                                             | `4000`                                                                         |
| `CLIENT_ORIGIN`      | Allowed browser origin for API mutations                 | `http://127.0.0.1:5173`                                                        |
| `COOKIE_SECRET`      | Signed anonymous identity cookie secret                  | Local-only development fallback; at least 32 characters required in production |
| `NODE_ENV`           | Production security configuration                        | `development`                                                                  |

The Vite development proxy targets port 4000. Update `frontend/vite.config.js` if changing the backend port. Restart the backend after editing `backend/.env`; file watching does not reload environment variables automatically.

### Live news

Obtain a key from [GNews](https://gnews.io/) or [NewsAPI](https://newsapi.org/). Set one or both keys, set `DEMO_MODE=false`, and restart. When both are configured, results are merged and deduplicated. The backend never silently falls back to synthetic content on provider failure.

Provider adapters follow the official [GNews top-headlines documentation](https://docs.gnews.io/endpoints/top-headlines-endpoint) and [NewsAPI top-headlines documentation](https://newsapi.org/docs/endpoints/top-headlines). GNews fetches up to 10 stories per category per snapshot, compatible with the documented free-plan result limit. NewsAPI requests up to 100 per category. Actual availability depends on the account, quota, and provider plan.

Category mapping: Tech → technology, Finance → business, Sports → sports, Global → GNews world / NewsAPI general. All combines those four category snapshots. NewsAPI's general category is an approximation of global coverage, and its headlines use `country=us`.

## Architecture

```mermaid
flowchart LR
    UI[React reader] -->|Same-origin API via Vite proxy| API[Express routes]
    API --> V[Zod validation + signed cookie identity]
    V --> F[Feed and article service]
    F --> C[60-minute stable snapshot cache]
    F --> P[GNews / NewsAPI adapters]
    F --> D[Explicit synthetic demo provider]
    V --> AI[Extractive summary + grounded retrieval]
    V --> B[Personalized briefing ranking]
    F --> M[(MongoDB)]
    V --> M
    B --> M
```

### Technology stack

- React 19, Vite 7, Tailwind CSS 4 with custom editorial CSS, Lucide React icons.
- Node.js, Express 5, native `fetch`, Zod validation.
- MongoDB and Mongoose 8.
- Helmet, CORS, signed cookies, express-rate-limit.
- Node's built-in test runner, Supertest, Prettier.
- npm workspaces and a committed lockfile; no paid AI dependency.

### Directory structure

```text
backend/
  src/
    app.js                  REST routing and request validation
    server.js               Connection lifecycle and HTTP startup
    config.js               Environment configuration
    middleware/             Error handling, readiness, user identity
    models/                 MongoDB schemas and indexes
    providers/              GNews/NewsAPI adapters, normalization, demo data
    services/               Feed snapshots and simulated intelligence
  tests/                    Unit and real-MongoDB integration tests
frontend/
  src/
    App.jsx                 Navigation and server-driven feed orchestration
    components/             Article cards and reading/chat dialog
    services/api.js         API transport
    styles.css              Responsive editorial styles
  public/images/            Original SVG demonstration artwork
scripts/mongo.mjs           Project-owned local MongoDB start/stop helper
docs/                       Actual browser screenshots and test record
README.md                   Setup and technical documentation
VIVA.md                     Interview explanation and questions
```

### Backend request flow and pagination

1. Security middleware limits JSON body size and checks browser origins.
2. MongoDB readiness is checked. A signed opaque cookie identifies the anonymous user.
3. Zod validates request parameters or bodies; no caller-provided user ID is accepted for mutations.
4. The feed service fetches configured category providers concurrently, normalizes URLs/text, creates deterministic IDs, deduplicates, sorts, and upserts durable article snapshots.
5. A random snapshot token identifies an immutable, sorted edition for 60 minutes. Subsequent page requests pass that token, so upstream changes cannot reshuffle page boundaries. Concurrent initial requests share a single in-flight build.
6. The server slices that bounded edition into pages and returns `hasMore`, `nextPage`, and `snapshot`. React requests pages without sorting or filtering articles itself.
7. Expired or unknown snapshots return HTTP 410 with a refresh message. Refresh reuses a still-valid edition to protect provider quotas. After 60 minutes, a fresh edition is fetched.

The feed is intentionally bounded by the first provider result window for each category. It does not crawl every upstream page. This provides stable pagination and controlled quota usage. On the first live All request, up to four category requests per configured provider are needed; category tabs and briefings reuse them. GNews requests are serialized at least 1.1 seconds apart. Provider responses and an atomic daily request counter are stored in MongoDB, so restarting the application does not reset them. The default 90-request UTC-day cap leaves a margin below the free plan’s 100 requests. This cap tracks this application’s requests only; requests from other tools using the same key are not visible to it. A completely failed category has a 60-second retry cooldown. A partial provider outage returns available articles with an explicit warning.

### Database schema

| Collection | Contents / indexes                                                                  |
| ---------- | ----------------------------------------------------------------------------------- |
| Users      | UUID `_id`, creation/update timestamps                                              |
| Articles   | Stable string `_id`, normalized text and source metadata, timestamps                |
| Bookmarks  | `userId`, article reference, saved timestamp; unique `(userId, articleId)`          |
| History    | `userId`, article reference, latest reading timestamp; unique `(userId, articleId)` |

Bookmarks and history also index `(userId, accessedAt descending)`. Repeated bookmark additions are idempotent, including concurrent duplicate requests. Reading an existing history entry updates its timestamp. Stored articles remain available after feed expiry or application restart. The saved lists currently return the newest 500 entries.

## API

Success payloads are JSON objects; failures use `{ "error": { "code": "...", "message": "..." } }`. Validation errors also include field details.

| Method | Endpoint                      | Input / result                                                                             |
| ------ | ----------------------------- | ------------------------------------------------------------------------------------------ |
| GET    | `/api/health`                 | Database readiness, mode, configured providers; no credentials                             |
| GET    | `/api/articles`               | `category`, `page` (1–1000), `limit` (1–30), optional snapshot UUID; articles + pagination |
| GET    | `/api/articles/:id`           | Durable normalized article                                                                 |
| POST   | `/api/articles/:id/summarize` | `{}`; three bullets, method, insufficiency flag                                            |
| POST   | `/api/articles/:id/ask`       | `{question, previousQuestion?}`; answer, evidence, supported flag                          |
| GET    | `/api/bookmarks`              | Current user's saved articles                                                              |
| POST   | `/api/bookmarks`              | `{articleId}`; idempotent save                                                             |
| DELETE | `/api/bookmarks/:id`          | Current user's bookmark only                                                               |
| GET    | `/api/history`                | Current user's reading history                                                             |
| POST   | `/api/history`                | `{articleId}`; insert or update reading time                                               |
| GET    | `/api/briefing`               | Highlights, preference scores, recommendations, reasons                                    |

Examples, with an anonymous cookie retained between requests:

```bash
curl -c cookies.txt 'http://127.0.0.1:4000/api/articles?category=tech&limit=8'
# Replace ARTICLE_ID with an id returned above.
curl -b cookies.txt -H 'Content-Type: application/json' \
  -d '{"articleId":"ARTICLE_ID"}' http://127.0.0.1:4000/api/bookmarks
curl -b cookies.txt -X POST http://127.0.0.1:4000/api/articles/ARTICLE_ID/summarize
curl -b cookies.txt -H 'Content-Type: application/json' \
  -d '{"question":"Who is involved?"}' http://127.0.0.1:4000/api/articles/ARTICLE_ID/ask
```

Use a temporary location for `cookies.txt` and do not commit session cookies. Article IDs must be 24 lowercase hexadecimal characters. Status codes include 200/201, 400, 403, 404, 410, 413, 429, 500, and 503.

## Simulated intelligence

### Three-bullet summary

The server cleans source text, splits sentences, removes duplicate units, tokenizes, ignores common stop words, and ranks sentences by keyword frequency plus headline-token relevance. Length normalization prevents long sentences from dominating. Token-overlap checks remove redundant selections. The highest-ranking three sentences are presented in source order with a short asynchronous delay. Long selections are clipped to 300 characters. If fewer than three distinct facts are available, the remaining bullets explicitly state that information is insufficient.

### Article Q&A — extra feature 1

Suggested broad questions retrieve article highlights. Specific questions use token coverage to rank source sentences; questions need at least 60% token coverage. Narrow intent rules support “Who is involved?” and “Why is this important?”. Pronoun-based follow-ups can include the previous question. Responses quote available source information rather than generating new facts. Unmatched questions receive an explicit insufficiency answer. This is simple extractive retrieval, not a general-purpose LLM or a reliable semantic reasoner.

### Personalized briefing — extra feature 2

Per-category preference = `3 × bookmark count + 1 × history count`. Each candidate receives that preference plus `2 / (1 + ageHours / 24)` for recency and `0.5` if unread. Stories are deduplicated before ranking. Six recommendations include source-derived highlights and explanations. With no activity, the server first selects one story from each available category, then fills the remaining slots.

## Testing

```bash
npm test                  # Unit tests; no database required
npm run test:integration  # Real MongoDB required
npm run build             # Frontend production build
npm run format:check      # Source/document formatting
```

Integration tests create a uniquely named `newspulse_test_*` database on `MONGODB_URI`, then remove **only that generated database**. The configured database user must be permitted to create/drop this test database. Tests never drop the normal `newspulse` application database.

Actual recorded results: **13 unit tests passed; 20 integration tests passed; production build passed.** Authenticated GNews fetching and live browser workflows also passed. Tests cover normalization, URL safety, provider failures, all-category pagination, summaries, unsupported questions, recommendation ranking, real database writes, concurrent duplicate prevention, per-user isolation, reconnection, request validation, and rate limits. See [the verification record](docs/TESTING.md) for browser checks and explicit unverified integrations.

![Mobile layout](docs/mobile.jpg)

## Security and reliability

- API keys and MongoDB credentials exist only in server environment variables.
- Git ignores `backend/.env`, dependency folders, build output, runtime database files, and logs.
- Signed opaque HttpOnly, SameSite cookies identify users; production additionally requires Secure cookies and a strong secret.
- Zod validates request parameters and bodies; JSON is limited to 16 KB.
- CORS and origin checks restrict browser writes; Helmet sets security headers.
- Summarization and Q&A share a 30-request/minute/IP limit.
- Provider requests have an eight-second timeout. Upstream bodies/errors containing secrets are not logged or returned.
- Only fixed provider endpoints are fetched. User-supplied URLs are not fetched by the backend.
- Article URLs accept HTTP(S) only. React renders source text without injecting HTML.
- Local MongoDB binds only to loopback. For deployment, use authenticated MongoDB over TLS and HTTPS in front of Express.

## Decisions, trade-offs, and limitations

- Anonymous cookies avoid unnecessary account setup; clearing cookies loses access to that identity. There is no authentication recovery, cross-device synchronization, or account management.
- Real MongoDB is mandatory. Database outages produce actionable 503 responses instead of silently replacing persistence with memory/localStorage.
- Demo stories and artwork are original fictional examples. They are labeled in the banner, cards, and reading view; their timestamps are fixed demonstration metadata.
- Full copyrighted article bodies are not scraped. Provider content can be truncated or absent; live articles link to the original publisher.
- GNews authentication, real headline fetching, and MongoDB Atlas persistence/integration tests have been verified. NewsAPI authentication and exhaustive provider plan behavior remain unverified. Adapter unit tests use controlled responses; live GNews checks are recorded separately.
- Edition snapshot tokens and AI rate-limit counters are process-local; upstream provider caches and daily GNews budget counters persist in MongoDB. Restarting invalidates active feed tokens; MongoDB data remains. Multi-instance deployment would need shared cache/rate limiting.
- The finite provider window favors predictable pagination and quota control over exhaustive news archives. Global coverage varies by provider.
- English token matching is deliberately simple. Summaries may miss nuance, and Q&A may decline paraphrased questions or return related passages rather than a complete answer.
- Saved lists are capped at 500 entries. Article/profile retention, garbage collection, and saved-list pagination are future work.
- Health reports configuration and database readiness; it does not spend provider quota probing upstream health.

Potential improvements: authenticated accounts, source preferences, persistent shared snapshots, multilingual sentence analysis, production observability, background refresh with quota budgeting, and an optional real LLM with grounded citations and output validation.

## Interview preparation

See [VIVA.md](VIVA.md) for the request lifecycle, algorithms, trade-offs, and 20 likely technical questions grounded in this implementation.
