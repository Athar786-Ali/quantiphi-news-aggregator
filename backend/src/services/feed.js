import { randomUUID } from 'node:crypto';
import { Article, publicArticle } from '../models/index.js';
import { createCachedProvider } from './provider-cache.js';
import { deduplicate } from '../providers/normalize.js';
import { demoArticles } from '../providers/demo.js';
import { AppError } from '../middleware/errors.js';
export function createFeedService(config, providerFetch = createCachedProvider(config)) {
  const snapshots = new Map();
  const current = new Map();
  const pending = new Map();
  const cooldown = new Map();
  const ttl = (config.cacheMinutes || 60) * 60 * 1000;
  async function build(category) {
    const now = Date.now();
    for (const [key, snapshot] of snapshots) if (snapshot.expiresAt < now) snapshots.delete(key);
    if (cooldown.get(category)?.until > now) throw cooldown.get(category).error;
    let articles,
      warnings = [];
    if (config.demo)
      articles = demoArticles.filter((a) => category === 'all' || a.category === category);
    else if (category === 'all') {
      const results = await Promise.allSettled(
        ['tech', 'finance', 'global', 'sports'].map((c) => getSnapshot(c)),
      );
      articles = results.flatMap((r) => (r.status === 'fulfilled' ? r.value.articles : []));
      warnings = results.flatMap((r, i) =>
        r.status === 'fulfilled'
          ? r.value.warnings
          : [`${['Technology', 'Finance', 'Global', 'Sports'][i]} is unavailable in this edition.`],
      );
      if (results.every((r) => r.status === 'rejected')) throw results[0].reason;
    } else {
      const providers = [
        ['gnews', config.gnewsKey],
        ['newsapi', config.newsapiKey],
      ].filter(([, key]) => key);
      if (!providers.length)
        throw new AppError(
          503,
          'Configure GNEWS_API_KEY or NEWSAPI_KEY, or explicitly enable DEMO_MODE.',
          'PROVIDER_NOT_CONFIGURED',
        );
      const results = await Promise.allSettled(
        providers.map(([name, key]) => providerFetch(name, key, category)),
      );
      articles = results.flatMap((result) => (result.status === 'fulfilled' ? result.value : []));
      warnings = results.flatMap((result, i) =>
        result.status === 'rejected'
          ? [`${providers[i][0]} is unavailable; its articles are omitted.`]
          : [],
      );
      if (results.every((r) => r.status === 'rejected')) {
        const error = results[0].reason;
        cooldown.set(category, { until: now + 60000, error });
        throw error;
      }
    }
    articles = deduplicate(articles).sort(
      (a, b) =>
        (Date.parse(b.publishedAt) || 0) - (Date.parse(a.publishedAt) || 0) ||
        a.id.localeCompare(b.id),
    );
    if (articles.length)
      await Article.bulkWrite(
        articles.map(({ id, ...article }) => ({
          updateOne: { filter: { _id: id }, update: { $set: article }, upsert: true },
        })),
      );
    const snapshot = { id: randomUUID(), category, articles, warnings, expiresAt: now + ttl };
    snapshots.set(snapshot.id, snapshot);
    current.set(category, snapshot.id);
    return snapshot;
  }
  async function getSnapshot(category, id) {
    if (id) {
      const found = snapshots.get(id);
      if (!found || found.expiresAt < Date.now())
        throw new AppError(
          410,
          'This feed has expired. Refresh to load a new edition.',
          'FEED_EXPIRED',
        );
      if (found.category !== category)
        throw new AppError(400, 'Feed snapshot does not match the category.', 'INVALID_SNAPSHOT');
      return found;
    }
    const cached = snapshots.get(current.get(category));
    if (cached && cached.expiresAt > Date.now()) return cached;
    if (!pending.has(category))
      pending.set(
        category,
        build(category).finally(() => pending.delete(category)),
      );
    return pending.get(category);
  }
  return {
    async list({ category, page, limit, snapshot: id }) {
      const snapshot = await getSnapshot(category, id);
      const start = (page - 1) * limit,
        hasMore = start + limit < snapshot.articles.length;
      return {
        articles: snapshot.articles.slice(start, start + limit),
        pagination: {
          page,
          limit,
          hasMore,
          nextPage: hasMore ? page + 1 : null,
          snapshot: snapshot.id,
          total: snapshot.articles.length,
        },
        mode: config.demo ? 'demo' : 'live',
        warnings: snapshot.warnings,
      };
    },
    async all(category = 'all') {
      return (await getSnapshot(category)).articles;
    },
    async get(id) {
      const article = await Article.findById(id).lean();
      if (!article)
        throw new AppError(
          404,
          'Article not found. Open a story from the feed first.',
          'ARTICLE_NOT_FOUND',
        );
      return publicArticle(article);
    },
  };
}
