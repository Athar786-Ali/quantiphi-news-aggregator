# Verification record

Executed locally on December 1, 2026, using Node.js 24.12.0, MongoDB 8.0.15, and the application's synthetic demo provider.

## Automated checks

| Check                      | Actual result                              |
| -------------------------- | ------------------------------------------ |
| `npm test`                 | 13 tests passed, 0 failed                  |
| `npm run test:integration` | 20 tests passed, 0 failed                  |
| `npm run build`            | Vite production build passed               |
| Dependency install audit   | 0 reported vulnerabilities at installation |

The integration suite uses an isolated randomly named MongoDB database. It covers real MongoDB connection, signed identity, pagination, categories, invalid requests, concurrent bookmark upserts, user isolation, history updates, summaries, Q&A, personalization, provider partial/complete failures, database reconnection and app recreation, removal, and AI rate limiting.

Provider tests use injected controlled responses. They verify adapter request construction and normalization/error paths; they do **not** prove that a real provider key or quota works.

## Browser checks actually performed

- Loaded the feed from the running React/Express application against real MongoDB.
- Expanded a three-bullet summary, and opened the reading modal.
- Saved a bookmark and added a reading history entry.
- Asked the suggested “What happened?” question and received source-derived text.
- Opened the personalized briefing; a saved/read technology story produced a score of 4.
- Scrolled to trigger automatic paging: 8 → 16 → 24 rendered stories.
- Switched to Finance: eight cards, all labeled Finance.
- Reloaded the application, then confirmed the saved article remained in both Bookmarks and Reading history.
- Inspected desktop at 1440 × 1000 and mobile at 390 × 844; document width equaled viewport width, with no horizontal page overflow.
- Opened mobile navigation and used Escape to close the native reading dialog.
- Saved actual screenshots as `desktop.jpg` and `mobile.jpg` in this directory.

## Unverified integrations

- Authenticated live NewsAPI HTTP requests.
- Public production deployment and multi-instance operation.

These require credentials or deployment infrastructure that was not supplied.

## Live MongoDB Atlas and GNews verification

With `MONGODB_URI` configured for MongoDB Atlas (`newspulse` database) and `DEMO_MODE=false` with `GNEWS_API_KEY`:

- All **13 unit tests** and **20 integration tests** passed directly against MongoDB Atlas (using an isolated `newspulse_test_*` database under Atlas's 38-byte name limit, dropped after completion).
- `/api/health` reported `status: "ready"`, `database: "connected"`, `mode: "live"`, and `providers: ["gnews"]`.
- Live API checks verified GNews fetching across `tech`, `finance`, `global`, and `sports`, pagination without overlap, three-bullet summarization, grounded Q&A (plus refusal of unsupported questions), persistent Atlas bookmarks and reading history, and personalized briefing recommendations.
- Earlier live browser checks (1440 × 1000 and 390 × 844) also verified 40 real articles, category filtering, summary expansion, reading mode with publisher link, bookmark/history saves across reloads, Q&A, and six briefing recommendations. A live desktop screenshot is saved as `live-desktop.jpg`.

Quota tests verify atomic daily-cap enforcement and persistent provider-cache reuse across service recreation. A development database inspection recorded five reserved GNews requests and four cached categories; repeated UI interactions used the cache.

## Fresh-clone reproducibility

Created an independent local clone under the ignored `.local/repro` directory, installed from the lockfile with `npm ci`, and copied only the secret-free `backend/.env.example` into its environment file. Results:

- 13/13 unit tests and 20/20 real-MongoDB integration tests passed.
- Production frontend build and Prettier formatting check passed.
- Started the built application with `npm start` on an alternate test port.
- HTML and the compiled JavaScript asset returned HTTP 200.
- Health reported a real MongoDB connection; the explicit demo feed returned eight articles.
- Stopped the temporary reproduction server after verification.

The main development application was separately verified in live GNews mode. Secrets were checked against tracked source, frontend build output, and Git history; the configured GNews key was absent from all three.
