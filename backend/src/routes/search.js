/**
 * Search Route
 * POST /search — record a search event
 * GET /trending — get trending queries
 */

import { Router } from 'express';
import * as db from '../db.js';
import batchWriter from '../batchWriter.js';

const router = Router();

/**
 * POST /search
 * Body: { query: string }
 */
router.post('/', (req, res) => {
  let { query } = req.body;

  // Validate
  if (!query || typeof query !== 'string') {
    return res.status(400).json({ error: 'query must be a non-empty string' });
  }

  query = query.trim().toLowerCase();

  if (query.length === 0) {
    return res.status(400).json({ error: 'query must be a non-empty string' });
  }

  if (query.length > 200) {
    return res.status(400).json({ error: 'query must be at most 200 characters' });
  }

  // Record search via batch writer
  batchWriter.addSearch(query);

  res.json({ message: 'Searched' });
});

/**
 * GET /trending
 */
router.get('/', (req, res) => {
  try {
    const trending = db.getTrending(10);
    res.json(trending);
  } catch (err) {
    console.error('[API] Error fetching trending:', err.message);
    res.status(500).json({ error: 'Failed to fetch trending' });
  }
});

export default router;
