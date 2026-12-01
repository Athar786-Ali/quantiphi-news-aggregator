import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Newspaper,
  Bookmark,
  History,
  Sparkles,
  Radio,
  RefreshCw,
  BookOpen,
  Menu,
  X,
  LoaderCircle,
  CheckCircle2,
  AlertCircle,
} from 'lucide-react';
import { api, post } from './services/api';
import ArticleCard, { categoryNames } from './components/ArticleCard';
import ReadingModal from './components/ReadingModal';
const sections = [
  { id: 'feed', label: 'Discover', icon: Newspaper },
  { id: 'bookmarks', label: 'Bookmarks', icon: Bookmark },
  { id: 'history', label: 'Reading history', icon: History },
  { id: 'briefing', label: 'My briefing', icon: Sparkles },
];
const headings = {
  feed: [
    'YOUR DAILY PERSPECTIVE',
    'Less noise.',
    'More perspective.',
    'Stories worth your attention, all in one thoughtful space.',
  ],
  bookmarks: [
    'YOUR PERSONAL COLLECTION',
    'Good stories.',
    'Kept close.',
    'A reading list that stays with you. Pick up where curiosity left off.',
  ],
  history: [
    'YOUR READING JOURNEY',
    'Every story.',
    'A new perspective.',
    'Revisit the ideas you chose to remember.',
  ],
  briefing: [
    'CURATED AROUND YOUR CURIOSITY',
    'Your interests.',
    'The bigger picture.',
    'A personal edition shaped by the stories you read and save.',
  ],
};
export default function App() {
  const [section, setSection] = useState('feed'),
    [category, setCategory] = useState('all'),
    [articles, setArticles] = useState([]),
    [pagination, setPagination] = useState(null),
    [briefing, setBriefing] = useState(null);
  const [health, setHealth] = useState(null),
    [error, setError] = useState(''),
    [loading, setLoading] = useState(false),
    [warnings, setWarnings] = useState([]),
    [refresh, setRefresh] = useState(0);
  const [saved, setSaved] = useState(new Set()),
    [saving, setSaving] = useState(new Set()),
    [selected, setSelected] = useState(null),
    [toast, setToast] = useState(null),
    [mobileNav, setMobileNav] = useState(false);
  const sentinel = useRef(null),
    generation = useRef(0),
    busy = useRef(false),
    abort = useRef(null),
    activeSection = useRef(section);
  activeSection.current = section;
  useEffect(() => {
    api('/health')
      .then(setHealth)
      .catch(() => setHealth({ status: 'degraded' }));
    api('/bookmarks')
      .then((d) => setSaved(new Set(d.articles.map((a) => a.id))))
      .catch(() => {});
  }, [refresh]);
  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 4500);
    return () => clearTimeout(timer);
  }, [toast]);
  const load = useCallback(
    async (page = 1, snapshot, reset = false) => {
      if (busy.current && !reset) return;
      if (reset) {
        abort.current?.abort();
        generation.current += 1;
      }
      const current = generation.current,
        controller = new AbortController();
      abort.current = controller;
      busy.current = true;
      setLoading(true);
      setError('');
      try {
        const endpoint =
          section === 'feed'
            ? `/articles?category=${category}&page=${page}&limit=8${snapshot ? `&snapshot=${snapshot}` : ''}`
            : `/${section}`;
        const result = await api(endpoint, { signal: controller.signal });
        if (current !== generation.current) return;
        if (section === 'briefing') {
          setBriefing(result);
          setArticles(result.recommendations);
        } else
          setArticles((previous) => (reset ? result.articles : [...previous, ...result.articles]));
        setPagination(result.pagination || null);
        setWarnings(result.warnings || []);
      } catch (e) {
        if (current === generation.current && e.name !== 'AbortError') setError(e.message);
      } finally {
        if (current === generation.current) {
          busy.current = false;
          setLoading(false);
        }
      }
    },
    [section, category],
  );
  useEffect(() => {
    setArticles([]);
    setPagination(null);
    setBriefing(null);
    setWarnings([]);
    load(1, undefined, true);
    return () => {
      abort.current?.abort();
    };
  }, [load, refresh]);
  useEffect(() => {
    if (section !== 'feed' || !pagination?.hasMore || loading || error) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0].isIntersecting) load(pagination.nextPage, pagination.snapshot);
      },
      { rootMargin: '300px' },
    );
    if (sentinel.current) observer.observe(sentinel.current);
    return () => observer.disconnect();
  }, [section, pagination, loading, error, load]);
  async function toggleBookmark(article) {
    if (saving.has(article.id)) return;
    const wasSaved = saved.has(article.id);
    setSaving((s) => new Set(s).add(article.id));
    try {
      if (wasSaved) await api(`/bookmarks/${article.id}`, { method: 'DELETE' });
      else await post('/bookmarks', { articleId: article.id });
      setSaved((s) => {
        const n = new Set(s);
        wasSaved ? n.delete(article.id) : n.add(article.id);
        return n;
      });
      if (wasSaved && activeSection.current === 'bookmarks')
        setArticles((a) => a.filter((item) => item.id !== article.id));
      setToast({
        message: wasSaved ? 'Removed from your bookmarks.' : 'Story saved to your bookmarks.',
      });
    } catch (e) {
      setToast({ message: e.message, error: true });
    } finally {
      setSaving((s) => {
        const n = new Set(s);
        n.delete(article.id);
        return n;
      });
    }
  }
  const heading = headings[section];
  return (
    <div className="app-shell">
      <a href="#main-content" className="skip-link">
        Skip to stories
      </a>
      <header className="site-header">
        <div className="header-inner">
          <button
            className="brand"
            onClick={() => setSection('feed')}
            aria-label="NewsPulse AI home"
          >
            <span className="brand-icon">
              <Radio size={23} />
            </span>
            <span>
              NewsPulse<span className="brand-ai">AI</span>
            </span>
          </button>
          <button
            className="mobile-menu icon-button"
            aria-label="Toggle navigation"
            aria-expanded={mobileNav}
            onClick={() => setMobileNav(!mobileNav)}
          >
            {mobileNav ? <X /> : <Menu />}
          </button>
          <nav className={mobileNav ? 'main-nav open' : 'main-nav'} aria-label="Main navigation">
            {sections.map(({ id, label, icon: Icon }) => (
              <button
                key={id}
                className={section === id ? 'active' : ''}
                aria-current={section === id ? 'page' : undefined}
                onClick={() => {
                  setSection(id);
                  setMobileNav(false);
                }}
              >
                <Icon size={17} />
                {label}
                {id === 'bookmarks' && saved.size > 0 && (
                  <span className="count">{saved.size}</span>
                )}
              </button>
            ))}
          </nav>
          <div className="header-edition">
            <span>THE DAILY EDITION</span>
            <strong>Made for the curious.</strong>
          </div>
        </div>
      </header>
      <main id="main-content">
        <section className="hero">
          <div>
            <div className="eyebrow">{heading[0]}</div>
            <h1>
              {heading[1]}
              <br />
              <em>{heading[2]}</em>
            </h1>
            <p>{heading[3]}</p>
          </div>
          <aside className="hero-note">
            <span className="note-icon">
              <Sparkles size={24} />
            </span>
            <h2>A little clarity goes a long way.</h2>
            <p>
              Get the essentials with a three-point summary. Dive deeper when a story speaks to you.
            </p>
            <span>POWERED BY CURIOSITY</span>
          </aside>
        </section>
        <div className={`mode-banner ${health?.mode === 'live' ? 'live' : ''}`}>
          <span>
            <span className="status-dot" />
            {health?.mode === 'live'
              ? 'LIVE NEWS'
              : health?.mode === 'demo'
                ? 'DEMO EDITION'
                : 'CONNECTING'}
          </span>
          <p>
            {health?.mode === 'demo'
              ? 'Original fictional stories for demonstration. AI features use transparent, extractive simulation.'
              : health?.mode === 'live'
                ? 'News from configured providers. Summaries and Q&A use simulated, source-grounded intelligence.'
                : 'Checking news providers and database connection…'}
          </p>
          <span className="database-state">
            {health?.database === 'connected'
              ? 'MongoDB connected'
              : health?.status === 'degraded'
                ? 'Service unavailable'
                : 'Connecting'}
          </span>
        </div>
        {section === 'feed' && (
          <div className="category-bar">
            <div className="category-tabs" role="group" aria-label="News category">
              {Object.entries(categoryNames).map(([id, name]) => (
                <button
                  key={id}
                  className={category === id ? 'active' : ''}
                  aria-pressed={category === id}
                  onClick={() => setCategory(id)}
                >
                  {id === 'all' && <Newspaper size={15} />} {name}
                </button>
              ))}
            </div>
            <button
              className="refresh-button"
              onClick={() => setRefresh((r) => r + 1)}
              aria-label="Refresh feed"
            >
              <RefreshCw size={16} />
              <span>Refresh</span>
            </button>
          </div>
        )}
        <section className="stories-section" aria-label="Stories">
          <div className="section-title">
            <h2>
              {section === 'feed'
                ? category === 'all'
                  ? 'The latest, thoughtfully gathered.'
                  : `${categoryNames[category]}, in focus.`
                : section === 'bookmarks'
                  ? 'Saved for a quieter moment.'
                  : section === 'history'
                    ? 'The stories you’ve explored.'
                    : 'Your personal news briefing.'}
            </h2>
            <span>
              {pagination
                ? `${pagination.total} stories in this edition`
                : section === 'briefing'
                  ? 'MADE FOR YOU'
                  : `${articles.length} stories`}
            </span>
          </div>
          {warnings.map((w) => (
            <div className="warning-banner" key={w}>
              <AlertCircle size={17} />
              {w}
            </div>
          ))}
          {briefing && (
            <section className="briefing-panel">
              <div className="briefing-intro">
                <Sparkles size={24} />
                <div>
                  <h2>{briefing.greeting}</h2>
                  <p>{briefing.method}</p>
                </div>
              </div>
              <div className="preference-tags">
                {briefing.preferredCategories.length ? (
                  briefing.preferredCategories.map((c) => (
                    <span key={c.category}>
                      {categoryNames[c.category]} · interest score {c.score}
                    </span>
                  ))
                ) : (
                  <span>No reading signals yet. Here’s a balanced starting point.</span>
                )}
              </div>
              <div className="highlights">
                {briefing.highlights.map((h) => (
                  <button
                    key={h.id}
                    onClick={() => setSelected(briefing.recommendations.find((a) => a.id === h.id))}
                  >
                    <span>{categoryNames[h.category]}</span>
                    <h3>{h.title}</h3>
                    <p>{h.text}</p>
                  </button>
                ))}
              </div>
            </section>
          )}
          <div className="article-grid">
            {articles.map((a, i) => (
              <ArticleCard
                key={a.id}
                article={a}
                index={i}
                saved={saved.has(a.id)}
                saving={saving.has(a.id)}
                onBookmark={toggleBookmark}
                onOpen={setSelected}
              />
            ))}
            {loading &&
              Array.from({ length: articles.length ? 4 : 8 }, (_, i) => (
                <div key={`skeleton-${i}`} className="skeleton-card" aria-hidden="true">
                  <div />
                  <span />
                  <span />
                  <span />
                </div>
              ))}
          </div>
          {error && (
            <div className="empty-state error-state" role="alert">
              <AlertCircle size={28} />
              <h3>We couldn’t load this edition.</h3>
              <p>{error}</p>
              <button className="primary-button" onClick={() => load(1, undefined, true)}>
                <RefreshCw size={16} />
                Try again
              </button>
            </div>
          )}
          {!loading && !error && !articles.length && (
            <div className="empty-state">
              <BookOpen size={36} />
              <h3>
                {section === 'bookmarks'
                  ? 'Your next great read belongs here.'
                  : section === 'history'
                    ? 'Your reading journey starts with a story.'
                    : 'A quiet moment in the news.'}
              </h3>
              <p>
                {section === 'bookmarks'
                  ? 'Tap the bookmark icon on any story to save it for later.'
                  : section === 'history'
                    ? 'Open a story and choose “Add to history” to keep track.'
                    : 'No articles are available in this edition. Try another category.'}
              </p>
              {section !== 'feed' && (
                <button className="primary-button" onClick={() => setSection('feed')}>
                  Explore stories
                </button>
              )}
            </div>
          )}
          <div ref={sentinel} className="feed-end">
            {loading ? (
              <span role="status">
                <LoaderCircle className="spin" size={17} /> Gathering your stories…
              </span>
            ) : articles.length > 0 && !pagination?.hasMore ? (
              <>
                <span className="end-line" />
                <span>You’re all caught up. Make room for a little perspective.</span>
                <span className="end-line" />
              </>
            ) : (
              pagination?.hasMore && (
                <button
                  className="secondary-button"
                  onClick={() => load(pagination.nextPage, pagination.snapshot)}
                >
                  Load more stories
                </button>
              )
            )}
          </div>
        </section>
      </main>
      <footer>
        <div className="footer-brand">
          <Radio size={19} /> NewsPulse AI
        </div>
        <p>Stay informed. Stay curious. Stay human.</p>
        <span>Thoughtfully built · Simulated AI, clearly labeled</span>
      </footer>
      {selected && (
        <ReadingModal
          key={selected.id}
          initial={selected}
          saved={saved.has(selected.id)}
          saving={saving.has(selected.id)}
          onBookmark={toggleBookmark}
          onClose={() => setSelected(null)}
          onHistory={() => {
            setToast({ message: 'Added to your reading history.' });
            if (section === 'history') setRefresh((r) => r + 1);
          }}
        />
      )}{' '}
      {toast && (
        <div className={`toast ${toast.error ? 'toast-error' : ''}`} role="status">
          {toast.error ? <AlertCircle size={18} /> : <CheckCircle2 size={18} />} {toast.message}
          <button aria-label="Dismiss notification" onClick={() => setToast(null)}>
            <X size={15} />
          </button>
        </div>
      )}
    </div>
  );
}
