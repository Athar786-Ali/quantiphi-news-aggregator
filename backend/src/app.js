import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import rateLimit from 'express-rate-limit';
import mongoose from 'mongoose';
import { z } from 'zod';
import { fileURLToPath } from 'node:url';
import { existsSync } from 'node:fs';
import { config as defaultConfig } from './config.js';
import { Bookmark, History, publicArticle } from './models/index.js';
import { identity, requireDatabase } from './middleware/identity.js';
import { AppError, errorHandler } from './middleware/errors.js';
import { createFeedService } from './services/feed.js';
import { summarize, answerQuestion, buildBriefing } from './services/intelligence.js';
const idSchema = z.string().regex(/^[a-f0-9]{24}$/, 'Invalid article identifier.');
const pageSchema = z
  .object({
    category: z.enum(['all', 'tech', 'finance', 'global', 'sports']).default('all'),
    page: z.coerce.number().int().min(1).max(1000).default(1),
    limit: z.coerce.number().int().min(1).max(30).default(8),
    snapshot: z.uuid().optional(),
  })
  .strict();
const bookmarkBody = z.object({ articleId: idSchema }).strict();
async function activityArticles(Model, userId) {
  const entries = await Model.find({ userId })
    .sort({ accessedAt: -1 })
    .limit(500)
    .populate('articleId')
    .lean();
  return entries
    .filter((e) => e.articleId)
    .map((e) => ({ ...publicArticle(e.articleId), savedAt: e.accessedAt }));
}
export function createApp(config = defaultConfig, options = {}) {
  const app = express();
  const feed = options.feed || createFeedService(config);
  app.disable('x-powered-by');
  app.use(
    helmet({
      contentSecurityPolicy: {
        directives: {
          imgSrc: ["'self'", 'https:', 'http:', 'data:'],
          upgradeInsecureRequests: config.production ? [] : null,
        },
      },
    }),
  );
  app.use(cors({ origin: config.origin, credentials: true }));
  app.use(express.json({ limit: '16kb' }));
  app.use(cookieParser(config.cookieSecret));
  app.use('/api', (req, res, next) => {
    res.set('Cache-Control', 'no-store');
    if (
      !['GET', 'HEAD', 'OPTIONS'].includes(req.method) &&
      req.get('origin') &&
      req.get('origin') !== config.origin
    )
      throw new AppError(403, 'This origin is not permitted.', 'ORIGIN_REJECTED');
    next();
  });
  app.get('/api/health', (req, res) => {
    const db = mongoose.connection.readyState === 1;
    const providers = config.demo
      ? ['synthetic-demo']
      : [config.gnewsKey && 'gnews', config.newsapiKey && 'newsapi'].filter(Boolean);
    res
      .status(db && providers.length ? 200 : 503)
      .json({
        status: db && providers.length ? 'ready' : 'degraded',
        database: db ? 'connected' : 'unavailable',
        mode: config.demo ? 'demo' : 'live',
        providers,
        providerStatus: 'Configuration only; availability is checked when fetching news.',
        ai: 'Simulated extractive NLP; no external LLM',
      });
  });
  app.use('/api', requireDatabase, identity(config));
  const aiLimit = rateLimit({
    windowMs: 60000,
    limit: 30,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    handler: (req, res) =>
      res
        .status(429)
        .json({
          error: { code: 'RATE_LIMITED', message: 'Too many AI requests. Please wait a minute.' },
        }),
  });
  app.get('/api/articles', async (req, res) => {
    const result = await feed.list(pageSchema.parse(req.query));
    res.json(result);
  });
  app.get('/api/articles/:id', async (req, res) =>
    res.json({ article: await feed.get(idSchema.parse(req.params.id)) }),
  );
  app.post('/api/articles/:id/summarize', aiLimit, async (req, res) => {
    const article = await feed.get(idSchema.parse(req.params.id));
    await new Promise((resolve) => setTimeout(resolve, options.aiDelay ?? 350));
    res.json(summarize(article));
  });
  app.post('/api/articles/:id/ask', aiLimit, async (req, res) => {
    const { question, previousQuestion } = z
      .object({
        question: z.string().trim().min(3).max(500),
        previousQuestion: z.string().trim().max(500).optional(),
      })
      .strict()
      .parse(req.body);
    const article = await feed.get(idSchema.parse(req.params.id));
    await new Promise((resolve) => setTimeout(resolve, options.aiDelay ?? 250));
    res.json(answerQuestion(article, question, previousQuestion));
  });
  app.get('/api/bookmarks', async (req, res) =>
    res.json({ articles: await activityArticles(Bookmark, req.userId) }),
  );
  app.get('/api/history', async (req, res) =>
    res.json({ articles: await activityArticles(History, req.userId) }),
  );
  for (const [path, Model] of [
    ['bookmarks', Bookmark],
    ['history', History],
  ])
    app.post(`/api/${path}`, async (req, res) => {
      const { articleId } = bookmarkBody.parse(req.body);
      await feed.get(articleId);
      const update =
        path === 'history'
          ? { $set: { accessedAt: new Date() } }
          : { $setOnInsert: { accessedAt: new Date() } };
      let result;
      try {
        result = await Model.updateOne({ userId: req.userId, articleId }, update, { upsert: true });
      } catch (error) {
        if (error.code !== 11000) throw error;
        result = { upsertedCount: 0 };
      }
      res.status(result.upsertedCount ? 201 : 200).json({ articleId, saved: true });
    });
  app.delete('/api/bookmarks/:id', async (req, res) => {
    const articleId = idSchema.parse(req.params.id);
    await Bookmark.deleteOne({ userId: req.userId, articleId });
    res.json({ articleId, saved: false });
  });
  app.get('/api/briefing', async (req, res) => {
    const [bookmarks, history] = await Promise.all([
      activityArticles(Bookmark, req.userId),
      activityArticles(History, req.userId),
    ]);
    // Category fetches reuse the same 20-minute cache as the feed.
    const results = await Promise.allSettled(
      ['tech', 'finance', 'global', 'sports'].map((category) => feed.all(category)),
    );
    const articles = results.flatMap((r) => (r.status === 'fulfilled' ? r.value : []));
    if (!articles.length && results.every((r) => r.status === 'rejected')) throw results[0].reason;
    res.json({
      ...buildBriefing(articles, bookmarks, history),
      mode: config.demo ? 'demo' : 'live',
      warnings: results.some((r) => r.status === 'rejected')
        ? ['Some categories are unavailable. Briefing uses the available sources.']
        : [],
    });
  });
  app.use('/api', (req, res, next) => next(new AppError(404, 'API route not found.', 'NOT_FOUND')));
  const dist = fileURLToPath(new URL('../../frontend/dist/', import.meta.url));
  if (existsSync(dist)) {
    app.use(express.static(dist));
    app.get('/{*path}', (req, res) => res.sendFile(`${dist}/index.html`));
  }
  app.use(errorHandler);
  return app;
}
