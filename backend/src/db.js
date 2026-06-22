/**
 * SQLite Database Module
 * 
 * Uses better-sqlite3 for synchronous, high-performance SQLite access.
 * All queries use prepared statements (no string interpolation).
 */

import Database from 'better-sqlite3';
import path from 'path';
import { fileURLToPath } from 'url';
import fs from 'fs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

let db = null;

// In-memory recent search counts for trending calculation
const recentTimestamps = new Map();  // Map<query, number[]>
// Counters for metrics
let totalReads = 0;
let totalWrites = 0;

/**
 * Initialize the database: create tables and indexes.
 * @returns {import('better-sqlite3').Database}
 */
export function initDB() {
  const dbPath = path.join(__dirname, '..', '..', 'data', 'typeahead.db');
  const dataDir = path.dirname(dbPath);
  if (!fs.existsSync(dataDir)) {
    fs.mkdirSync(dataDir, { recursive: true });
  }

  db = new Database(dbPath);
  db.pragma('journal_mode = WAL');
  db.pragma('synchronous = NORMAL');

  db.exec(`
    CREATE TABLE IF NOT EXISTS queries (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      query TEXT UNIQUE NOT NULL,
      count INTEGER DEFAULT 0,
      last_searched INTEGER DEFAULT 0
    );
    CREATE INDEX IF NOT EXISTS idx_query ON queries(query);
  `);

  console.log('[DB] Database initialized at', dbPath);
  return db;
}

/**
 * Get the singleton db instance.
 * @returns {import('better-sqlite3').Database}
 */
export function getDB() {
  if (!db) {
    throw new Error('Database not initialized. Call initDB() first.');
  }
  return db;
}

/**
 * Get total database reads.
 */
export function getTotalReads() {
  return totalReads;
}

/**
 * Get total database writes.
 */
export function getTotalWrites() {
  return totalWrites;
}

/**
 * Bulk-insert queries from a CSV file using a prepared statement in a transaction.
 * @param {string} filePath - Path to the CSV file
 * @returns {{ total: number, inserted: number, skipped: number }}
 */
export async function loadCSV(filePath) {
  const resolvedPath = path.resolve(filePath);
  console.log('[DB] Loading CSV from:', resolvedPath);

  if (!fs.existsSync(resolvedPath)) {
    console.warn('[DB] WARNING: CSV file not found at', resolvedPath);
    return { total: 0, inserted: 0, skipped: 0 };
  }

  const content = fs.readFileSync(resolvedPath, 'utf-8');
  const lines = content.split('\n');

  // Parse header
  const header = lines[0].trim().toLowerCase();
  if (!header.startsWith('query')) {
    console.warn('[DB] WARNING: CSV header does not contain "query" column:', header);
    return { total: 0, inserted: 0, skipped: 0 };
  }

  const insertStmt = db.prepare(
    'INSERT OR IGNORE INTO queries (query, count, last_searched) VALUES (?, ?, ?)'
  );

  let total = 0;
  let inserted = 0;
  let skipped = 0;
  const batchSize = 10000;

  const insertMany = db.transaction((rows) => {
    for (const [query, count] of rows) {
      const result = insertStmt.run(query, count, Date.now());
      if (result.changes > 0) {
        inserted++;
      } else {
        skipped++;
      }
    }
  });

  let batch = [];

  for (let i = 1; i < lines.length; i++) {
    const line = lines[i].trim();
    if (!line) continue;

    // Parse CSV: split on last comma for count
    const lastComma = line.lastIndexOf(',');
    if (lastComma === -1) {
      skipped++;
      continue;
    }

    let query = line.substring(0, lastComma).trim();
    const countStr = line.substring(lastComma + 1).trim();

    // Handle quoted queries
    if (query.startsWith('"') && query.endsWith('"')) {
      query = query.slice(1, -1).replace(/""/g, '"');
    }

    const count = parseInt(countStr, 10);
    if (!query || isNaN(count)) {
      skipped++;
      continue;
    }

    batch.push([query, count]);
    total++;

    if (batch.length >= batchSize) {
      insertMany(batch);
      batch = [];
      console.log(`[DB] Loaded ${total} rows...`);
    }
  }

  // Flush remaining
  if (batch.length > 0) {
    insertMany(batch);
  }

  console.log(`[DB] CSV load complete: ${total} total, ${inserted} inserted, ${skipped} skipped`);
  return { total, inserted, skipped };
}

/**
 * Get suggestions for a prefix, sorted by count DESC.
 * @param {string} prefix - The search prefix
 * @param {number} limit - Max results (default 10)
 * @returns {Array<{query: string, count: number}>}
 */
export function getSuggestions(prefix, limit = 10) {
  const stmt = db.prepare(
    'SELECT query, count FROM queries WHERE query LIKE ? ORDER BY count DESC LIMIT ?'
  );
  totalReads++;
  return stmt.all(`${prefix}%`, limit);
}

/**
 * Increment search count for a query (upsert).
 * @param {string} query - The search query
 * @param {number} inc - Amount to increment (default 1)
 */
export function incrementCount(query, inc = 1) {
  const stmt = db.prepare(`
    INSERT INTO queries (query, count, last_searched) VALUES (?, ?, ?)
    ON CONFLICT(query) DO UPDATE SET
      count = count + ?,
      last_searched = ?
  `);

  const now = Date.now();
  stmt.run(query, inc, now, inc, now);
  totalWrites++;
}

/**
 * Record a search timestamp for trending calculation.
 * @param {string} query 
 */
export function recordRecentSearch(query) {
  const now = Date.now();
  if (!recentTimestamps.has(query)) {
    recentTimestamps.set(query, []);
  }
  recentTimestamps.get(query).push(now);
}

/**
 * Prune search timestamps older than windowMs and return recent counts.
 * @param {number} windowMs - Time window in ms (default 1 hour)
 * @returns {Map<string, number>}
 */
export function getRecentCounts(windowMs = 3600000) {
  const cutoff = Date.now() - windowMs;
  const result = new Map();

  for (const [query, timestamps] of recentTimestamps.entries()) {
    const valid = timestamps.filter(t => t > cutoff);
    if (valid.length === 0) {
      recentTimestamps.delete(query);
      continue;
    }
    recentTimestamps.set(query, valid);
    result.set(query, valid.length);
  }

  return result;
}

/**
 * Get trending queries using recency-weighted scoring.
 * score = 0.7 * totalCount + 0.3 * recentCount
 * @param {number} limit - Max results (default 10)
 * @returns {Array<{query: string, count: number, score: number}>}
 */
export function getTrending(limit = 10) {
  const stmt = db.prepare(
    'SELECT query, count FROM queries ORDER BY count DESC LIMIT ?'
  );
  totalReads++;
  const dbResults = stmt.all(limit * 3); // Get extra for re-ranking

  const recent = getRecentCounts();

  const scored = dbResults.map(row => {
    const recentCount = recent.get(row.query) || 0;
    const score = 0.7 * row.count + 0.3 * recentCount;
    return { query: row.query, count: row.count, score: Math.round(score) };
  });

  // Sort by score DESC, take top N
  scored.sort((a, b) => b.score - a.score);
  return scored.slice(0, limit);
}

/**
 * Get total count of queries in the database.
 */
export function getQueryCount() {
  const stmt = db.prepare('SELECT COUNT(*) as count FROM queries');
  totalReads++;
  return stmt.get().count;
}