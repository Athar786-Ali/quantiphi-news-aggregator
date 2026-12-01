import test from 'node:test';
import assert from 'node:assert/strict';
import { normalize, canonicalUrl, safeUrl, deduplicate } from '../src/providers/normalize.js';
import { fetchProvider } from '../src/providers/live.js';
import { demoArticles } from '../src/providers/demo.js';
import { summarize, answerQuestion, buildBriefing } from '../src/services/intelligence.js';
const raw = {
  title: 'A useful headline',
  description: 'A useful description.',
  content: 'A source body.',
  url: 'https://example.com/news?utm_source=test&b=2&a=1#section',
  source: { name: 'Source' },
  publishedAt: '2026-12-01T12:00:00Z',
};
test('provider schemas normalize to the same stable article identity', () => {
  const a = normalize({ ...raw, image: 'https://example.com/g.jpg' }, 'gnews', 'tech');
  const b = normalize(
    { ...raw, url: 'https://example.com/news?a=1&b=2', urlToImage: 'https://example.com/n.jpg' },
    'newsapi',
    'tech',
  );
  assert.equal(a.id, b.id);
  assert.match(a.id, /^[a-f0-9]{24}$/);
  assert.equal(a.imageUrl, 'https://example.com/g.jpg');
  assert.equal(b.imageUrl, 'https://example.com/n.jpg');
});
test('unsafe URLs, removed stories, malformed dates and HTML are handled', () => {
  assert.equal(safeUrl('javascript:alert(1)'), '');
  assert.equal(safeUrl('https://user:pass@example.com'), '');
  assert.equal(normalize({ ...raw, url: 'file:///private' }, 'gnews', 'tech'), null);
  assert.equal(normalize({ ...raw, title: '[Removed]' }, 'newsapi', 'tech'), null);
  const a = normalize(
    {
      ...raw,
      title: '<script>bad()</script> News',
      publishedAt: 'bad-date',
      content: 'Body [+234 chars]',
    },
    'newsapi',
    'finance',
  );
  assert.equal(a.publishedAt, null);
  assert.equal(a.content, 'Body');
  assert.ok(!a.title.includes('<'));
});
test('canonical URLs remove trackers but retain meaningful query parameters', () => {
  assert.equal(
    canonicalUrl('https://example.com/path/?utm_campaign=x&id=2#x'),
    'https://example.com/path?id=2',
  );
});
test('deduplication removes duplicate article IDs and null entries', () => {
  const a = normalize(raw, 'gnews', 'tech');
  assert.equal(deduplicate([a, a, null]).length, 1);
});
test('GNews adapter applies categories, language, free-plan limit and timeout', async () => {
  let seen;
  const a = await fetchProvider('gnews', 'test-key', 'global', async (url, options) => {
    seen = { url, options };
    return { ok: true, json: async () => ({ articles: [raw] }) };
  });
  assert.equal(seen.url.searchParams.get('category'), 'world');
  assert.equal(seen.url.searchParams.get('max'), '10');
  assert.equal(seen.url.searchParams.get('lang'), 'en');
  assert.ok(seen.options.signal);
  assert.equal(a.length, 1);
});
test('NewsAPI adapter uses header authentication and business category', async () => {
  let seen;
  await fetchProvider('newsapi', 'test-key', 'finance', async (url, options) => {
    seen = { url, options };
    return { ok: true, json: async () => ({ status: 'ok', articles: [raw] }) };
  });
  assert.equal(seen.url.searchParams.get('category'), 'business');
  assert.equal(seen.url.searchParams.get('apiKey'), null);
  assert.equal(seen.options.headers['X-Api-Key'], 'test-key');
});
test('provider rate limits, network failures and malformed bodies become safe errors', async () => {
  await assert.rejects(
    fetchProvider('gnews', 'secret', 'tech', async () => ({ ok: false, status: 429 })),
    (e) => e.status === 429 && !e.message.includes('secret'),
  );
  await assert.rejects(
    fetchProvider('gnews', 'secret', 'tech', async () => {
      throw new Error('network');
    }),
    (e) => e.status === 503,
  );
  await assert.rejects(
    fetchProvider('newsapi', 'secret', 'tech', async () => ({
      ok: true,
      json: async () => ({ status: 'error' }),
    })),
    (e) => e.status === 503,
  );
  await assert.rejects(
    fetchProvider('gnews', 'secret', 'tech', async () => ({
      ok: true,
      json: async () => {
        throw new Error();
      },
    })),
    (e) => e.status === 503,
  );
});
test('all demo articles yield three distinct source-grounded summary bullets', () => {
  for (const article of demoArticles) {
    const result = summarize(article);
    assert.equal(result.bullets.length, 3);
    assert.equal(new Set(result.bullets).size, 3);
    assert.equal(result.insufficient, false);
    for (const bullet of result.bullets) assert.ok(article.content.includes(bullet));
  }
  assert.notDeepEqual(summarize(demoArticles[0]).bullets, summarize(demoArticles[8]).bullets);
});
test('summaries remove redundant sentences and disclose insufficient information', () => {
  const result = summarize({
    title: '',
    description: 'One fact is available.',
    content: 'One fact is available.',
  });
  assert.equal(result.bullets.length, 3);
  assert.equal(result.insufficient, true);
  assert.equal(result.bullets.filter((b) => b === 'One fact is available.').length, 1);
  assert.equal(summarize({}).bullets.length, 3);
  assert.equal(summarize({}).insufficient, true);
});
test('article chatbot returns grounded answers for broad and specific questions', () => {
  const article = demoArticles[0];
  assert.equal(answerQuestion(article, 'What happened?').supported, true);
  const result = answerQuestion(article, 'Who is involved?');
  assert.equal(result.supported, true);
  assert.match(result.answer, /Willow Lab/);
  assert.equal(answerQuestion(article, 'battery consumption?').supported, true);
});
test('unsupported questions including entity overlap do not invent answers', () => {
  for (const question of [
    'What is the capital of Mars?',
    'What is Willow Lab annual revenue?',
    'What is the price of the laptop?',
    'Who won the lottery?',
  ]) {
    const result = answerQuestion(demoArticles[0], question);
    assert.equal(result.supported, false, question);
    assert.match(result.answer, /does not contain enough information/);
  }
});
test('new-user briefing is balanced and deduplicated', () => {
  const b = buildBriefing([...demoArticles, ...demoArticles], [], []);
  assert.equal(b.preferredCategories.length, 0);
  assert.equal(b.recommendations.length, 6);
  assert.equal(new Set(b.recommendations.map((a) => a.id)).size, 6);
  assert.equal(new Set(b.recommendations.slice(0, 4).map((a) => a.category)).size, 4);
});
test('bookmarks contribute three times the reading preference signal', () => {
  const a = demoArticles[0],
    b = buildBriefing(demoArticles, [a], [a]);
  assert.deepEqual(b.preferredCategories[0], { category: 'tech', score: 4 });
  assert.ok(b.recommendations.every((a) => a.category === 'tech'));
  assert.equal(b.highlights.length, 3);
});
