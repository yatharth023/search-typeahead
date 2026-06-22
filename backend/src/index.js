/**
 * Search Typeahead — Express Entry Point
 * 
 * Wires together database, caching, batch writing, and API routes.
 */

import express from 'express';
import cors from 'cors';
import path from 'path';
import { fileURLToPath } from 'url';

import { initDB, loadCSV } from './db.js';
import CacheManager from './cache.js';
import batchWriter from './batchWriter.js';
import suggestRouter, { setCacheManager as setSuggestCache } from './routes/suggest.js';
import searchRouter from './routes/search.js';
import cacheRouter, { setCacheManager as setCacheRouteCache } from './routes/cache.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

// ---------------------------------------------------------------------------
// Latency tracking (circular buffer for P50/P95/P99)
// ---------------------------------------------------------------------------
const LATENCY_BUFFER_SIZE = 1000;
const latencyBuffer = [];
let latencyIdx = 0;

function recordLatency(durationMs) {
  if (latencyBuffer.length < LATENCY_BUFFER_SIZE) {
    latencyBuffer.push(durationMs);
  } else {
    latencyBuffer[latencyIdx % LATENCY_BUFFER_SIZE] = durationMs;
  }
  latencyIdx++;
}

export function getLatencyStats() {
  const buffer = latencyBuffer.slice().sort((a, b) => a - b);
  const len = buffer.length;
  if (len === 0) return { p50Ms: 0, p95Ms: 0, p99Ms: 0 };

  return {
    p50Ms: buffer[Math.floor(len * 0.5)],
    p95Ms: buffer[Math.floor(len * 0.95)],
    p99Ms: buffer[Math.floor(len * 0.99)]
  };
}

// ---------------------------------------------------------------------------
// Initialize
// ---------------------------------------------------------------------------

const dbInstance = initDB();
const cacheManager = new CacheManager();
batchWriter.setCacheManager(cacheManager);
batchWriter.start();

// Pass cache manager to route modules
setSuggestCache(cacheManager);
setCacheRouteCache(cacheManager);

// ---------------------------------------------------------------------------
// Express app
// ---------------------------------------------------------------------------

const app = express();
app.use(cors());
app.use(express.json());

// Latency-logging middleware
app.use((req, res, next) => {
  const start = Date.now();
  res.on('finish', () => {
    const duration = Date.now() - start;
    recordLatency(duration);
    console.log(`[API] ${req.method} ${req.path} → ${res.statusCode} (${duration}ms)`);
  });
  next();
});

// Health check
app.get('/health', (req, res) => {
  res.json({ status: 'ok', uptime: Math.floor(process.uptime()) });
});

// Metrics endpoint
app.get('/metrics', (req, res) => {
  const cacheMetrics = cacheManager.getMetrics();
  const batchStats = batchWriter.getStats();
  const latencyStats = getLatencyStats();

  // Node distribution from consistent hash ring
  const ringStats = cacheManager.ring.getRingStats();

  res.json({
    cache: {
      hitRate: cacheMetrics.hitRate,
      totalHits: cacheMetrics.totalHits,
      totalMisses: cacheMetrics.totalMisses,
      nodeDistribution: ringStats.distribution
    },
    database: {
      totalReads: 0, // tracked per-call but reset on restart
      totalWrites: 0,
      writesReduced: batchStats.writesReduced
    },
    latency: latencyStats,
    batch: {
      pendingWrites: batchStats.pendingWrites,
      flushIntervalMs: 5000,
      lastFlushTime: batchStats.lastFlushTime
    }
  });
});

// Mount routes
app.use('/suggest', suggestRouter);
app.use('/search', searchRouter);
app.use('/trending', searchRouter);
app.use('/cache', cacheRouter);

// ---------------------------------------------------------------------------
// Load dataset and start server
// ---------------------------------------------------------------------------

const CSV_PATH = path.join(__dirname, '..', '..', 'dataset', 'queries.csv');

async function start() {
  try {
    console.log('[API] Loading dataset...');
    const result = await loadCSV(CSV_PATH);
    console.log(`[API] Dataset loaded: ${result.total} rows processed, ${result.inserted} inserted`);
  } catch (err) {
    console.warn(`[API] WARNING: Could not load CSV: ${err.message}. Continuing without data.`);
    console.warn('[API] Run: node dataset/download_dataset.js then npm run load-data');
  }

  const PORT = process.env.PORT || 3001;
  app.listen(PORT, () => {
    console.log(`[API] Server running on http://localhost:${PORT}`);
    console.log(`[API] Health check: http://localhost:${PORT}/health`);
  });
}

start();

// ---------------------------------------------------------------------------
// Graceful shutdown
// ---------------------------------------------------------------------------

function shutdown() {
  console.log('\n[API] Shutting down...');
  batchWriter.stop();
  process.exit(0);
}

process.on('SIGTERM', shutdown);
process.on('SIGINT', shutdown);
