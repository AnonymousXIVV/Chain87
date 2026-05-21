import React, { useEffect, useRef, useState } from 'react';

const NEWS_ENDPOINT = '/api/market/news?limit=12';
const REFRESH_MS = 5 * 60 * 1000;

function timeAgo(unixSec) {
  if (!unixSec) return '';
  const diff = Math.max(0, Math.floor(Date.now() / 1000 - unixSec));
  if (diff < 60) return `${diff}s ago`;
  if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
  if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`;
  return `${Math.floor(diff / 86400)}d ago`;
}

/**
 * MarketPulse — compact crypto market news feed.
 *
 * Replaces the dashboard's "Cards" widget when the agent has switched the
 * feature off. Pulls real headlines from CryptoCompare's free public news
 * API (no key required, CORS enabled), refreshes every 5 minutes, and lets
 * the user open each story in a new tab.
 */
function MarketPulse() {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [refreshedAt, setRefreshedAt] = useState(null);
  const [tick, setTick] = useState(0);
  const cancelledRef = useRef(false);

  const fetchNews = async () => {
    try {
      const res = await fetch(NEWS_ENDPOINT, { headers: { Accept: 'application/json' } });
      if (!res.ok) throw new Error('news_unavailable');
      const json = await res.json();
      if (cancelledRef.current) return;
      const list = Array.isArray(json?.items) ? json.items : [];
      setItems(
        list.slice(0, 12).map((n) => ({
          id: n.id,
          title: n.title,
          url: n.url,
          source: n.source || 'Crypto News',
          published: n.published_at,
          tags: [],
          image: n.image,
        }))
      );
      setError(null);
      setRefreshedAt(Date.now());
    } catch (e) {
      if (!cancelledRef.current) setError('Could not load news right now.');
    } finally {
      if (!cancelledRef.current) setLoading(false);
    }
  };

  useEffect(() => {
    cancelledRef.current = false;
    fetchNews();
    const id = setInterval(fetchNews, REFRESH_MS);
    return () => {
      cancelledRef.current = true;
      clearInterval(id);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Re-render every 30s so the "x ago" labels stay fresh.
  useEffect(() => {
    const id = setInterval(() => setTick((n) => n + 1), 30000);
    return () => clearInterval(id);
  }, []);

  const refreshLabel = refreshedAt
    ? timeAgo(Math.floor(refreshedAt / 1000))
    : '';

  return (
    <div className="cards-section market-news-section">
      <div className="market-news-header">
        <div className="market-news-title">
          <span className="market-news-dot" aria-hidden="true" />
          <span>Market News</span>
        </div>
        <button
          type="button"
          className="market-news-refresh"
          onClick={() => {
            setLoading(true);
            fetchNews();
          }}
          title="Refresh"
          aria-label="Refresh news"
        >
          <i className={`fas fa-rotate-right ${loading ? 'is-spinning' : ''}`} aria-hidden="true"></i>
        </button>
      </div>

      <div className="market-news-list" role="list">
        {loading && items.length === 0 && (
          <>
            <div className="market-news-skeleton" />
            <div className="market-news-skeleton" />
            <div className="market-news-skeleton" />
          </>
        )}

        {!loading && items.length === 0 && error && (
          <div className="market-news-empty">
            <i className="fas fa-triangle-exclamation" aria-hidden="true"></i>
            <span>{error}</span>
          </div>
        )}

        {items.map((item) => (
          <a
            key={item.id}
            className="market-news-item"
            href={item.url}
            target="_blank"
            rel="noopener noreferrer"
            role="listitem"
          >
            {item.image && (
              <span className="market-news-thumb" aria-hidden="true">
                <img src={item.image} alt="" loading="lazy" />
              </span>
            )}
            <div className="market-news-body">
              <div className="market-news-headline">{item.title}</div>
              <div className="market-news-meta">
                <span className="market-news-source">{item.source}</span>
                <span className="market-news-sep">•</span>
                <span className="market-news-time">{timeAgo(item.published)}</span>
                {item.tags[0] && (
                  <>
                    <span className="market-news-sep">•</span>
                    <span className="market-news-tag">{item.tags[0]}</span>
                  </>
                )}
              </div>
            </div>
            <i className="fas fa-arrow-up-right-from-square market-news-ext" aria-hidden="true"></i>
          </a>
        ))}
      </div>

      <div className="market-news-footer">
        <span className="market-news-foot-meta">
          <i className="fas fa-bolt" aria-hidden="true"></i>
          {refreshLabel ? `Updated ${refreshLabel}` : 'Live feed'}
        </span>
        <a
          className="market-news-more"
          href="https://www.coindesk.com/markets/"
          target="_blank"
          rel="noopener noreferrer"
        >
          More <i className="fas fa-arrow-right-long" aria-hidden="true"></i>
        </a>
      </div>
    </div>
  );
}

export default MarketPulse;
