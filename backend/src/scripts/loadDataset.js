/**
 * Dataset Loading Script
 * 
 * Standalone script to bulk-load a CSV into the SQLite database.
 * 
 * Usage:
 *   node src/scripts/loadDataset.js [path-to-csv]
 * 
 * Default CSV path: ../../dataset/queries.csv (relative to this script)
 */

import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

// Import db module — this also triggers side effects that init DB
import { initDB, loadCSV } from '../db.js';

function validateCSV(filePath) {
  console.log(`\nValidating CSV: ${filePath}\n`);

  if (!fs.existsSync(filePath)) {
    console.error(`ERROR: File not found: ${filePath}`);
    process.exit(1);
  }

  const content = fs.readFileSync(filePath, 'utf-8');
  const lines = content.trim().split('\n');

  if (lines.length < 2) {
    console.error('ERROR: CSV file has no data rows (only header or empty)');
    process.exit(1);
  }

  const header = lines[0].trim().toLowerCase();
  if (!header.startsWith('query') || !header.includes('count')) {
    console.error('ERROR: CSV must have columns: query, count');
    console.error(`  Found header: ${lines[0].trim()}`);
    process.exit(1);
  }

  // Check a few rows for validity
  let invalidRows = 0;
  const sampleRows = Math.min(5, lines.length - 1);

  for (let i = 1; i <= Math.min(100, lines.length - 1); i++) {
    const line = lines[i].trim();
    if (!line) continue;

    const lastComma = line.lastIndexOf(',');
    if (lastComma === -1) {
      invalidRows++;
      continue;
    }

    const countStr = line.substring(lastComma + 1).trim();
    const count = parseInt(countStr, 10);
    if (isNaN(count) || count < 0) {
      invalidRows++;
    }
  }

  return {
    totalLines: lines.length - 1,
    header: lines[0].trim(),
    sampleRows: lines.slice(1, 1 + sampleRows),
    invalidRows
  };
}

async function main() {
  const startTime = Date.now();

  // Determine CSV path from CLI arg or default
  const csvArg = process.argv[2];
  const defaultCsvPath = path.join(__dirname, '..', '..', '..', 'dataset', 'queries.csv');
  const csvPath = csvArg ? path.resolve(csvArg) : defaultCsvPath;

  console.log('=== Search Typeahead — Dataset Loader ===\n');
  console.log(`CSV path: ${csvPath}`);

  // Validate
  const validation = validateCSV(csvPath);
  console.log(`Validation: ${validation.totalLines} data lines, ${validation.invalidRows} invalid rows found in sample\n`);

  // Initialize DB
  console.log('Initializing database...');
  initDB();

  // Load CSV
  console.log('Loading dataset...');
  const result = await loadCSV(csvPath);

  const timeTaken = ((Date.now() - startTime) / 1000).toFixed(2);

  // Print summary
  console.log('\n=== Load Summary ===');
  console.log(`  Rows processed:  ${result.total}`);
  console.log(`  Rows inserted:   ${result.inserted}`);
  console.log(`  Rows skipped:    ${result.skipped}`);
  console.log(`  Time taken:      ${timeTaken}s`);

  // Query top 5 by count
  const { getDB, getSuggestions } = await import('../db.js');
  const db = getDB();
  const top5 = db.prepare('SELECT query, count FROM queries ORDER BY count DESC LIMIT 5').all();

  console.log('\n  Top 5 queries loaded:');
  for (let i = 0; i < top5.length; i++) {
    console.log(`    ${i + 1}. "${top5[i].query}" — ${top5[i].count.toLocaleString()} searches`);
  }

  if (validation.invalidRows > 0) {
    console.log(`\n  ⚠ ${validation.invalidRows} invalid rows detected (or fewer if exact).`);
    console.log('  Rows skipped due to: missing fields, non-numeric count, or empty lines.');
  }

  console.log('\n✅ Dataset loading complete.\n');
}

main().catch(err => {
  console.error('FATAL:', err.message);
  process.exit(1);
});
