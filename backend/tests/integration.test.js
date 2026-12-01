import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import mongoose from 'mongoose';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { config } from '../src/config.js';
import { connectDatabase, Bookmark, History } from '../src/models/index.js';
import { createFeedService } from '../src/services/feed.js';
import { demoArticles } from '../src/providers/demo.js';
import { AppError } from '../src/middleware/errors.js';
import { reserveBudget, createCachedProvider } from '../src/services/provider-cache.js';
const dbName = `newspulse_test_${randomUUID().replaceAll('-', '')}`;
const testConfig = {
  ...config,
  demo: true,
  production: false,
  cookieSecret: 'test-secret-isolated-database-only',
};
let app, userA, userB, article, cookie;
before(async () => {
  await connectDatabase(config.mongoUri, { dbName });
  app = createApp(testConfig, { aiDelay: 0 });
  userA = request.agent(app);
  userB = request.agent(app);
  const result = await userA.get('/api/articles?limit=8').expect(200);
  article = result.body.articles[0];
  cookie = result.headers['set-cookie'][0].split(';')[0];
});
after(async () => {
  // This test suite only drops the randomly named database it created.
  if (mongoose.connection.name === dbName) await mongoose.connection.dropDatabase();
  await mongoose.disconnect();
});
test('health reports real MongoDB connection and explicit demo mode', async () => {
  const r = await request(app).get('/api/health').expect(200);
  assert.equal(r.body.database, 'connected');
  assert.equal(r.body.mode, 'demo');
  assert.ok(!JSON.stringify(r.body).includes(config.mongoUri));
});
test('server issues signed HttpOnly identity and never trusts arbitrary userId', async () => {
  const r = await request(app).get('/api/bookmarks').expect(200);
  assert.match(r.headers['set-cookie'][0], /HttpOnly/);
  assert.match(r.headers['set-cookie'][0], /SameSite=Lax/);
  await userA
    .post('/api/bookmarks')
    .send({ articleId: article.id, userId: 'other-user' })
    .expect(400);
});
test('pagination produces 32 unique articles with stable snapshots', async () => {
  let page = 1,
    snapshot,
    ids = [];
  do {
    const r = await userA
      .get(`/api/articles?limit=5&page=${page}${snapshot ? `&snapshot=${snapshot}` : ''}`)
      .expect(200);
    ids.push(...r.body.articles.map((a) => a.id));
    snapshot = r.body.pagination.snapshot;
    page = r.body.pagination.nextPage;
  } while (page);
  assert.equal(ids.length, 32);
  assert.equal(new Set(ids).size, 32);
});
test('categories reset the server feed and exclude unrelated articles', async () => {
  for (const category of ['tech', 'finance', 'global', 'sports']) {
    const r = await userA.get(`/api/articles?category=${category}`).expect(200);
    assert.equal(r.body.articles.length, 8);
    assert.ok(r.body.articles.every((a) => a.category === category));
  }
});
test('invalid filters, page bounds, IDs and unknown snapshots return clear errors', async () => {
  for (const query of ['page=0', 'limit=1000', 'category=unknown', 'page=nope', 'unknown=true'])
    await userA.get(`/api/articles?${query}`).expect(400);
  await userA.get('/api/articles/not-an-id').expect(400);
  await userA.get('/api/articles/000000000000000000000000').expect(404);
  await userA.get(`/api/articles?snapshot=${randomUUID()}`).expect(410);
});
test('bookmark add is idempotent under concurrent duplicate requests', async () => {
  const results = await Promise.all(
    Array.from({ length: 5 }, () =>
      request(app).post('/api/bookmarks').set('Cookie', cookie).send({ articleId: article.id }),
    ),
  );
  assert.ok(results.every((r) => [200, 201].includes(r.status)));
  const r = await userA.get('/api/bookmarks').expect(200);
  assert.equal(r.body.articles.length, 1);
  assert.equal(r.body.articles[0].id, article.id);
  assert.ok(r.body.articles[0].savedAt);
  assert.equal(await Bookmark.countDocuments({ articleId: article.id }), 1);
});
test('separate users cannot read or remove each other’s bookmarks', async () => {
  const r = await userB.get('/api/bookmarks?userId=someone-else').expect(200);
  assert.equal(r.body.articles.length, 0);
  await userB.delete(`/api/bookmarks/${article.id}`).expect(200);
  assert.equal((await userA.get('/api/bookmarks')).body.articles.length, 1);
});
test('history is persisted once and updates its read timestamp', async () => {
  await userA.post('/api/history').send({ articleId: article.id }).expect(201);
  const before = (await userA.get('/api/history')).body.articles[0].savedAt;
  await userA.post('/api/history').send({ articleId: article.id }).expect(200);
  const r = await userA.get('/api/history').expect(200);
  assert.equal(r.body.articles.length, 1);
  assert.ok(r.body.articles[0].savedAt >= before);
  assert.equal((await userB.get('/api/history')).body.articles.length, 0);
  assert.equal(await History.countDocuments({ articleId: article.id }), 1);
});
test('summary endpoint returns three meaningful bullets and rejects missing articles', async () => {
  const r = await userA.post(`/api/articles/${article.id}/summarize`).send({}).expect(200);
  assert.equal(r.body.bullets.length, 3);
  assert.equal(r.body.insufficient, false);
  await userA.post('/api/articles/000000000000000000000000/summarize').send({}).expect(404);
});
test('chat endpoint validates empty/oversized input and declines unsupported questions', async () => {
  const endpoint = `/api/articles/${article.id}/ask`;
  for (const question of ['', 'a', 'a'.repeat(501)])
    await userA.post(endpoint).send({ question }).expect(400);
  const r = await userA
    .post(endpoint)
    .send({ question: 'What is the capital of Mars?' })
    .expect(200);
  assert.equal(r.body.supported, false);
  assert.equal(
    (await userA.post(endpoint).send({ question: 'What happened?' }).expect(200)).body.supported,
    true,
  );
});
test('briefing uses the current user’s persistent preference signals', async () => {
  const a = await userA.get('/api/briefing').expect(200),
    b = await userB.get('/api/briefing').expect(200);
  assert.deepEqual(a.body.preferredCategories[0], { category: article.category, score: 4 });
  assert.equal(b.body.preferredCategories.length, 0);
  assert.equal(new Set(b.body.recommendations.slice(0, 4).map((a) => a.category)).size, 4);
});
test('malformed JSON, oversized requests and cross-origin mutations are rejected', async () => {
  await userA
    .post('/api/bookmarks')
    .set('Content-Type', 'application/json')
    .send('{broken')
    .expect(400);
  await userA
    .post('/api/bookmarks')
    .send({ text: 'x'.repeat(17000) })
    .expect(413);
  await userA
    .post('/api/bookmarks')
    .set('Origin', 'https://untrusted.example')
    .send({ articleId: article.id })
    .expect(403);
});
test('live aggregation combines categories and providers with cache coalescing', async () => {
  let calls = 0;
  const service = createFeedService(
    { ...testConfig, demo: false, gnewsKey: 'fake', newsapiKey: 'fake' },
    async (provider, key, category) => {
      calls++;
      return demoArticles.filter((a) => a.category === category);
    },
  );
  const query = { category: 'all', page: 1, limit: 30 };
  const [a, b] = await Promise.all([service.list(query), service.list(query)]);
  assert.equal(calls, 8);
  assert.equal(a.pagination.total, 32);
  assert.equal(a.pagination.snapshot, b.pagination.snapshot);
  await service.list({ category: 'tech', page: 1, limit: 8 });
  assert.equal(calls, 8);
});
test('partial provider outage is disclosed and complete failure never becomes demo data', async () => {
  const cfg = { ...testConfig, demo: false, gnewsKey: 'fake', newsapiKey: 'fake' };
  const service = createFeedService(cfg, async (provider) => {
    if (provider === 'gnews') throw new AppError(503, 'Provider unavailable');
    return demoArticles.filter((a) => a.category === 'tech');
  });
  const result = await service.list({ category: 'tech', page: 1, limit: 8 });
  assert.equal(result.warnings.length, 1);
  assert.equal(result.mode, 'live');
  let calls = 0;
  const broken = createFeedService(cfg, async () => {
    calls++;
    throw new AppError(429, 'Quota reached');
  });
  await assert.rejects(
    broken.list({ category: 'tech', page: 1, limit: 8 }),
    (e) => e.status === 429,
  );
  await assert.rejects(
    broken.list({ category: 'tech', page: 1, limit: 8 }),
    (e) => e.status === 429,
  );
  assert.equal(calls, 2);
});
test('missing live configuration fails explicitly', async () => {
  const live = createApp({ ...testConfig, demo: false, gnewsKey: '', newsapiKey: '' });
  await request(live).get('/api/health').expect(503);
  const r = await request(live).get('/api/articles').expect(503);
  assert.equal(r.body.error.code, 'PROVIDER_NOT_CONFIGURED');
});
test('database reconnection and app recreation preserve bookmarks, history and article bodies', async () => {
  await mongoose.disconnect();
  await request(app).get('/api/articles').expect(503);
  await connectDatabase(config.mongoUri, { dbName });
  const restarted = createApp(testConfig, { aiDelay: 0 });
  const b = await request(restarted).get('/api/bookmarks').set('Cookie', cookie).expect(200);
  assert.equal(b.body.articles[0].id, article.id);
  const h = await request(restarted).get('/api/history').set('Cookie', cookie).expect(200);
  assert.equal(h.body.articles.length, 1);
  const a = await request(restarted)
    .get(`/api/articles/${article.id}`)
    .set('Cookie', cookie)
    .expect(200);
  assert.equal(a.body.article.content, article.content);
});
test('bookmark removal is persistent and repeatable', async () => {
  await userA.delete(`/api/bookmarks/${article.id}`).expect(200);
  await userA.delete(`/api/bookmarks/${article.id}`).expect(200);
  assert.equal((await userA.get('/api/bookmarks')).body.articles.length, 0);
});
test('expensive endpoints enforce rate limits', async () => {
  let status;
  for (let i = 0; i < 31; i++)
    status = (await userB.post(`/api/articles/${article.id}/summarize`).send({})).status;
  assert.equal(status, 429);
});

