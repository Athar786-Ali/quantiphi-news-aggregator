import { normalize } from './normalize.js';
import { AppError } from '../middleware/errors.js';
const categories = {
  all: 'general',
  tech: 'technology',
  finance: 'business',
  global: 'general',
  sports: 'sports',
};
export async function fetchProvider(provider, key, category, fetcher = fetch) {
  const isGnews = provider === 'gnews';
  const url = new URL(
    isGnews ? 'https://gnews.io/api/v4/top-headlines' : 'https://newsapi.org/v2/top-headlines',
  );
  url.searchParams.set(
    'category',
    isGnews && category === 'global' ? 'world' : categories[category],
  );
  const headers = {};
  if (isGnews) {
    url.searchParams.set('apikey', key);
    url.searchParams.set('lang', 'en');
    url.searchParams.set('max', '10');
  } else {
    headers['X-Api-Key'] = key;
    url.searchParams.set('country', 'us');
    url.searchParams.set('pageSize', '100');
  }
  url.searchParams.set('page', '1');
  let response;
  try {
    response = await fetcher(url, { headers, signal: AbortSignal.timeout(8000) });
  } catch {
    throw new AppError(
      503,
      `${provider} could not be reached. Please retry later.`,
      'PROVIDER_UNAVAILABLE',
    );
  }
  if (!response.ok)
    throw new AppError(
      response.status === 429 ? 429 : 503,
      response.status === 429
        ? `${provider} quota reached. Please retry later.`
        : `${provider} request failed. Check provider configuration and plan.`,
      'PROVIDER_ERROR',
    );
  let body;
  try {
    body = await response.json();
  } catch {
    throw new AppError(503, `${provider} returned invalid data.`, 'PROVIDER_ERROR');
  }
  if (!Array.isArray(body.articles) || body.status === 'error')
    throw new AppError(503, `${provider} returned an invalid response.`, 'PROVIDER_ERROR');
  return body.articles.map((raw) => normalize(raw, provider, category)).filter(Boolean);
}
