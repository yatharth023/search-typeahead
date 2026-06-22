/**
 * Consistent Hashing Cache
 * 
 * Implements a distributed cache using consistent hashing with virtual nodes.
 * Three CacheNode instances are managed by a ConsistenHashRing.
 * Uses crypto module for MD5 hashing (no extra dependencies).
 */

import crypto from 'crypto';

/**
 * CacheNode — individual cache node with LRU eviction and TTL expiry.
 */
class CacheNode {
  constructor(nodeId, maxSize = 1000) {
    this.nodeId = nodeId;
    this.maxSize = maxSize;
    this.store = new Map();           // key → { value, expiresAt }
    this.accessOrder = new Map();     // key → timestamp (for LRU)
    this.hits = 0;
    this.misses = 0;
  }

  /**
   * Get a value from cache. Returns undefined if not found or expired.
   * @param {string} key
   * @returns {*}
   */
  get(key) {
    const entry = this.store.get(key);
    if (!entry) {
      this.misses++;
      return undefined;
    }

    // Check TTL expiry
    if (Date.now() > entry.expiresAt) {
      this.store.delete(key);
      this.accessOrder.delete(key);
      this.misses++;
      return undefined;
    }

    // Update LRU access time
    this.accessOrder.set(key, Date.now());
    this.hits++;
    return entry.value;
  }

  /**
   * Set a value in cache with TTL.
   * @param {string} key
   * @param {*} value
   * @param {number} ttlMs - Time to live in milliseconds
   */
  set(key, value, ttlMs = 30000) {
    // Evict if at capacity and key doesn't exist
    if (!this.store.has(key) && this.store.size >= this.maxSize) {
      this._evictLRU();
    }

    this.store.set(key, {
      value,
      expiresAt: Date.now() + ttlMs
    });
    this.accessOrder.set(key, Date.now());
  }

  /**
   * Delete a key from cache.
   * @param {string} key
   * @returns {boolean}
   */
  delete(key) {
    const existed = this.store.has(key);
    this.store.delete(key);
    this.accessOrder.delete(key);
    return existed;
  }

  /**
   * Check if key exists and is not expired.
   * @param {string} key
   * @returns {boolean}
   */
  has(key) {
    const entry = this.store.get(key);
    if (!entry) return false;
    if (Date.now() > entry.expiresAt) {
      this.store.delete(key);
      this.accessOrder.delete(key);
      return false;
    }
    return true;
  }

  /**
   * Evict the least recently used entry.
   */
  _evictLRU() {
    let oldestKey = null;
    let oldestTime = Infinity;

    for (const [key, time] of this.accessOrder.entries()) {
      if (time < oldestTime) {
        oldestTime = time;
        oldestKey = key;
      }
    }

    if (oldestKey) {
      this.store.delete(oldestKey);
      this.accessOrder.delete(oldestKey);
    }
  }

  /**
   * Get cache metrics for this node.
   */
  getStats() {
    return {
      nodeId: this.nodeId,
      size: this.store.size,
      maxSize: this.maxSize,
      hits: this.hits,
      misses: this.misses,
      hitRate: this.hits + this.misses > 0
        ? ((this.hits / (this.hits + this.misses)) * 100).toFixed(1) + '%'
        : '0%'
    };
  }

  /**
   * Get the current number of entries.
   */
  get size() {
    return this.store.size;
  }
}

/**
 * ConsistentHashRing — maps keys to nodes using consistent hashing.
 * Uses MD5 hash of `${nodeId}-vnode-${i}` to place virtual nodes.
 */
class ConsistentHashRing {
  constructor(nodes = [], virtualNodes = 150) {
    this.virtualNodes = virtualNodes;
    this.ring = new Map();   // hash → nodeId (sorted by hash)
    this.nodes = new Map();  // nodeId → CacheNode
    this.sortedHashes = [];  // sorted array of hash values for binary search

    for (const node of nodes) {
      this.addNode(node);
    }
  }

  /**
   * Compute MD5 hash of a string, return as BigInt.
   * @param {string} str
   * @returns {bigint}
   */
  _hash(str) {
    const hash = crypto.createHash('md5').update(str).digest('hex');
    return BigInt('0x' + hash);
  }

  /**
   * Add a node to the ring.
   * @param {CacheNode} node
   */
  addNode(node) {
    this.nodes.set(node.nodeId, node);

    for (let i = 0; i < this.virtualNodes; i++) {
      const vnodeKey = `${node.nodeId}-vnode-${i}`;
      const hash = this._hash(vnodeKey);
      this.ring.set(hash.toString(), node.nodeId);
    }

    this._rebuildSortedHashes();
  }

