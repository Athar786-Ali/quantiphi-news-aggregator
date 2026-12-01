export const config = {
  port: Number(process.env.PORT || 4000),
  origin: process.env.CLIENT_ORIGIN || 'http://127.0.0.1:5173',
  mongoUri: process.env.MONGODB_URI || 'mongodb://127.0.0.1:27019/newspulse',
  demo: process.env.DEMO_MODE === 'true',
  cacheMinutes: Math.max(20, Number(process.env.CACHE_TTL_MINUTES) || 60),
  gnewsDailyBudget: Math.min(100, Math.max(1, Number(process.env.GNEWS_DAILY_BUDGET) || 90)),
  gnewsKey: process.env.GNEWS_API_KEY || '',
  newsapiKey: process.env.NEWSAPI_KEY || '',
  production: process.env.NODE_ENV === 'production',
  cookieSecret: process.env.COOKIE_SECRET || 'local-development-only-change-before-deployment',
};
if (config.production && (!process.env.COOKIE_SECRET || process.env.COOKIE_SECRET.length < 32))
  throw new Error('Set COOKIE_SECRET to at least 32 characters in production.');
