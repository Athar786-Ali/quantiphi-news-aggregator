import { useState } from 'react';
import { Bookmark, Check, Sparkles, ChevronUp, LoaderCircle, Clock3 } from 'lucide-react';
import { post } from '../services/api';
export const categoryNames = {
  all: 'All stories',
  tech: 'Technology',
  finance: 'Finance',
  global: 'Global',
  sports: 'Sports',
};
export function ArticleImage({ article, className = '' }) {
  return (
    <img
      className={className}
      src={article.imageUrl || `/images/${article.category}.svg`}
      alt=""
      loading="lazy"
      onError={(e) => {
        e.currentTarget.onerror = null;
        e.currentTarget.src = '/images/global.svg';
      }}
    />
  );
}
export function Published({ value }) {
  return (
    <time dateTime={value || undefined}>
      {value
        ? new Date(value).toLocaleString('en-IN', {
            month: 'short',
            day: 'numeric',
            hour: 'numeric',
            minute: '2-digit',
          })
        : 'Date unavailable'}
    </time>
  );
}
export default function ArticleCard({ article, saved, saving, onBookmark, onOpen, index = 0 }) {
  const [summary, setSummary] = useState(null),
    [expanded, setExpanded] = useState(false),
    [busy, setBusy] = useState(false),
    [error, setError] = useState('');
  async function summarize() {
    if (summary) {
      setExpanded(!expanded);
      return;
    }
    setBusy(true);
    setError('');
    try {
      const result = await post(`/articles/${article.id}/summarize`);
      setSummary(result);
      setExpanded(true);
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <article
      className={`article-card ${expanded ? 'expanded' : ''}`}
      style={{ animationDelay: `${Math.min(index, 8) * 35}ms` }}
    >
      <button
        className="cover-button"
        onClick={() => onOpen(article)}
        aria-label={`Read ${article.title}`}
      >
        <ArticleImage article={article} />
        <span className={`category-badge ${article.category}`}>
          {categoryNames[article.category]}
        </span>
        {article.provider === 'demo' && <span className="fiction-label">FICTIONAL STORY</span>}
      </button>
      <div className="card-body">
        <div className="source-line">
          <span className="source-mark">N</span>
          {article.source}
        </div>
        <h2>
          <button onClick={() => onOpen(article)}>{article.title}</button>
        </h2>
        {expanded ? (
          <div className="summary-box">
            <div className="summary-title">
              <Sparkles size={15} /> THE QUICK READ
            </div>
            <ul>
              {summary.bullets.map((b, i) => (
                <li key={i}>{b}</li>
              ))}
            </ul>
            <small>Simulated AI · Extracted from the source</small>
          </div>
        ) : (
          <p className="description">
            {article.description || 'Open this story to read the available source text.'}
          </p>
        )}
        {article.reason && <p className="recommendation-reason">{article.reason}</p>}
        <div className="time-line">
          <Clock3 size={13} />
          <Published value={article.publishedAt} />
        </div>
        {error && (
          <p className="inline-error" role="alert">
            {error}
          </p>
        )}
        <div className="card-actions">
          <button className="summary-button" disabled={busy} onClick={summarize}>
            {busy ? (
              <LoaderCircle className="spin" size={16} />
            ) : expanded ? (
              <ChevronUp size={16} />
            ) : (
              <Sparkles size={16} />
            )}{' '}
            {busy ? 'Finding the essentials…' : expanded ? 'Collapse summary' : 'Summarize'}
          </button>
          <button
            className={`save-button ${saved ? 'saved' : ''}`}
            disabled={saving}
            aria-label={saved ? `Remove bookmark: ${article.title}` : `Bookmark: ${article.title}`}
            aria-pressed={saved}
            onClick={() => onBookmark(article)}
          >
            {saving ? (
              <LoaderCircle size={17} className="spin" />
            ) : saved ? (
              <Check size={17} />
            ) : (
              <Bookmark size={17} />
            )}
          </button>
        </div>
      </div>
    </article>
  );
}
