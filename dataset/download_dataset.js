/**
 * Synthetic Search Query Dataset Generator
 * 
 * Generates 100,000 rows of realistic search queries with Zipf-distributed counts.
 * Fallback used since the Anthropic search-queries dataset may not be publicly accessible.
 */

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

// 500 realistic search query templates
const TEMPLATES = [
  // Tech products
  ...expandBrandProducts(['iphone', 'samsung galaxy', 'google pixel', 'oneplus', 'xiaomi'], 
    ['', 'pro', 'ultra', 'lite', 'plus', 'max', 'mini', 'se'], 3),
  ...expandBrandProducts(['macbook air', 'macbook pro', 'dell xps', 'thinkpad', 'hp spectre'],
    ['m1', 'm2', 'm3', '13', '14', '15', '16'], 3),
  // How-to questions
  ...expandVerbs(['install', 'setup', 'configure', 'fix', 'update', 'remove', 'backup', 'restore',
    'connect', 'sync', 'download', 'upload', 'create', 'delete', 'reset', 'recover',
    'upgrade', 'migrate', 'optimize', 'troubleshoot', 'uninstall', 'enable', 'disable',
    'change', 'find'], 20),
  // Product reviews
  ...expandReviews(['laptop', 'smartphone', 'tablet', 'smartwatch', 'headphones',
    'bluetooth speaker', 'monitor', 'keyboard', 'mouse', 'webcam',
    'printer', 'router', 'external hard drive', 'ssd', 'graphics card',
    'cpu', 'motherboard', 'power bank', 'charger', 'cable',
    'tv', 'soundbar', 'projector', 'camera', 'drone'], 3),
  // Best category queries
  ...expandBest(['laptops', 'smartphones', 'tablets', 'smartwatches', 'headphones',
    'gaming chairs', 'mechanical keyboards', 'wireless mice', 'monitors', 'webcams',
    'bluetooth speakers', 'power banks', 'ssd drives', 'graphics cards', 'cpus',
    'laptops for programming', 'laptops for gaming', 'phones with good camera',
    'budget smartphones', 'premium laptops'], 3),
  // Brand-specific
  ...expandBrandProducts(['apple', 'samsung', 'sony', 'lg', 'bose', 'dyson',
    'nvidia', 'amd', 'intel', 'razer', 'logitech', 'corsair'],
    ['warranty', 'customer service', 'return policy', 'repair', 'support', 'reviews'], 2),
  // Comparison
  ...expandComparisons(['iphone', 'samsung galaxy', 'google pixel', 'oneplus'],
    ['iphone', 'samsung galaxy', 'google pixel', 'oneplus', 'pixel', 'galaxy'], 4),
  // Problem queries
  ...expandProblems(['iphone', 'samsung', 'windows', 'macbook', 'airpods', 'ps5',
    'xbox', 'switch', 'chrome', 'firefox', 'zoom', 'slack', 'vscode',
    'github', 'docker', 'kubernetes', 'nginx', 'react', 'node'], 5),
  // Price queries
  ...expandPrices(['iphone 15', 'samsung s24', 'macbook pro', 'airpods pro',
    'ps5', 'xbox series x', 'nintendo switch', 'ipad pro', 'apple watch',
    'dell xps', 'sony wh-1000xm5', 'bose qc45'], 2),
  // Tutorials
  ...expandTutorials(['react', 'node.js', 'python', 'javascript', 'typescript',
    'docker', 'kubernetes', 'aws', 'azure', 'gcp',
    'mongodb', 'postgresql', 'redis', 'graphql', 'rest api'], 4),
  // Specific products
  ...expandSpecific(['iphone 15 pro max', 'samsung galaxy s24 ultra', 'macbook pro m3 max',
    'airpods pro 2', 'ipad pro m4', 'apple watch ultra 2',
    'sony wh-1000xm5', 'bose quietcomfort ultra', 'samsung galaxy tab s9',
    'google pixel 8 pro', 'oneplus 12', 'dell xps 16'], 3),
  // Accessories
  ...expandAccessories(['iphone 15', 'samsung s24', 'macbook pro', 'airpods',
    'ipad', 'apple watch', 'galaxy watch', 'pixel 8'], 4),
];

function expandBrandProducts(brands, suffixes, perBrand) {
  const results = [];
  for (const brand of brands) {
    for (let i = 0; i < perBrand; i++) {
      const suffix = suffixes[Math.floor(Math.random() * suffixes.length)];
      results.push(`${brand} ${suffix}`);
      results.push(`buy ${brand} ${suffix}`);
      results.push(`${brand} ${suffix} price`);
      results.push(`${brand} ${suffix} specs`);
    }
  }
  return results;
}

