import { createHash } from 'node:crypto';
import { ProviderBudget, ProviderCache } from '../models/index.js';
import { fetchProvider } from '../providers/live.js';
import { AppError } from '../middleware/errors.js';
const queues = new Map();
const lastStarted = new Map();
const inFlight = new Map();
const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
export async function reserveBudget(scope, limit, now = new Date()) {
  const id = `${scope}:${now.toISOString().slice(0, 10)}`;
  try {
    await ProviderBudget.updateOne({ _id: id }, { $setOnInsert: { used: 0 } }, { upsert: true });
  } catch (error) {
    if (error.code !== 11000) throw error;
  }
  const entry = await ProviderBudget.findOneAndUpdate(
    { _id: id, used: { $lt: limit } },
    { $inc: { used: 1 } },
    { new: true },
  );
  if (!entry)
    throw new AppError(
      429,
      'The application’s daily GNews request budget is exhausted. Cached editions remain available until expiry. The budget resets at 00:00 UTC.',
      'DAILY_BUDGET_EXHAUSTED',
    );
  return entry.used;
}
export function createCachedProvider(config, fetcher = fetchProvider, spacingMs = 1250) {
  return async (provider, key, category) => {
    // Fingerprint scopes caches without persisting the actual API key.
    const scope = `${provider}:${createHash('sha256').update(key).digest('hex').slice(0, 16)}`;
    const cacheId = `${scope}:${category}`;
    const cached = await ProviderCache.findById(cacheId).lean();
    if (cached && cached.expiresAt > new Date()) return cached.articles;
    if (inFlight.has(cacheId)) return inFlight.get(cacheId);
    const run = async () => {
      // Recheck after queueing: another request may have populated the persistent cache.
      const existing = await ProviderCache.findById(cacheId).lean();
      if (existing && existing.expiresAt > new Date()) return existing.articles;
      if (provider === 'gnews') {
        await delay(Math.max(0, (lastStarted.get(scope) || 0) + spacingMs - Date.now()));
        await reserveBudget(scope, config.gnewsDailyBudget || 90);
      }
      let articles;
      try {
        articles = await fetcher(provider, key, category);
      } finally {
        if (provider === 'gnews') lastStarted.set(scope, Date.now());
      }
      await ProviderCache.updateOne(
        { _id: cacheId },
        {
          $set: { articles, expiresAt: new Date(Date.now() + (config.cacheMinutes || 60) * 60000) },
        },
        { upsert: true },
      );
      return articles;
    };
    // GNews Free allows one request per second; category requests share this queue.
    const work = (queues.get(scope) || Promise.resolve()).then(run);
    queues.set(
      scope,
      work.catch(() => {}),
    );
    inFlight.set(cacheId, work);
    try {
      return await work;
    } finally {
      inFlight.delete(cacheId);
    }
  };
}
