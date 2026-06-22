/**
 * Suggest Route
 * GET /suggest?q=<prefix>
 * Returns typeahead suggestions for a given prefix.
 */

import { Router } from 'express';
import * as db from '../db.js';
import batchWriter from '../batchWriter.js';
import CacheManager from '../cache.js';

const router = Router();

// Cache manager reference — set externally from index.js
let cacheManager;
export function setCacheManager(cm) {
  cacheManager = cm;
}

router.get('/', (req, res) => {
  const prefix = (req.query.q || '').toLowerCase().trim();

  if (!prefix) {
    return res.json([]);
  }

  // Check cache
  const cached = cacheManager.get(prefix);
  if (cached.hit) {
    return res.json(cached.value);
  }

  // MISS: query database
  const dbResults = db.getSuggestions(prefix, 10);

  // Merge with recent batch counts for recency boost
  const recentCounts = batchWriter.getRecentCounts();

  const merged = dbResults.map(row => {
    const recentCount = recentCounts.get(row.query) || 0;
    const score = 0.7 * row.count + 0.3 * recentCount;
    return {
      query: row.query,
      count: row.count,
      score: Math.round(score)
    };
  });

  // Sort by score DESC, take top 10
  merged.sort((a, b) => b.score - a.score);
  const top10 = merged.slice(0, 10);

  // Store in cache
  cacheManager.set(prefix, top10);

  res.json(top10);
});

export default router;