  /**
   * Remove a node from the ring.
   * @param {string} nodeId
   */
  removeNode(nodeId) {
    this.nodes.delete(nodeId);

    for (let i = 0; i < this.virtualNodes; i++) {
      const vnodeKey = `${nodeId}-vnode-${i}`;
      const hash = this._hash(vnodeKey);
      this.ring.delete(hash.toString());
    }

    this._rebuildSortedHashes();
  }

  /**
   * Rebuild the sorted hash array for binary search.
   */
  _rebuildSortedHashes() {
    this.sortedHashes = Array.from(this.ring.keys())
      .map(h => BigInt(h))
      .sort((a, b) => {
        if (a < b) return -1;
        if (a > b) return 1;
        return 0;
      });
  }

  /**
   * Get the CacheNode responsible for a given key.
   * @param {string} key
   * @returns {CacheNode}
   */
  getNode(key) {
    const keyHash = this._hash(key);

    // Binary search: find first hash >= keyHash
    let low = 0;
    let high = this.sortedHashes.length - 1;

    while (low < high) {
      const mid = Math.floor((low + high) / 2);
      if (this.sortedHashes[mid] < keyHash) {
        low = mid + 1;
      } else {
        high = mid;
      }
    }

    // If no hash >= keyHash, wrap around to first node
    const idx = (this.sortedHashes.length > 0 && this.sortedHashes[low] >= keyHash)
      ? low
      : 0;

    const nodeId = this.ring.get(this.sortedHashes[idx].toString());
    return this.nodes.get(nodeId);
  }

  /**
   * Get ring statistics.
   * @returns {{ nodeCount: number, virtualNodeCount: number, distribution: Object }}
   */
  getRingStats() {
    // Count how many virtual nodes map to each physical node
    const distribution = {};
    for (const nodeId of this.nodes.keys()) {
      distribution[nodeId] = 0;
    }
    for (const nodeId of this.ring.values()) {
      distribution[nodeId] = (distribution[nodeId] || 0) + 1;
    }

    return {
      nodeCount: this.nodes.size,
      virtualNodeCount: this.ring.size,
      distribution
    };
  }
}

/**
 * CacheManager — default export.
 * Creates 3 CacheNodes and a ConsistentHashRing.
 * Provides high-level get/set/invalidate/debug/metrics API.
 */
class CacheManager {
  constructor() {
    this.node1 = new CacheNode('cache-node-1', 1000);
    this.node2 = new CacheNode('cache-node-2', 1000);
    this.node3 = new CacheNode('cache-node-3', 1000);

    this.ring = new ConsistentHashRing([this.node1, this.node2, this.node3], 150);
  }

  /**
   * Look up a prefix in the cache.
   * @param {string} prefix
   * @returns {{ value: Array|null, node: string, hit: boolean }|null}
   */
  get(prefix) {
    const node = this.ring.getNode(prefix);
    const value = node.get(prefix);
    return {
      value: value || null,
      node: node.nodeId,
      hit: value !== undefined
    };
  }

  /**
   * Store suggestions in cache.
   * @param {string} prefix
   * @param {Array} suggestions
   */
  set(prefix, suggestions) {
    const node = this.ring.getNode(prefix);
    node.set(prefix, suggestions, 30000); // 30 second TTL
  }

  /**
   * Invalidate a cached prefix.
   * @param {string} prefix
   */
  invalidate(prefix) {
    const node = this.ring.getNode(prefix);
    node.delete(prefix);
  }

  /**
   * Get debug info for a prefix.
   * @param {string} prefix
   * @returns {{ node: string, status: string }}
   */
  getDebugInfo(prefix) {
    const node = this.ring.getNode(prefix);
    const hit = node.has(prefix);
    return {
      node: node.nodeId,
      status: hit ? 'HIT' : 'MISS'
    };
  }

  /**
   * Get aggregate cache metrics.
   * @returns {{ hitRate: string, totalHits: number, totalMisses: number, nodeStats: Array }}
   */
  getMetrics() {
    const nodes = [this.node1, this.node2, this.node3];
    let totalHits = 0;
    let totalMisses = 0;
    const nodeStats = [];

    for (const node of nodes) {
      totalHits += node.hits;
      totalMisses += node.misses;
      nodeStats.push(node.getStats());
    }

    const totalRequests = totalHits + totalMisses;
    const hitRate = totalRequests > 0
      ? ((totalHits / totalRequests) * 100).toFixed(1) + '%'
      : '0%';

    return {
      hitRate,
      totalHits,
      totalMisses,
      nodeStats
    };
  }
}

export default CacheManager;
