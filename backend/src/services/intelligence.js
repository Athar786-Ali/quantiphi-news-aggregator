import { cleanText } from '../providers/normalize.js';
const stopwords = new Set(
  'a an the and or but in on at to of for with by from as is are was were be been being it its this that these those will would could should have has had do does did not their they them he she his her we our you your into about before after more than only also each can what why how who when where which explain article simple terms happened important key takeaways please tell me'.split(
    ' ',
  ),
);
export const tokens = (text) =>
  (text.toLowerCase().match(/[a-z]{3,}/g) || []).filter((w) => !stopwords.has(w));
export function sentences(article) {
  const text =
    [article.description, article.content].map(cleanText).filter(Boolean).join(' ') ||
    cleanText(article.title);
  const parts = text.match(/[^.!?]+[.!?]+|[^.!?]+$/g) || [];
  return [...new Set(parts.map((s) => s.trim()).filter((s) => s.length > 15))];
}
function similarity(a, b) {
  const left = new Set(tokens(a)),
    right = new Set(tokens(b));
  return (
    [...left].filter((t) => right.has(t)).length / Math.max(1, Math.min(left.size, right.size))
  );
}
export function summarize(article) {
  const units = sentences(article);
  const frequencies = {};
  units.forEach((s) =>
    tokens(s).forEach((t) => {
      frequencies[t] = (frequencies[t] || 0) + 1;
    }),
  );
  const titleTokens = new Set(tokens(article.title || ''));
  const ranked = units
    .map((text, index) => ({
      text,
      index,
      score:
        tokens(text).reduce(
          (sum, t) => sum + (frequencies[t] || 0) + (titleTokens.has(t) ? 2 : 0),
          0,
        ) / Math.sqrt(Math.max(1, tokens(text).length)),
    }))
    .sort((a, b) => b.score - a.score || a.index - b.index);
  const chosen = [];
  for (const item of ranked) {
    if (chosen.every((x) => similarity(x.text, item.text) < 0.78)) chosen.push(item);
    if (chosen.length === 3) break;
  }
  const bullets = chosen
    .sort((a, b) => a.index - b.index)
    .map((s) => (s.text.length > 300 ? `${s.text.slice(0, 297).replace(/\s+\S*$/, '')}…` : s.text));
  const insufficient = bullets.length < 3;
  const notices = [
    'The source does not provide another distinct detail.',
    'More source text is needed for an additional takeaway.',
    'No further supported information is available.',
  ];
  while (bullets.length < 3) bullets.push(notices[bullets.length]);
  return { bullets, method: 'Simulated AI · extractive sentence ranking', insufficient };
}
export function answerQuestion(article, question, previousQuestion = '') {
  const units = sentences(article);
  const q = question.toLowerCase();
  const broad =
    /^(what happened\??|what are the key takeaways\??|explain this article in simple terms\.?|summarize( this article)?\.?)$/i.test(
      question.trim(),
    );
  if (broad)
    return {
      answer: summarize(article).bullets.join(' '),
      supported: units.length > 0,
      method: 'Simulated, source-grounded retrieval',
      evidence: units.slice(0, 3),
    };
  const query = tokens(`${question} ${/\b(it|that|they|this)\b/.test(q) ? previousQuestion : ''}`);
  const intent = /^why is this important\??$/i.test(question.trim())
    ? /because|aim|help|reduce|improv|so that|goal|hope|purpose/i
    : /^who is involved\??$/i.test(question.trim())
      ? /team|club|council|studio|group|volunteer|research|cooperative|students|organizer|lab/i
      : null;
  const uniqueQuery = [...new Set(query)];
  const ranked = units
    .map((text) => {
      const words = new Set(tokens(text));
      const matches = uniqueQuery.filter((t) => words.has(t)).length;
      return {
        text,
        score: matches + (intent?.test(text) ? 2 : 0),
        covered: matches / Math.max(1, uniqueQuery.length),
      };
    })
    .filter((x) => (intent ? intent.test(x.text) : x.covered >= 0.6 && x.score > 0))
    .sort((a, b) => b.score - a.score);
  if (!ranked.length)
    return {
      answer:
        'The available article text does not contain enough information to answer that question. Try asking about a detail mentioned in the story.',
      supported: false,
      evidence: [],
      method: 'Simulated, source-grounded retrieval',
    };
  const evidence = ranked.slice(0, 2).map((x) => x.text);
  return {
    answer: `From the available source: ${evidence.join(' ')}`,
    supported: true,
    evidence,
    method: 'Simulated, source-grounded retrieval',
  };
}
export function buildBriefing(articles, bookmarks, history, now = Date.now()) {
  const weights = { tech: 0, finance: 0, global: 0, sports: 0 };
  for (const [items, weight] of [
    [bookmarks, 3],
    [history, 1],
  ])
    for (const a of items) if (a.category in weights) weights[a.category] += weight;
  const preferred = Object.entries(weights)
    .filter(([, score]) => score > 0)
    .sort((a, b) => b[1] - a[1])
    .map(([category, score]) => ({ category, score }));
  const read = new Set(history.map((a) => a.id));
  const ranked = [...new Map(articles.map((a) => [a.id, a])).values()]
    .map((a) => {
      const ageHours = Math.max(0, (now - (Date.parse(a.publishedAt) || 0)) / 3600000);
      const score =
        (weights[a.category] || 0) + 2 / (1 + ageHours / 24) + (read.has(a.id) ? 0 : 0.5);
      return {
        ...a,
        score,
        reason: weights[a.category]
          ? `Because you read or saved ${a.category} stories`
          : 'A fresh perspective from your general briefing',
      };
    })
    .sort((a, b) => b.score - a.score || a.id.localeCompare(b.id));
  let recommendations = ranked.slice(0, 6);
  if (!preferred.length) {
    const balanced = ['tech', 'finance', 'global', 'sports']
      .map((c) => ranked.find((a) => a.category === c))
      .filter(Boolean);
    recommendations = [...new Map([...balanced, ...ranked].map((a) => [a.id, a])).values()].slice(
      0,
      6,
    );
  }
  return {
    greeting: preferred.length
      ? 'Your interests, in perspective.'
      : 'A fresh start. A wider perspective.',
    preferredCategories: preferred,
    recommendations,
    highlights: recommendations
      .slice(0, 3)
      .map((a) => ({
        id: a.id,
        category: a.category,
        title: a.title,
        text: summarize(a).bullets[0],
      })),
    method:
      'Simulated personalized briefing · bookmarks × 3, reading × 1, plus recency and unread signals',
  };
}
