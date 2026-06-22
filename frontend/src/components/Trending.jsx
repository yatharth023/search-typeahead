/**
 * Trending — Displays trending search queries
 * 
 * Fetches GET /trending on mount and whenever refreshTrigger changes.
 */

import { useState, useEffect } from 'react';

const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:3001';

function formatCount(num) {
  if (num >= 1000000) return (num / 1000000).toFixed(1) + 'M';
  if (num >= 1000) return num.toLocaleString('en-US');
  return num.toString();
}

function Trending({ refreshTrigger = 0 }) {
  const [trending, setTrending] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    let cancelled = false;

    setLoading(true);
    setError(null);

    fetch(`${API_BASE}/trending`)
      .then(res => {
        if (!res.ok) throw new Error('Failed to fetch trending');
        return res.json();
      })
      .then(data => {
        if (!cancelled) {
          setTrending(data);
          setLoading(false);
        }
      })
      .catch(err => {
        if (!cancelled) {
          setError(err.message);
          setLoading(false);
        }
      });

    return () => { cancelled = true; };
  }, [refreshTrigger]);

  return (
    <section className="trending-section">
      <h2 className="trending-title">Trending Searches</h2>

      {loading && <p className="trending-loading">Loading...</p>}

      {error && <p className="trending-error">Failed to load trending: {error}</p>}

      {!loading && !error && trending.length === 0 && (
        <p className="trending-empty">No trending searches yet. Start searching!</p>
      )}

      {!loading && trending.length > 0 && (
        <ol className="trending-list">
          {trending.map((item, idx) => (
            <li key={`${item.query}-${idx}`} className="trending-item">
              <span className="trending-query">{item.query}</span>
              <span className="trending-count">
                {formatCount(item.count)} {item.count === 1 ? 'search' : 'searches'}
              </span>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}

export default Trending;
