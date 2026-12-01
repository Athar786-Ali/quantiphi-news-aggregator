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
- MongoDB Atlas deployment.
- Public production deployment and multi-instance operation.

These require credentials or deployment infrastructure that was not supplied. The implemented local demo does not imply live-data verification.

## Live GNews verification

After configuring an ignored backend environment file, `/api/health` reported live mode with GNews and a real MongoDB connection. `/api/articles?category=tech&limit=8` returned HTTP 200, eight articles from a ten-story GNews category snapshot, and no warnings. The response contained real provider data, not demo fixtures. Provider caching and daily budget accounting are persisted in MongoDB.

Live browser checks additionally verified 40 real articles in the combined edition, Technology filtering, exactly three summary bullets, reading mode with the publisher link, bookmark/history saves, source-grounded Q&A, and six briefing recommendations with no warnings. A live desktop screenshot is saved as `live-desktop.jpg`.

Quota tests verify atomic daily-cap enforcement and persistent provider-cache reuse across service recreation. A development database inspection recorded five reserved GNews requests and four cached categories; repeated UI interactions used the cache.