test('persistent daily budget atomically blocks requests beyond the configured limit', async () => {
  const scope = `test-${randomUUID()}`;
  const results = await Promise.allSettled(
    Array.from({ length: 8 }, () => reserveBudget(scope, 2)),
  );
  assert.equal(results.filter((r) => r.status === 'fulfilled').length, 2);
  assert.ok(results.filter((r) => r.status === 'rejected').every((r) => r.reason.status === 429));
  await assert.rejects(reserveBudget(scope, 2), (e) => e.code === 'DAILY_BUDGET_EXHAUSTED');
  assert.equal(await reserveBudget(scope, 2, new Date('2030-01-01T00:00:00Z')), 1);
});
test('provider cache survives service recreation and queues free-plan requests', async () => {
  const starts = [];
  const key = `test-${randomUUID()}`;
  const mock = async (provider, key, category) => {
    starts.push(Date.now());
    return demoArticles.filter((a) => a.category === category);
  };
  const first = createCachedProvider(testConfig, mock, 25);
  const [a, b] = await Promise.all([first('gnews', key, 'tech'), first('gnews', key, 'finance')]);
  assert.equal(a.length, 8);
  assert.equal(b.length, 8);
  assert.ok(starts[1] - starts[0] >= 20);
  const recreated = createCachedProvider(
    testConfig,
    async () => {
      throw new Error('Cache miss should not happen');
    },
    25,
  );
  assert.equal((await recreated('gnews', key, 'tech')).length, 8);
  assert.equal(starts.length, 2);
});
