# NewsPulse AI — Viva preparation

## A 60-second explanation

“NewsPulse AI is a personalized news reader built with React, Express, and MongoDB. The backend integrates GNews and NewsAPI through adapters that produce one article model. It deduplicates stories using IDs derived from canonical URLs and caches a stable edition so infinite scrolling doesn’t shift between requests. MongoDB stores article snapshots, bookmarks, and history for a signed anonymous user cookie. The three-bullet summary is deliberately simulated AI: it ranks and extracts sentences instead of calling an LLM. I added article-grounded question answering and a personalized briefing weighted by reading and bookmarking activity. I verified the complete synthetic-demo workflow against real MongoDB, including user isolation and persistence, and separately verified authenticated GNews fetching after a key was supplied. NewsAPI remains fixture-tested.”

## Walk through the application

1. Discover: explain the demo disclosure and category tabs.
2. Scroll: a server-provided snapshot and next page drive IntersectionObserver requests.
3. Summarize: three bullets replace the description, with a simulated processing state.
4. Open the reader: save a bookmark and add a history entry.
5. Ask AI: ask “Who is involved?” and an unrelated question to demonstrate grounding/refusal.
6. My briefing: show how the saved/read category has preference score 4.
7. Reload: the signed cookie identifies the same MongoDB profile and saved stories remain.
8. Show tests and README; distinguish fixture-tested provider integration from live verification.

## Architecture and implementation details

**Frontend:** `App.jsx` owns navigation, category selection, server responses, and request lifecycle. `ArticleCard` renders stories and summary states. `ReadingModal` uses native `<dialog>` focus containment, Escape handling, article text, and chat. `api.js` centralizes credentialed HTTP requests and errors. Tailwind is available through Vite, while custom CSS defines the editorial layout and responsive breakpoints.

**Backend:** Express middleware handles security, JSON parsing, readiness, signed identity, and errors. Zod schemas validate input in `app.js`. Provider adapters handle remote response shape. The feed service owns caching, normalization coordination, persistence, and paging. The intelligence service contains pure functions that are straightforward to test.

**Request lifecycle:** browser → same-origin `/api` proxy → security middleware → MongoDB readiness → signed cookie identity → validation → service → MongoDB/provider → JSON response → rendered state. The browser never receives provider keys or computes recommendations.

**Aggregation:** fetch configured providers concurrently for each category, normalize text/URLs/timestamps, derive stable IDs, deduplicate, sort by publication date and ID, persist article snapshots, and publish a finite cached edition. The All feed combines four category editions. Requests reuse in-flight promises and cached editions.

**IDs and deduplication:** remove fragments and tracking parameters, retain meaningful query parameters, sort the query, normalize a trailing slash, then hash the URL with SHA-256 and take 24 hexadecimal characters. A map keyed by ID removes duplicate articles. Different publisher URLs for the same event remain separate stories; this is URL deduplication, not semantic story clustering.

**Pagination:** the server returns a random snapshot UUID and page metadata. Following pages reuse the exact ordered edition for 60 minutes. The client cancels stale category requests, uses a generation counter to ignore late responses, and guards against concurrent loads. Expired snapshots require refresh. The provider fetch window is bounded, and the client eventually reaches an end state.

**MongoDB:** Users have opaque UUID keys. Articles have deterministic IDs and normalized content. Bookmark/history documents reference an article and user; compound unique indexes prevent duplicate entries. A descending timestamp index supports newest-first lists. Bookmarks preserve their original saved time, while history updates reading time. Articles remain resolvable after feed expiration.

**Summaries:** clean and deduplicate body/description sentences, tokenize, remove stop words, count frequencies, add headline relevance, normalize by sentence length, rank, suppress redundant selections, and return up to three extracted sentences in source order. Missing distinct information becomes a transparent notice, preserving exactly three bullet slots without inventing facts. A short Promise delay simulates asynchronous AI processing.

**Chat:** broad suggested questions use highlights; narrow intents select relevant entity/purpose sentences. Other questions require lexical coverage and return source sentences. A previous question can inform pronoun follow-ups. The system is not an LLM and has limited paraphrase understanding.

**Recommendations:** category preference = bookmarks × 3 + history × 1. Add recency decay and an unread bonus, deduplicate, rank, and show six recommendations with reasons. Cold start first includes one story per available category. The weights are interpretable design choices, not learned or experimentally optimized metrics.

