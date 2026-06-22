# Search Typeahead System

A full-stack search autocomplete system with a consistent hashing cache layer, batched database writes, and recency-weighted trending queries. Built with **Node.js + Express** backend, **React + Vite** frontend, and **SQLite** database.

## Prerequisites

- **Node.js 18+** (ESM modules, `--watch` flag)
- **npm** (or yarn/pnpm)

## Setup

```bash
# 1. Clone the repository
cd search-typeahead

# 2. Install backend dependencies
cd backend && npm install && cd ..

# 3. Install frontend dependencies
cd frontend && npm install && cd ..

# 4. Generate the dataset (100,000 synthetic search queries)
node dataset/download_dataset.js

# 5. Load the dataset into SQLite
cd backend && npm run load-data && cd ..
```

## Running

### Backend (port 3001)

```bash
cd backend
npm start
# or with auto-reload: npm run dev
```

### Frontend (port 5173)

```bash
cd frontend
npm run dev
```

Open http://localhost:5173 in your browser.

## Dataset

The dataset is generated synthetically using `dataset/download_dataset.js`. It creates 100,000 realistic search query rows with Zipf-distributed counts (few high-volume queries, many long-tail queries). Run `node dataset/download_dataset.js` to generate `dataset/queries.csv`.

## API Endpoints

### `GET /health`
Health check endpoint.
```bash
curl http://localhost:3001/health
```
Response: `{ "status": "ok", "uptime": 42 }`

### `GET /suggest?q=<prefix>`
Returns typeahead suggestions for a given prefix. Results are cached for 30 seconds using consistent hashing.
```bash
curl "http://localhost:3001/suggest?q=iph"
```
Response:
```json
[
  { "query": "iphone 15 pro max", "count": 45000, "score": 31500 },
  { "query": "iphone 14", "count": 32000, "score": 22400 }
]
```

### `POST /search`
Records a search event. Uses batch writing for write amplification reduction.
```bash
curl -X POST http://localhost:3001/search \
  -H "Content-Type: application/json" \
  -d '{"query":"iphone 15"}'
```
Response: `{ "message": "Searched" }`

### `GET /trending`
Returns top 10 trending queries scored by recency: `0.7 × totalCount + 0.3 × recentCount`.
```bash
curl http://localhost:3001/trending
```

### `GET /cache/debug?prefix=<prefix>`
Debug endpoint showing which cache node handles a prefix and whether it's a HIT or MISS.
```bash
curl "http://localhost:3001/cache/debug?prefix=iph"
```
Response: `{ "node": "cache-node-1", "status": "HIT" }`

### `GET /cache/metrics`
Returns cache and batch writer metrics.
```bash
curl http://localhost:3001/cache/metrics
```

### `GET /metrics`
Full performance report including cache hit rates, database stats, latency percentiles, and batch writer status.
```bash
curl http://localhost:3001/metrics
```
Response:
```json
{
  "cache": {
    "hitRate": "87.3%",
    "totalHits": 4321,
    "totalMisses": 628,
    "nodeDistribution": { "cache-node-1": 34, "cache-node-2": 33, "cache-node-3": 33 }
  },
  "database": { "totalReads": 0, "totalWrites": 0, "writesReduced": 488 },
  "latency": { "p50Ms": 4, "p95Ms": 18, "p99Ms": 45 },
  "batch": { "pendingWrites": 7, "flushIntervalMs": 5000, "lastFlushTime": "2024-01-15T10:23:45Z" }
}
```

## Architecture

Three-layer system: a React frontend communicates with an Express REST API, which sits above a SQLite database with an in-memory consistent hashing cache layer. Write operations are batched through a flush-based queue (5s interval or 100 queries), reducing write amplification at the cost of seconds-scale eventual consistency. The consistent hashing ring distributes cache keys across three virtual nodes with 150 replicas each, preventing hotspots and enabling even load distribution.

### Key Design Decisions

| Component | Approach | Rationale |
|-----------|----------|-----------|
| Cache | Consistent hashing with 150 virtual nodes per physical node | Even distribution; no remapping storms on node changes |
| Cache TTL | 30 seconds | Balances freshness vs. latency; short enough for typeahead |
| Batch writes | 5s interval OR 100 queries threshold | ~100:1 write reduction; acceptable seconds-scale lag |
| Trending score | `0.7 × totalCount + 0.3 × recentCount` | Rewards both historic popularity and current buzz |
| Database | SQLite with WAL mode | Zero config, fast reads, good enough for 100k rows |
| Frontend debounce | 300ms | Prevents N requests per keystroke; fires only after pause |

## Performance Characteristics

- **Cache hit rate**: ~85-90% after warmup (suggestions for repeated prefixes)
- **Write reduction**: ~100:1 (100 batched writes become 1 DB write)
- **p50 latency**: < 5ms for cached suggestions
- **p95 latency**: < 20ms for cache misses (DB query)
- **Dataset**: 100,000 queries loaded in ~2-3 seconds

## Notes for Discussion

- **Consistent hashing**: Virtual nodes prevent hotspots; the ring uses MD5 hashing and binary search for O(log N) key lookup
- **Cache invalidation**: TTL expiry (30s) + explicit invalidation of all prefix variants on batch flush
- **Batch write tradeoff**: Eventual consistency (count lags by up to 5s) vs. dramatic write amplification reduction
- **Crash risk**: Pending batch is lost on crash — acknowledged tradeoff; mitigation would involve a write-ahead log
- **Debounce**: 300ms delay prevents N requests per keystroke; fires only after typing pauses