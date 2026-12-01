import { useEffect, useRef, useState } from 'react';
import {
  X,
  Bookmark,
  Check,
  ExternalLink,
  MessageCircle,
  Send,
  Sparkles,
  LoaderCircle,
  History,
} from 'lucide-react';
import { api, post } from '../services/api';
import { ArticleImage, Published, categoryNames } from './ArticleCard';
export default function ReadingModal({ initial, saved, saving, onBookmark, onClose, onHistory }) {
  const [article, setArticle] = useState(initial),
    [error, setError] = useState(''),
    [historyBusy, setHistoryBusy] = useState(false),
    [inHistory, setInHistory] = useState(false);
  const [chatOpen, setChatOpen] = useState(false),
    [question, setQuestion] = useState(''),
    [messages, setMessages] = useState([]),
    [asking, setAsking] = useState(false);
  const dialog = useRef(null),
    messagesEnd = useRef(null),
    closeButton = useRef(null);
  useEffect(() => {
    const prior = document.activeElement;
    dialog.current.showModal();
    closeButton.current.focus();
    const controller = new AbortController();
    api(`/articles/${initial.id}`, { signal: controller.signal })
      .then((d) => setArticle(d.article))
      .catch((e) => {
        if (e.name !== 'AbortError') setError(e.message);
      });
    const oldOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      controller.abort();
      document.body.style.overflow = oldOverflow;
      prior?.focus();
    };
  }, [initial.id]);
  useEffect(() => {
    if (chatOpen) messagesEnd.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }, [messages, asking, chatOpen]);
  async function addHistory() {
    setHistoryBusy(true);
    setError('');
    try {
      await post('/history', { articleId: article.id });
      setInHistory(true);
      onHistory();
    } catch (e) {
      setError(e.message);
    } finally {
      setHistoryBusy(false);
    }
  }
  async function ask(text = question) {
    if (asking) return;
    setAsking(true);
    setQuestion('');
    const previousQuestion = [...messages].reverse().find((m) => m.role === 'user')?.text;
    setMessages((m) => [...m, { role: 'user', text }]);
    try {
      const result = await post(`/articles/${article.id}/ask`, {
        question: text,
        previousQuestion,
      });
      setMessages((m) => [...m, { role: 'assistant', text: result.answer }]);
    } catch (e) {
      setMessages((m) => [...m, { role: 'error', text: e.message }]);
    } finally {
      setAsking(false);
    }
  }
  return (
    <dialog
      className="reading-dialog"
      ref={dialog}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => {
        if (e.target === dialog.current) onClose();
      }}
      aria-labelledby="reading-title"
    >
      <div className="reader-topbar">
        <span>
          <span className="reader-dot" /> DISTRACTION-FREE READING
        </span>
        <button
          ref={closeButton}
          className="icon-button"
          aria-label="Close reading mode"
          onClick={onClose}
        >
          <X size={21} />
        </button>
      </div>
      <div className="reader-scroll">
        <ArticleImage article={article} className="reader-image" />
        <div className="reader-content">
          <div className="eyebrow">
            {categoryNames[article.category]} <span> / </span> {article.source}
          </div>
          <h1 id="reading-title">{article.title}</h1>
          <div className="reader-meta">
            <Published value={article.publishedAt} />
            {article.author && <span>By {article.author}</span>}
          </div>
          <p className="reader-description">{article.description}</p>
          <p className="reader-body">
            {article.content || 'This provider has not supplied body text for this article.'}
          </p>
          <div className="source-notice">{article.contentNotice}</div>
          {article.provider !== 'demo' && (
            <a
              className="original-link"
              href={article.articleUrl}
              target="_blank"
              rel="noopener noreferrer"
            >
              Read original article <ExternalLink size={15} />
            </a>
          )}
          <div className="reader-actions">
            <button
              className="primary-button"
              disabled={saving}
              onClick={() => onBookmark(article)}
            >
              {saved ? <Check size={17} /> : <Bookmark size={17} />}{' '}
              {saved ? 'Bookmarked' : 'Bookmark story'}
            </button>
            <button
              className="secondary-button"
              disabled={historyBusy || inHistory}
              onClick={addHistory}
            >
              {inHistory ? <Check size={17} /> : <History size={17} />}{' '}
              {inHistory ? 'Added to history' : 'Add to history'}
            </button>
            <button
              className="secondary-button"
              aria-expanded={chatOpen}
              onClick={() => setChatOpen(!chatOpen)}
            >
              <MessageCircle size={17} /> Ask AI
            </button>
          </div>
          {error && (
            <p role="alert" className="inline-error">
              {error}
            </p>
          )}
          {chatOpen && (
            <section className="chat-panel">
              <div className="chat-heading">
                <Sparkles size={20} />
                <div>
                  <h2>A little more context.</h2>
                  <p>Simulated Q&A · Answers retrieved from this article only</p>
                </div>
              </div>
              <div className="messages" aria-live="polite">
                {messages.length === 0 && (
                  <p className="chat-intro">
                    Ask about the story. I’ll find relevant passages, and say when the source
                    doesn’t have an answer.
                  </p>
                )}
                {messages.map((m, i) => (
                  <div key={i} className={`message ${m.role}`}>
                    <strong>{m.role === 'user' ? 'You' : 'NewsPulse'}</strong>
                    <p>{m.text}</p>
                  </div>
                ))}
                {asking && (
                  <div className="thinking">
                    <LoaderCircle size={16} className="spin" /> Looking through the source…
                  </div>
                )}
                <div ref={messagesEnd} />
              </div>
              <div className="suggestions">
                {[
                  'What happened?',
                  'Why is this important?',
                  'Who is involved?',
                  'What are the key takeaways?',
                  'Explain this article in simple terms.',
                ].map((q) => (
                  <button disabled={asking} key={q} onClick={() => ask(q)}>
                    {q}
                  </button>
                ))}
              </div>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  ask();
                }}
                className="chat-form"
              >
                <label className="sr-only" htmlFor="question">
                  Ask a question about this article
                </label>
                <input
                  id="question"
                  value={question}
                  onChange={(e) => setQuestion(e.target.value)}
                  placeholder="What would you like to understand?"
                  autoComplete="off"
                />
                <button
                  className="primary-button"
                  type="submit"
                  disabled={asking}
                  aria-label="Send question"
                >
                  <Send size={18} />
                </button>
              </form>
            </section>
          )}
        </div>
      </div>
    </dialog>
  );
}