function expandVerbs(verbs, perVerb) {
  const nouns = ['account', 'app', 'device', 'software', 'driver', 'network',
    'printer', 'wifi', 'bluetooth', 'password', 'email', 'vpn',
    'firewall', 'antivirus', 'browser', 'plugin', 'extension', 'theme',
    'font', 'backup', 'partition', 'virtual machine', 'container', 'certificate',
    'ssh key', 'api key', 'database', 'server', 'cloud storage', 'smart home'];
  const results = [];
  for (const verb of verbs) {
    for (let i = 0; i < perVerb; i++) {
      const noun = nouns[Math.floor(Math.random() * nouns.length)];
      results.push(`how to ${verb} ${noun}`);
      results.push(`how do i ${verb} ${noun}`);
      results.push(`${verb} ${noun} tutorial`);
      results.push(`${verb} ${noun} guide`);
    }
  }
  return results;
}

function expandReviews(items, perItem) {
  const adjectives = ['best', 'top', 'cheap', 'expensive', 'wireless', 'portable',
    'gaming', 'professional', 'budget', 'premium', 'lightweight', 'durable'];
  const results = [];
  for (const item of items) {
    for (let i = 0; i < perItem; i++) {
      const adj = adjectives[Math.floor(Math.random() * adjectives.length)];
      results.push(`${item} review`);
      results.push(`best ${item} 2024`);
      results.push(`top rated ${item}`);
      results.push(`is ${item} worth it`);
      results.push(`${adj} ${item} review`);
    }
  }
  return results;
}

function expandBest(categories, perCategory) {
  const results = [];
  for (const cat of categories) {
    for (let i = 0; i < perCategory; i++) {
      results.push(`best ${cat} 2024`);
      results.push(`top 10 ${cat}`);
      results.push(`best budget ${cat}`);
      results.push(`best ${cat} under $${[500, 1000, 2000, 5000][Math.floor(Math.random() * 4)]}`);
    }
  }
  return results;
}

function expandComparisons(itemsA, itemsB, perPair) {
  const results = [];
  for (const a of itemsA) {
    for (const b of itemsB) {
      if (a !== b) {
        results.push(`${a} vs ${b}`);
        results.push(`${a} or ${b} which is better`);
      }
    }
  }
  return results;
}

function expandProblems(items, perItem) {
  const problems = ['not working', 'won\'t turn on', 'battery drain', 'overheating',
    'cracked screen', 'won\'t charge', 'no sound', 'wifi not connecting',
    'bluetooth not working', 'keeps crashing', 'frozen', 'slow performance',
    'update failed', 'error code', 'black screen', 'stuck on logo',
    'water damage', 'button not working', 'camera not focusing', 'touch screen not responsive'];
  const results = [];
  for (const item of items) {
    for (let i = 0; i < perItem; i++) {
      const problem = problems[Math.floor(Math.random() * problems.length)];
      results.push(`${item} ${problem}`);
      results.push(`how to fix ${item} ${problem}`);
      results.push(`${item} ${problem} solution`);
    }
  }
  return results;
}

function expandPrices(items, perItem) {
  const results = [];
  for (const item of items) {
    for (let i = 0; i < perItem; i++) {
      results.push(`${item} price`);
      results.push(`${item} price in ${['us', 'india', 'uk', 'canada', 'australia'][Math.floor(Math.random() * 5)]}`);
      results.push(`best deal ${item}`);
      results.push(`${item} discount`);
    }
  }
  return results;
}

function expandTutorials(techs, perTech) {
  const topics = ['for beginners', 'advanced', 'tutorial', 'crash course',
    'cheat sheet', 'best practices', 'tips and tricks', 'step by step',
    'from scratch', 'for professionals', 'interview questions', 'projects',
    'fundamentals', 'essentials', 'complete guide'];
  const results = [];
  for (const tech of techs) {
    for (let i = 0; i < perTech; i++) {
      const topic = topics[Math.floor(Math.random() * topics.length)];
      results.push(`${tech} ${topic}`);
      results.push(`learn ${tech}`);
      results.push(`${tech} ${topic} 2024`);
      results.push(`${tech} for ${['web development', 'data science', 'machine learning', 'backend', 'frontend', 'devops'][Math.floor(Math.random() * 6)]}`);
    }
  }
  return results;
}

function expandSpecific(products, perProduct) {
  const extras = ['specs', 'review', 'price', 'release date', 'colors',
    'cases', 'screen protector', 'battery life', 'camera test',
    'benchmark', 'vs', 'unboxing', 'setup', 'user manual',
    'features', 'problems', 'accessories', 'trade in value', 'contract', 'deal'];
  const results = [];
  for (const product of products) {
    for (let i = 0; i < perProduct; i++) {
      const extra = extras[Math.floor(Math.random() * extras.length)];
      results.push(`${product} ${extra}`);
    }
  }
  return results;
}

