import { createHash } from 'node:crypto';
export function safeUrl(value) {
  try {
    const u = new URL(value);
    return ['https:', 'http:'].includes(u.protocol) && !u.username && !u.password ? u.href : '';
  } catch {
    return '';
  }
}
export function canonicalUrl(value) {
  const safe = safeUrl(value);
  if (!safe) return '';
  const u = new URL(safe);
  u.hash = '';
  for (const key of [...u.searchParams.keys()])
    if (/^(utm_|fbclid|gclid)/i.test(key)) u.searchParams.delete(key);
  u.searchParams.sort();
  u.pathname = u.pathname.replace(/\/$/, '') || '/';
  return u.href;
}
export function cleanText(value) {
  return typeof value === 'string'
    ? value
        .replace(/<[^>]*>/g, ' ')
        .replace(/\[\+\d+ chars\]/g, '')
        .replace(/\s+/g, ' ')
        .trim()
        .slice(0, 20000)
    : '';
}
export function normalize(raw, provider, category) {
  const articleUrl = canonicalUrl(raw.url);
  const title = cleanText(raw.title);
  if (!articleUrl || !title || title === '[Removed]') return null;
  return {
    id: createHash('sha256').update(articleUrl).digest('hex').slice(0, 24),
    title,
    description: cleanText(raw.description),
    content: cleanText(raw.content),
    imageUrl: safeUrl(provider === 'gnews' ? raw.image : raw.urlToImage),
    articleUrl,
    source: cleanText(raw.source?.name) || 'Unknown source',
    author: cleanText(raw.author),
    publishedAt: Number.isNaN(Date.parse(raw.publishedAt))
      ? null
      : new Date(raw.publishedAt).toISOString(),
    category: category === 'all' ? 'global' : category,
    provider,
    contentNotice:
      'Only the text supplied by the provider is available. Open the original for the full story.',
  };
}
export function deduplicate(articles) {
  return [...new Map(articles.filter(Boolean).map((a) => [a.id, a])).values()];
}
