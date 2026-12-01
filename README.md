# NewsPulse AI

**Less noise. More perspective.** A full-stack personalized news aggregator with a distraction-free editorial reader, persistent MongoDB-backed bookmarks and reading history, and transparent simulated intelligence.

[![React](https://img.shields.io/badge/React-19-149eca?logo=react&logoColor=white)](https://react.dev/)
[![Vite](https://img.shields.io/badge/Vite-7-646cff?logo=vite&logoColor=white)](https://vite.dev/)
[![Node.js](https://img.shields.io/badge/Node.js-22%2B-339933?logo=nodedotjs&logoColor=white)](https://nodejs.org/)
[![Express](https://img.shields.io/badge/Express-5-000000?logo=express&logoColor=white)](https://expressjs.com/)
[![MongoDB](https://img.shields.io/badge/MongoDB-Atlas%20%7C%208.0-47A248?logo=mongodb&logoColor=white)](https://www.mongodb.com/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-4-06B6D4?logo=tailwindcss&logoColor=white)](https://tailwindcss.com/)
[![Zod](https://img.shields.io/badge/Validation-Zod_4-3E67B1)](https://zod.io/)

> **Verification & AI Disclosure:** End-to-end persistence and live news aggregation are verified with **MongoDB Atlas** (`newspulse` database) and **live GNews** headlines across Technology, Finance, Global, and Sports. **NewsAPI** integration is implemented and fixture-tested, and remains unverified against live NewsAPI credentials. All AI features (**3-bullet summarization**, **article Q&A**, and **personalized briefing**) use **deterministic server-side extractive NLP and ranking simulation**—no external LLM API is called or required.

![NewsPulse AI with live GNews headlines](docs/live-desktop.jpg)

---

## Problem Statement & Solution Overview

Modern news feeds often suffer from cluttered interfaces, shifting pagination during infinite scroll, duplicate syndicated stories, client-side business logic that leaks API keys, and opaque AI summaries that hallucinate facts beyond the source text.

**NewsPulse AI** solves this with a server-authoritative architecture:

- **Unified Aggregation & Deduplication:** Normalizes GNews and NewsAPI payloads into a single article schema and deduplicates stories using deterministic SHA-256 IDs derived from canonicalized URLs.
- **Stable Infinite Scrolling:** Locks each feed edition behind a server-generated UUID snapshot token so scrolling never duplicates or reshuffles articles across page boundaries.
- **MongoDB-Backed Persistence:** Stores durable article snapshots, user-specific bookmarks, reading history, upstream caches, and daily GNews quota counters in MongoDB, scoped to a server-issued signed `HttpOnly` anonymous identity cookie.
- **Transparent Simulated Intelligence:** Implements extractive sentence-ranking summaries, source-grounded Q&A with explicit insufficiency refusals, and weighted personalized briefings entirely on the Express server.

---

## Assessment Requirement Mapping

| Requirement                                                    | Implementation                                                                                                                               | Verification Status                                            |
| -------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------- |
| Real news aggregation (GNews / NewsAPI)                        | [`live.js`](backend/src/providers/live.js) adapters for GNews (`world` mapped to Global) & NewsAPI (`general` mapped to Global)              | **GNews live verified**; NewsAPI fixture-tested                |
| Unified schema & deduplication                                 | [`normalize.js`](backend/src/providers/normalize.js) strips tracking params, sanitizes HTML, hashes canonical URL to 24-char hex ID          | Verified by unit tests & live GNews                            |
| Infinite scrolling                                             | `IntersectionObserver` + manual fallback in [`App.jsx`](frontend/src/App.jsx), server snapshot pagination (`limit=8`, `hasMore`, `nextPage`) | Verified (API 32 demo / 40 live stories; prior browser checks) |
| Sticky category tabs (`Tech`, `Finance`, `Global`, `Sports`)   | Sticky `.category-bar` + server-side filtering across `all`, `tech`, `finance`, `global`, `sports`                                           | Verified across all 4 categories                               |
| Article cards (thumbnail, headline, source, timestamp)         | [`ArticleCard.jsx`](frontend/src/components/ArticleCard.jsx) with local category SVG fallback artwork                                        | Verified in build & prior desktop/mobile checks                |
| Reading modal with available content                           | Native `<dialog>` in [`ReadingModal.jsx`](frontend/src/components/ReadingModal.jsx) with focus containment, `Escape` close, publisher link   | Verified in API & prior browser checks                         |
| MongoDB-backed user-specific bookmarks                         | `Bookmark` collection + signed cookie identity; idempotent `POST`, `GET`, `DELETE`                                                           | Verified against MongoDB Atlas & integration suite             |
| MongoDB-backed reading history                                 | `History` collection + explicit **Add to history** action; upserts & updates latest `accessedAt`                                             | Verified against MongoDB Atlas & integration suite             |
| Persistent bookmarks & history across refresh                  | Loaded from MongoDB via credentialed `/api/bookmarks` & `/api/history` on mount/navigation                                                   | Verified across DB disconnect/reconnect & reload               |
| Server-side 3-bullet simulated AI summary                      | [`summarize()`](backend/src/services/intelligence.js) extractive ranking + asynchronous delay (`350 ms`)                                     | Verified on all 32 demo stories & live GNews articles          |
| Expandable summaries on article cards                          | Inline **Summarize** / **Collapse summary** toggle on [`ArticleCard.jsx`](frontend/src/components/ArticleCard.jsx)                           | Verified in frontend build & prior browser checks              |
| **Extra Feature 1:** Article-specific context-grounded chatbot | `POST /api/articles/:id/ask` + **Ask AI** drawer inside [`ReadingModal.jsx`](frontend/src/components/ReadingModal.jsx)                       | Verified for grounded answers & unsupported refusals           |
| **Extra Feature 2:** Personalized AI news briefing             | `GET /api/briefing` + **My briefing** view weighted by bookmarks & reading history                                                           | Verified for cold-start & weighted ranking (`score = 4`)       |
| Server-side business logic                                     | All provider calls, filtering, sorting, validation, AI simulation, and ranking run in Express                                                | Verified across [`backend/src`](backend/src)                   |

---

## Additional AI-Powered Features

### 1. Article-Specific Context-Grounded Q&A Chatbot

Inside the distraction-free reading modal, **Ask AI** lets readers ask suggested prompts (_"What happened?"_, _"Why is this important?"_, _"Who is involved?"_, _"What are the key takeaways?"_, _"Explain this article in simple terms."_) or custom questions (`3–500` characters).

- **Grounded Retrieval:** Sentences from the article's description and content are cleaned and matched against query tokens (expanding pronoun follow-ups such as _"it"_, _"that"_, _"they"_, _"this"_ using `previousQuestion`).
- **Hallucination Guardrail:** Custom questions must meet at least **60% lexical token coverage** against a sentence to be answered. Out-of-scope questions (e.g., _"What is the capital of Mars?"_) return `supported: false` with an explicit notice stating the article does not contain enough information.

### 2. Personalized AI News Briefing

The **My briefing** view compiles a tailored digest from live or demo editions and MongoDB user activity:

- **Signal Weighting:** `categoryPreference = (3 × bookmarks) + (1 × history)`
- **Candidate Scoring:** `score = categoryPreference + 2 / (1 + ageHours / 24) + (unread ? 0.5 : 0)`
- **Balanced Cold Start:** Users with no saved or read articles receive a balanced selection spanning all available categories first (`tech`, `finance`, `global`, `sports`), then top recent stories up to **6 recommendations** and **3 headline highlights** with transparent recommendation reasons.

---

## System Architecture

```mermaid
flowchart LR
    UI["React 19 Reader (Vite / Tailwind)"] -->|Same-origin /api proxy| API["Express 5 REST API"]
    API --> SEC["Helmet + CORS + Origin Check + Rate Limit"]
    SEC --> VAL["Zod Validation + Signed Cookie Identity"]
    VAL --> FEED["Feed Service (60m Snapshot Cache)"]
    FEED --> PCACHE["MongoDB ProviderCache & Daily Budget"]
    PCACHE --> PROV["GNews & NewsAPI Adapters"]
    FEED --> DEMO["Explicit Synthetic Demo Mode"]
    VAL --> AI["Simulated Intelligence (Summary, Q&A, Briefing)"]
    FEED --> DB[("MongoDB Atlas / Local")]
    VAL --> DB
    AI --> DB
```

### Frontend Architecture

- **[`App.jsx`](frontend/src/App.jsx):** Manages active view (`Discover`, `Bookmarks`, `Reading history`, `My briefing`), category tabs, request abort/generation guards to prevent stale race conditions, `IntersectionObserver` infinite scrolling, and toast notifications.
- **[`ArticleCard.jsx`](frontend/src/components/ArticleCard.jsx):** Renders category badges, fallback SVG artwork, timestamps (`en-IN`), bookmark toggles with pending locks, and expandable 3-bullet summaries.
- **[`ReadingModal.jsx`](frontend/src/components/ReadingModal.jsx):** Native `<dialog>` reader with keyboard/backdrop closing, full available text, source notice, external publisher link (for live articles), explicit **Add to history**, and the **Ask AI** chat interface.
- **[`api.js`](frontend/src/services/api.js):** Credentialed (`credentials: 'include'`) `fetch` wrapper with structured error extraction.

### Backend Architecture

- **[`app.js`](backend/src/app.js) & [`server.js`](backend/src/server.js):** Configures Express 5 security middleware, health checks, Zod schemas, route handlers, static serving of `frontend/dist` when built, and graceful Mongoose shutdown.
- **[`middleware/identity.js`](backend/src/middleware/identity.js):** Enforces MongoDB readiness (`503` if disconnected) and issues/verifies signed `HttpOnly`, `SameSite=Lax` UUID cookies (`newspulse_user`), upserting `User` records.
- **[`services/feed.js`](backend/src/services/feed.js) & [`services/provider-cache.js`](backend/src/services/provider-cache.js):** Deduplicates category editions, persists `Article` documents, serves immutable snapshot-paged slices, enforces a UTC-day GNews budget (`GNEWS_DAILY_BUDGET`, default `90`), spaces GNews requests by `1250 ms`, and caches provider payloads in MongoDB (`ProviderCache` TTL).
- **[`services/intelligence.js`](backend/src/services/intelligence.js):** Pure, unit-tested NLP simulation functions (`summarize`, `answerQuestion`, `buildBriefing`).

---

## Application Workflow

1. **Discover & Filter:** Opening the app calls `/api/health`, `/api/bookmarks`, and `/api/articles?category=all&page=1&limit=8`. Switching tabs resets pagination and fetches category-filtered slices from the server.
2. **Infinite Scroll:** As the sentinel enters the viewport (`rootMargin: 300px`), the client requests `page=nextPage&snapshot=<uuid>`. Expired or unknown snapshots return `HTTP 410` prompting a refresh.
3. **Summarize:** Clicking **Summarize** posts to `/api/articles/:id/summarize` and replaces the card description with 3 extracted bullets (toggleable via **Collapse summary**).
4. **Read & Ask AI:** Clicking a story opens [`ReadingModal`](frontend/src/components/ReadingModal.jsx), loads `/api/articles/:id`, and allows bookmarking, adding to reading history, opening the publisher URL, or chatting via `/api/articles/:id/ask`.
5. **Persist & Personalize:** Bookmarks and history remain in MongoDB across reloads and restarts, driving `/api/briefing` preference scores.

---

## Technology Stack

- **Frontend:** React 19, Vite 7, Tailwind CSS 4, custom editorial CSS, Lucide React
- **Backend:** Node.js 22+, Express 5, Zod 4, native `fetch`, Helmet 8, CORS, `cookie-parser`, `express-rate-limit`
- **Database:** MongoDB (Atlas or MongoDB 8.0 local / Docker), Mongoose 8
- **Tooling & Testing:** npm workspaces, `node --test`, Supertest 7, Prettier 3, Concurrently

---

## Project Folder Structure

```text
quantiphi-news-aggregator/
├── backend/
│   ├── src/
│   │   ├── middleware/
│   │   │   ├── errors.js            # AppError class, Zod/JSON/413 handlers
│   │   │   └── identity.js          # DB readiness check & signed cookie identity
│   │   ├── models/
│   │   │   └── index.js             # Mongoose schemas, indexes & connectDatabase
│   │   ├── providers/
│   │   │   ├── demo.js              # 32 original fictional demo stories
│   │   │   ├── live.js              # GNews & NewsAPI adapters (8s timeout)
│   │   │   └── normalize.js         # Safe URL, HTML strip, SHA-256 ID, dedup
│   │   ├── services/
│   │   │   ├── feed.js              # Snapshot pagination & category aggregation
│   │   │   ├── intelligence.js      # Extractive summary, Q&A & briefing ranking
│   │   │   └── provider-cache.js    # MongoDB TTL cache, spacing & daily budget
│   │   ├── app.js                   # Express app factory & REST endpoints
│   │   ├── config.js                # Environment config & production guards
│   │   └── server.js                # DB connection & HTTP server entrypoint
│   ├── tests/
│   │   ├── unit.test.js             # 13 unit tests (no DB required)
│   │   └── integration.test.js      # 20 real-MongoDB integration tests
│   ├── .env.example                 # Safe placeholder environment template
│   └── package.json
├── frontend/
│   ├── public/images/               # Fallback SVG category artwork
│   ├── src/
│   │   ├── components/
│   │   │   ├── ArticleCard.jsx      # Story card & expandable 3-bullet summary
│   │   │   └── ReadingModal.jsx     # Native <dialog> reader & Ask AI panel
│   │   ├── services/api.js          # Credentialed fetch wrapper
│   │   ├── App.jsx                  # Navigation, feed orchestration & briefing UI
│   │   ├── main.jsx
│   │   └── styles.css               # Responsive editorial styles & sticky bar
│   ├── index.html
│   ├── vite.config.js               # Vite 7 + /api proxy to 127.0.0.1:4000
│   └── package.json
├── docs/
│   ├── TESTING.md                   # Detailed verification log
│   ├── desktop.jpg                  # Demo desktop screenshot
│   ├── live-desktop.jpg             # Live GNews desktop screenshot
│   └── mobile.jpg                   # Mobile responsive screenshot
├── scripts/
│   └── mongo.mjs                    # Project-owned local mongod start/stop helper
├── docker-compose.yml               # Optional MongoDB 8 container
├── package.json                     # Workspace scripts & root devDependencies
├── README.md
└── VIVA.md                          # Architecture walkthrough & 20 viva questions
```

---

## API Endpoints

All routes return JSON. Failures follow `{ "error": { "code": "...", "message": "..." } }` (plus `details` on Zod validation errors). Article IDs must be 24 lowercase hex characters (`/^[a-f0-9]{24}$/`).

| Method   | Endpoint                      | Purpose                | Key Inputs / Behavior                                                                                                   |
| -------- | ----------------------------- | ---------------------- | ----------------------------------------------------------------------------------------------------------------------- |
| `GET`    | `/api/health`                 | Service & DB readiness | Returns `status`, `database`, `mode`, `providers`, `ai`; `503` if degraded                                              |
| `GET`    | `/api/articles`               | Paginated news feed    | Query: `category` (`all\|tech\|finance\|global\|sports`), `page` (`1–1000`), `limit` (`1–30`), optional `snapshot` UUID |
| `GET`    | `/api/articles/:id`           | Single durable article | Fetches normalized article from MongoDB `articles` collection                                                           |
| `POST`   | `/api/articles/:id/summarize` | 3-bullet summary       | Rate-limited (`30/min/IP`); returns `{ bullets, method, insufficient }`                                                 |
| `POST`   | `/api/articles/:id/ask`       | Grounded article Q&A   | Body: `{ question, previousQuestion? }`; rate-limited; returns `{ answer, evidence, supported, method }`                |
| `GET`    | `/api/bookmarks`              | User's saved articles  | Scoped to signed cookie `userId`, sorted newest first (max `500`)                                                       |
| `POST`   | `/api/bookmarks`              | Save bookmark          | Body: `{ articleId }`; idempotent upsert (`201` created / `200` existing)                                               |
| `DELETE` | `/api/bookmarks/:id`          | Remove bookmark        | Deletes only the current user's `(userId, articleId)` record                                                            |
| `GET`    | `/api/history`                | User's reading history | Scoped to signed cookie `userId`, sorted by latest `accessedAt` (max `500`)                                             |
| `POST`   | `/api/history`                | Record reading history | Body: `{ articleId }`; upserts or updates `accessedAt`                                                                  |
| `GET`    | `/api/briefing`               | Personalized digest    | Returns `greeting`, `preferredCategories`, `recommendations` (`6`), `highlights` (`3`), `warnings`                      |

<details>
<summary>Example cURL workflow (with anonymous session cookie)</summary>

```bash
curl -c /tmp/cookies.txt 'http://127.0.0.1:4000/api/articles?category=tech&limit=8'
# Replace <ARTICLE_ID> with an id from the response above
curl -b /tmp/cookies.txt -H 'Content-Type: application/json' \
  -d '{"articleId":"<ARTICLE_ID>"}' http://127.0.0.1:4000/api/bookmarks
curl -b /tmp/cookies.txt -X POST http://127.0.0.1:4000/api/articles/<ARTICLE_ID>/summarize
curl -b /tmp/cookies.txt -H 'Content-Type: application/json' \
  -d '{"question":"Who is involved?"}' http://127.0.0.1:4000/api/articles/<ARTICLE_ID>/ask
```

</details>

---

## MongoDB Schema & Persistence Design

Defined in [`backend/src/models/index.js`](backend/src/models/index.js):

| Collection        | Key Fields & Types                                                                                                                                                   | Indexes & Purpose                                                                                               |
| ----------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------- |
| `users`           | `_id` (UUID string), `createdAt`, `updatedAt`                                                                                                                        | Primary `_id`; anonymous profile keyed by signed cookie                                                         |
| `articles`        | `_id` (24-char SHA-256 hex), `title`, `description`, `content`, `imageUrl`, `articleUrl`, `source`, `author`, `publishedAt`, `category`, `provider`, `contentNotice` | Durable snapshots so saved/read items stay accessible after feed cache expiry                                   |
| `bookmarks`       | `userId`, `articleId` (ref `Article`), `accessedAt`                                                                                                                  | Unique `{ userId: 1, articleId: 1 }` prevents race duplicates; `{ userId: 1, accessedAt: -1 }` sorts saved list |
| `histories`       | `userId`, `articleId` (ref `Article`), `accessedAt`                                                                                                                  | Unique `{ userId: 1, articleId: 1 }`; updates `accessedAt` on repeat reads                                      |
| `providercaches`  | `_id` (`provider:keyHash:category`), `articles`, `expiresAt`                                                                                                         | TTL index `{ expires: 0 }` persists upstream responses across restarts without storing raw API keys             |
| `providerbudgets` | `_id` (`provider:keyHash:YYYY-MM-DD`), `used`                                                                                                                        | Atomic `$inc` cap check protects daily GNews free-plan quota                                                    |

---

## Simulated Intelligence Algorithms

1. **Three-Bullet Summarizer (`summarize`):**
   - Cleans HTML tags and `[+N chars]` truncation markers; splits description + content into unique sentences (`> 15` chars).
   - Removes stop words and scores each sentence by token frequency plus `+2` per headline token overlap, divided by `sqrt(tokenCount)` to prevent long-sentence bias.
   - Iterates descending by score, rejecting candidates with `>= 78%` token overlap with already chosen bullets, then sorts the top 3 back into original source order (clipped to 300 chars).
   - If fewer than 3 distinct sentences exist, pads remaining slots with explicit insufficiency notices (`insufficient: true`) rather than inventing content.
2. **Article Q&A (`answerQuestion`):**
   - Handles broad preset questions directly from extracted highlights.
   - Uses targeted intent patterns for _"Who is involved?"_ and _"Why is this important?"_.
   - Requires `>= 60%` unique query-token coverage for general questions, returning up to 2 source sentences or `supported: false`.
3. **Personalization (`buildBriefing`):**
   - Aggregates per-category interest (`3 × bookmarks + 1 × history`), adds recency decay `2 / (1 + ageHours / 24)` and `+0.5` unread bonus, deduplicates, and returns 6 recommendations + 3 highlights.

---

## Local Installation & Setup

**Prerequisites:** Node.js `22+`, npm, and MongoDB `8+` (MongoDB Atlas, local `mongod`, or Docker).

```bash
git clone https://github.com/Athar786-Ali/quantiphi-news-aggregator.git
cd quantiphi-news-aggregator
npm ci
cp backend/.env.example backend/.env
```

### Choose a MongoDB Option

- **Option A — MongoDB Atlas (recommended for cloud persistence):** Set `MONGODB_URI` in `backend/.env` to your Atlas connection string (`mongodb+srv://<username>:<password>@<cluster>.mongodb.net/newspulse?retryWrites=true&w=majority`), grant read/write permissions, and allowlist your IP.
- **Option B — Project-owned local MongoDB (`mongod` installed):**
  ```bash
  npm run db:start
  ```
- **Option C — Docker:**
  ```bash
  docker compose up -d
  ```

### Configure News Mode & Start

- **Demo mode (zero keys needed):** Keep `DEMO_MODE=true` in `backend/.env` to explore 32 clearly labeled synthetic stories.
- **Live news mode:** Set `DEMO_MODE=false` and configure `GNEWS_API_KEY` and/or `NEWSAPI_KEY` in `backend/.env`.

```bash
npm run dev
```

- **Frontend:** http://127.0.0.1:5173
- **Backend health:** http://127.0.0.1:4000/api/health
- **Production single-server mode:**
  ```bash
  npm run build
  npm start   # Serves built frontend at http://127.0.0.1:4000 (set CLIENT_ORIGIN=http://127.0.0.1:4000)
  ```

> Use `127.0.0.1` consistently in local development so the signed `newspulse_user` cookie stays on the same host. Restart the backend after changing `backend/.env`.

---

## Environment Variables (`backend/.env.example`)

| Variable             | Description                                                   | Placeholder / Default                 |
| -------------------- | ------------------------------------------------------------- | ------------------------------------- |
| `PORT`               | Express server port                                           | `4000`                                |
| `CLIENT_ORIGIN`      | Allowed browser origin for CORS & mutations                   | `http://127.0.0.1:5173`               |
| `MONGODB_URI`        | MongoDB connection URI (Atlas or local)                       | `mongodb://127.0.0.1:27019/newspulse` |
| `DEMO_MODE`          | `true` for synthetic demo stories; `false` for live providers | `true`                                |
| `GNEWS_API_KEY`      | GNews API key (backend-only)                                  | Empty (`your_gnews_api_key`)          |
| `NEWSAPI_KEY`        | NewsAPI key (backend-only)                                    | Empty (`your_newsapi_key`)            |
| `COOKIE_SECRET`      | Cookie signing secret (`>= 32` chars required in production)  | Empty (dev fallback only)             |
| `NODE_ENV`           | Runtime mode (`development` \| `production`)                  | `development`                         |
| `CACHE_TTL_MINUTES`  | Persistent provider cache lifetime (min `20`)                 | `60`                                  |
| `GNEWS_DAILY_BUDGET` | App-local UTC-day GNews request cap (`1–100`)                 | `90`                                  |

---

## Testing & Verification Results

```bash
npm test                  # Unit tests (no database required)
npm run test:integration  # Integration tests against MONGODB_URI
npm run build             # Vite frontend production build
npm run format:check      # Prettier formatting check
```

> Integration tests create an isolated `newspulse_test_<8-hex>` database (`<= 38` bytes for MongoDB Atlas Free Tier compatibility) and drop **only that test database** on teardown.

### Actual Verified Results

- **`npm test`:** **13/13 unit tests passed** (URL canonicalization, unsafe URL/HTML sanitization, GNews/NewsAPI adapter shapes & error mapping, deduplication, 3-bullet summarization & insufficiency fallback, grounded Q&A & unsupported question refusal, cold-start & weighted briefing).
- **`npm run test:integration`:** **20/20 integration tests passed against live MongoDB Atlas** (real DB connection, signed cookie identity, 32-article pagination stability, category filtering, validation errors, concurrent idempotent bookmark upserts, user isolation, history timestamp updates, summarization, Q&A, briefing signals, 16 KB/CORS rejections, live coalescing & outage handling, DB disconnect/reconnect persistence, AI rate limit, atomic daily budget, persistent cache & spacing).
- **Live Atlas + GNews API checks:** Standalone Atlas ping succeeded (`{ ok: 1 }`, `newspulse`), `/api/health` reported `ready` / `connected` / `live` / `["gnews"]`, `tech` returned 10 live articles with no warnings, `finance`/`global`/`sports` returned cached live editions, and end-to-end API requests verified 3-bullet summaries, Q&A grounding/refusal, Atlas bookmark/history persistence, and personalized briefing (`score: 4`).
- **`npm run build`:** **Passed** (Vite production bundle built cleanly).
- **`npm run format:check`:** **Passed** (Prettier checks clean).
- See [`docs/TESTING.md`](docs/TESTING.md) for full details and prior browser layout checks.

![Mobile responsive layout](docs/mobile.jpg)

---

## Security & Error Handling

- **Zero Credential Exposure:** API keys, MongoDB credentials, and `COOKIE_SECRET` exist strictly in ignored `backend/.env` and are never logged, sent to React, or returned in `/api/health`.
- **Signed Anonymous Identity:** `newspulse_user` is `HttpOnly`, `SameSite=Lax`, signed via `COOKIE_SECRET`, and `Secure` in production. No route accepts a client-supplied `userId`.
- **Input & Origin Hardening:** Zod `.strict()` validates queries/bodies; `express.json({ limit: '16kb' })` caps payloads (`413`); Helmet sets CSP headers; mutating `/api` requests enforce `CLIENT_ORIGIN` (`403`).
- **Rate Limits & Outage Transparency:** Summarization and Q&A enforce `30 requests/minute/IP` (`429`). Provider calls use an `8s` timeout; MongoDB outages return `503` and partial provider outages attach explicit warnings rather than silently falling back to demo data.

---

## Design Decisions, Trade-offs & Limitations

- **Extractive NLP vs. External LLM:** Keeps summarization and Q&A fast, deterministic, zero-cost, and strictly grounded in available text, at the cost of weaker paraphrase handling compared to an LLM.
- **Snapshot Pagination vs. Live Upstream Paging:** Caches bounded category editions (`10` per category on GNews free tier) for 60 minutes so infinite scrolling is stable and quota-safe, rather than crawling unbounded historical archives.
- **Anonymous Signed Cookies vs. Auth Accounts:** Eliminates login friction for evaluation while isolating per-user MongoDB data; clearing browser cookies creates a fresh profile with no cross-device recovery.
- **Unverified / Future Work:** Live NewsAPI requests remain unverified without a NewsAPI key; saved lists are capped at 500 entries; edition snapshot tokens and rate-limit counters are process-local (multi-instance deployment would move them to Redis).
- **Potential Improvements:** User authentication/recovery, Redis-backed shared snapshots and rate limits, background quota-aware refresh, saved-list pagination, and optional LLM integration with strict citation validation.

---

## Viva Preparation

See [`VIVA.md`](VIVA.md) for a 60-second pitch, walkthrough checklist, algorithm details, and 20 technical interview Q&As grounded in this implementation.