**Security:** environment secrets, signed HttpOnly/SameSite cookies, Secure in production, backend validation, body limits, AI rate limiting, origin checks, safe text rendering, fixed upstream URLs, HTTP(S) link validation, and generic internal errors. No arbitrary URL proxy or untrusted HTML rendering.

**Quota protection:** GNews requests are serialized at least 1.1 seconds apart. MongoDB stores one-hour provider caches and atomic UTC-day counters capped at 90 requests by default. The cap survives server restarts; it cannot account for another application using the same key.

**Scalability:** move feed snapshots and rate counters into Redis, schedule upstream refreshes with quota budgets, paginate saved lists, add authenticated identities and retention policies, and scale stateless API instances behind HTTPS. Database indexes already support core access patterns. The current process-local cache deliberately keeps the MVP simple.

## 20 likely questions

1. **Why this stack?** React handles interactive feed states; Express and native fetch simplify API work; MongoDB naturally stores article snapshots and is explicitly required. npm workspaces keep setup reproducible.
2. **Why put logic on the backend?** The challenge requires it. It also protects keys, centralizes validation, and makes every client use the same filtering and ranking rules.
3. **How do providers differ?** GNews uses `image`, NewsAPI uses `urlToImage`; their category mappings and authentication differ. Adapters normalize these differences into one model.
4. **What makes article IDs stable?** A deterministic SHA-256 digest of the canonical article URL. The same normalized URL yields the same ID across providers and requests.
5. **How do you avoid duplicates while scrolling?** Deduplicate the edition once and page through its immutable ordering using a snapshot token; prevent concurrent frontend loads and discard stale responses.
6. **Why not directly paginate upstream APIs on every scroll?** Their changing headlines can shift page boundaries and consume quota. A bounded cached edition gives consistent paging at the cost of exhaustive coverage.
7. **How is the anonymous user identified?** A server-issued random UUID in a signed HttpOnly cookie. Routes derive identity from that cookie, never a supplied userId field.
8. **What prevents duplicate bookmarks?** A compound unique `(userId, articleId)` index plus upsert. Duplicate-key races are handled as idempotent success.
9. **Does persistence survive restart?** MongoDB holds activity and article content. Integration tests disconnect/reconnect and recreate the app, then verify the saved data. Feed-cache tokens themselves are process-local.
10. **Is the summary really AI?** It is a transparent simulated AI pipeline, as requested: extractive NLP sentence ranking with an asynchronous delay. It does not call a trained generative model.
11. **What happens with short source text?** Return supported sentences plus explicit insufficiency notices, rather than manufacture a third fact.
12. **Can your chatbot hallucinate?** It only returns retrieved source sentences, but keyword retrieval can still be irrelevant or incomplete. It declines low-coverage questions; it does not guarantee semantic understanding.
13. **How is personalization computed?** Category activity weights, recency decay, and an unread bonus. Bookmarking signals stronger interest than reading, so its weight is three instead of one.
14. **What happens for a new user?** A balanced briefing across available categories until reading/saving activity provides preference signals.
15. **What if a news provider fails?** Use remaining configured providers and show a warning. Complete failure returns an explicit error with a retry cooldown; it never silently switches to demo stories.
16. **What if MongoDB fails?** Readiness becomes degraded and dependent APIs return 503 with configuration/startup guidance. There is no false in-memory persistence fallback.
17. **What did you actually test?** Unit algorithms/adapters, real MongoDB APIs, concurrency and isolation, invalid input, failures, rate limits, browser feed/reader/AI workflows, persistence on reload, mobile layout, and production build. Authenticated GNews calls also returned real headlines; NewsAPI remains unverified without a key.
18. **How would you integrate a real LLM?** Replace the intelligence service behind the existing endpoints. Send bounded source text, require structured JSON, validate exactly three bullets, enforce grounding, timeouts and quotas, and disclose the actual model/provider.
19. **How would you deploy it?** Build React, serve it through Express behind an HTTPS reverse proxy, use authenticated Atlas or private MongoDB, configure a strong cookie secret and correct origin, then add shared cache/rate limiting for multiple instances.
20. **What would you improve next?** Additional-provider verification, authenticated recovery, saved-list pagination, shared snapshots, quota-aware refresh, richer semantic retrieval, accessibility audits, and production monitoring.

## Honest limitations to mention

No live API or Atlas claim without credentials. Demo content is fictional. Provider text may be truncated. There is no real LLM, cross-device account, semantic event deduplication, or production-grade distributed cache. The Q&A system is English and keyword based. The public repository is the deliverable; submission on the assessment platform is a separate manual step.