function expandAccessories(devices, perDevice) {
  const accessories = ['case', 'screen protector', 'charger', 'cable',
    'stand', 'mount', 'adapter', 'dock', 'hub', 'sleeve',
    'bag', 'strap', 'cover', 'skin', 'tempered glass',
    'wireless charger', 'power bank', 'earphones', 'headphones', 'holder'];
  const results = [];
  for (const device of devices) {
    for (let i = 0; i < perDevice; i++) {
      const acc = accessories[Math.floor(Math.random() * accessories.length)];
      results.push(`best ${acc} for ${device}`);
      results.push(`${device} ${acc}`);
      results.push(`buy ${acc} for ${device}`);
    }
  }
  return results;
}

/**
 * Generate a Zipf-distributed count.
 * Few high values, many low values — mimics real search volume distribution.
 */
function zipfCount(rank, total, min = 100, max = 500000) {
  // Zipf: 1/k^s where s=1.2 for more realistic tail
  const s = 1.2;
  const normalized = 1 / Math.pow(rank + 1, s);
  const zipfMax = 1 / Math.pow(1, s);
  return Math.floor(min + (max - min) * (normalized / zipfMax));
}

function generateDataset() {
  console.log('Generating synthetic search query dataset...\n');

  // Expand templates into full query set (deduplicate)
  const querySet = new Set(TEMPLATES);
  const uniqueQueries = Array.from(querySet);

  // Ensure we have enough queries; pad with generic terms if needed
  while (uniqueQueries.length < 600) {
    const templates = TEMPLATES;
    const t = templates[Math.floor(Math.random() * templates.length)];
    const variant = `${t} ${['online', 'near me', 'cheap', '2024', 'pro', 'review', 'guide', 'best', 'new', 'top'][Math.floor(Math.random() * 10)]}`;
    uniqueQueries.push(variant);
  }

  console.log(`Generated ${uniqueQueries.length} unique query templates`);
  console.log('Expanding to 100,000 rows with Zipf distribution...\n');

  // Expand: generate variants from templates to reach 100k rows
  const expansions = [' online', ' cheap', ' 2024', ' near me', ' pro', ' review', ' guide', ' best'];
  const rows = [];
  let rowCount = 0;

  // First pass: add each unique query with Zipf-weighted counts
  for (let i = 0; i < uniqueQueries.length; i++) {
    const q = uniqueQueries[i];
    const count = zipfCount(i, uniqueQueries.length);
    rows.push({ query: q, count });
    rowCount++;
  }

  // Second pass: add variants until we reach 100,000 rows
  let attempts = 0;
  while (rows.length < 100000 && attempts < 1000000) {
    attempts++;
    const idx = rows.length % uniqueQueries.length;
    const base = uniqueQueries[idx];
    const expansion = expansions[Math.floor(Math.random() * expansions.length)];
    const variant = `${base}${expansion}`;

    // Ensure uniqueness — use rowCount suffix if needed
    const finalVariant = rows.some(r => r.query === variant)
      ? `${base} ${rowCount}`
      : variant;

    const count = Math.max(100, Math.floor(zipfCount(idx, uniqueQueries.length) * 0.3));
    rows.push({ query: finalVariant, count });
    rowCount++;
  }

  console.log(`Total rows generated: ${rows.length}`);

  // Sort by count DESC for top-10 list
  const sorted = [...rows].sort((a, b) => b.count - a.count);

  console.log('\nTop 10 queries by count:');
  for (let i = 0; i < 10 && i < sorted.length; i++) {
    console.log(`  ${i + 1}. "${sorted[i].query}" — ${sorted[i].count.toLocaleString()} searches`);
  }

  // Write CSV
  const outputPath = path.join(__dirname, 'queries.csv');
  console.log(`\nWriting to ${outputPath}...`);

  const header = 'query,count\n';
  const csvLines = rows.map(r => {
    // Escape quotes in query if present
    const escaped = r.query.includes('"') ? `"${r.query.replace(/"/g, '""')}"` : r.query;
    return `${escaped},${r.count}`;
  });

  fs.writeFileSync(outputPath, header + csvLines.join('\n'), 'utf-8');

  const fileSize = fs.statSync(outputPath).size;
  console.log(`\n✅ Dataset written to ${outputPath}`);
  console.log(`   File size: ${(fileSize / 1024 / 1024).toFixed(2)} MB`);
  console.log(`   Total rows: ${rows.length}`);
  console.log(`   Top query: "${sorted[0].query}" with ${sorted[0].count.toLocaleString()} searches`);
}

generateDataset();
