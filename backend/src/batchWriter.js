/**
 * Batch Writer
 * 
 * Batches multiple search events into a single DB write.
 * Flushes either on interval or when batch reaches maxBatchSize.
 * Provides recent search tracking for trending calculation.
 * 
 * CRASH RISK: pending batch is lost if process dies before flush.
 * Mitigation: write-ahead log to a temp file, replay on startup.
 * Current implementation accepts this tradeoff for simplicity.
 */

import * as db from './db.js';

class BatchWriter {
  constructor({ flushIntervalMs = 5000, maxBatchSize = 100 } = {}) {
    this.flushIntervalMs = flushIntervalMs;
    this.maxBatchSize = maxBatchSize;
    this.batch = new Map();          // query → count
    this.recentSearches = new Map(); // query → [timestamps]
    this.totalFlushed = 0;
    this.totalSearches = 0;
    this.lastFlushTime = null;
    this.timer = null;
    this.cacheManager = null;        // set externally
  }

  /**
   * Register a cache manager for cache invalidation on flush.
   * @param {import('./cache.js').default} cm
   */
  setCacheManager(cm) {
    this.cacheManager = cm;
  }

  /**
   * Record a search event.
   * @param {string} query
   */
  addSearch(query) {
    // Increment batch map
    this.batch.set(query, (this.batch.get(query) || 0) + 1);
    this.totalSearches++;

    // Append timestamp for trending
    if (!this.recentSearches.has(query)) {
      this.recentSearches.set(query, []);
    }
    this.recentSearches.get(query).push(Date.now());

    // Also register in db module's recent searches
    db.recordRecentSearch(query);

    // Flush immediately if batch is full
    if (this.batch.size >= this.maxBatchSize) {
      this.flush();
    }
  }

  /**
   * Flush the batch to database.
   */
  flush() {
    if (this.batch.size === 0) return;

    const batchSize = this.batch.size;
    console.log(`[BATCH] Flushing ${batchSize} queries to DB at ${new Date().toISOString()}`);

    for (const [query, count] of this.batch.entries()) {
      db.incrementCount(query, count);
    }

    this.totalFlushed += batchSize;
    this.lastFlushTime = new Date().toISOString();

    // Invalidate cache for all flushed queries (prefix-level invalidation)
    if (this.cacheManager) {
      for (const query of this.batch.keys()) {
        // Invalidate the full query and all prefix-length variants
        for (let i = 1; i <= query.length; i++) {
          this.cacheManager.invalidate(query.substring(0, i));
        }
      }
    }

    this.batch.clear();
  }

  /**
   * Get recent search counts within a time window.
   * @param {number} windowMs - Time window in milliseconds (default 1 hour)
   * @returns {Map<string, number>}
   */
  getRecentCounts(windowMs = 3600000) {
    const cutoff = Date.now() - windowMs;
    const result = new Map();

    for (const [query, timestamps] of this.recentSearches.entries()) {
      const valid = timestamps.filter(t => t > cutoff);
      if (valid.length === 0) {
        this.recentSearches.delete(query);
        continue;
      }
      this.recentSearches.set(query, valid);
      result.set(query, valid.length);
    }

    return result;
  }

  /**
   * Get batch writer statistics.
   * @returns {{ pendingWrites: number, totalFlushed: number, lastFlushTime: string|null, writesReduced: number }}
   */
  getStats() {
    const pendingWrites = this.batch.size;
    const writesReduced = this.totalSearches - this.totalFlushed;

    return {
      pendingWrites,
      totalFlushed: this.totalFlushed,
      lastFlushTime: this.lastFlushTime,
      writesReduced: Math.max(0, writesReduced)
    };
  }

  /**
   * Start the periodic flush timer.
   */
  start() {
    if (this.timer) return;
    this.timer = setInterval(() => this.flush(), this.flushIntervalMs);
    // Allow process to exit even if timer is active
    this.timer.unref();
    console.log(`[BATCH] Started with interval ${this.flushIntervalMs}ms, max batch size ${this.maxBatchSize}`);
  }

  /**
   * Stop the timer and do a final flush.
   */
  stop() {
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
    this.flush();
    console.log('[BATCH] Stopped');
  }
}

// Singleton instance
const batchWriter = new BatchWriter({ flushIntervalMs: 5000, maxBatchSize: 100 });

export default batchWriter;
export { BatchWriter };
