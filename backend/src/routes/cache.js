/**
 * Cache Debug Routes
 * GET /cache/debug?prefix=<prefix> — show cache node and status
 * GET /cache/metrics — show cache metrics + batch writer stats
 */

import { Router } from 'express';
import batchWriter from '../batchWriter.js';
import CacheManager from '../cache.js';

const router = Router();

let cacheManager;
export function setCacheManager(cm) {
  cacheManager = cm;
}

/**
 * GET /cache/debug?prefix=<prefix>
 */
router.get('/debug', (req, res) => {
  const prefix = req.query.prefix || '';
  if (!prefix) {
    return res.status(400).json({ error: 'prefix query parameter required' });
  }

  const info = cacheManager.getDebugInfo(prefix);
  res.json(info);
});

/**
 * GET /cache/metrics
 */
router.get('/metrics', (req, res) => {
  const cacheMetrics = cacheManager.getMetrics();
  const batchStats = batchWriter.getStats();

  res.json({
    cache: cacheMetrics,
    batch: batchStats
  });
});

export default router;
