import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import Database from 'better-sqlite3';
import {
  PRODUCT_HIGHLIGHTS_SETTINGS_KEY,
  DEFAULT_PRODUCT_HIGHLIGHTS,
  validateProductHighlights,
  getStoredProductHighlights,
} from '../lib/product-highlights.mjs';

test('validateProductHighlights trims, deduplicates, and preserves valid option arrays', () => {
  const result = validateProductHighlights({
    replacementInfo: ['  7-day replacement guarantee  ', '', '7-day replacement guarantee', 'No replacement'],
    deliveryInfo: ['Ships in 2-4 days'],
    supportInfo: [],
    packagingInfo: ['Bubble-wrapped carton', '5-layer protective box'],
  });

  assert.equal(result.valid, true);
  assert.deepEqual(result.settings, {
    replacementInfo: ['7-day replacement guarantee', 'No replacement'],
    deliveryInfo: ['Ships in 2-4 days'],
    supportInfo: [],
    packagingInfo: ['Bubble-wrapped carton', '5-layer protective box'],
  });
});

test('validateProductHighlights rejects non-array fields and oversized option strings', () => {
  const invalidType = validateProductHighlights({
    replacementInfo: 'not-an-array',
    deliveryInfo: [],
    supportInfo: [],
    packagingInfo: [],
  });
  assert.equal(invalidType.valid, false);
  assert.match(invalidType.error, /list/i);

  const tooLong = validateProductHighlights({
    replacementInfo: ['a'.repeat(301)],
    deliveryInfo: [],
    supportInfo: [],
    packagingInfo: [],
  });
  assert.equal(tooLong.valid, false);
  assert.match(tooLong.error, /300/);
});

test('getStoredProductHighlights reads saved options from Settings or falls back to defaults', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sellersking-highlights-'));
  const dbPath = path.join(dir, 'test.db');
  const db = new Database(dbPath);
  db.exec('CREATE TABLE "Settings" ("key" TEXT PRIMARY KEY, "value" TEXT NOT NULL);');

  const fakePrisma = {
    settings: {
      findUnique: async ({ where }) => db.prepare('SELECT key, value FROM "Settings" WHERE key = ?').get(where.key) || null,
    },
  };

  try {
    const initial = await getStoredProductHighlights(fakePrisma);
    assert.deepEqual(initial, DEFAULT_PRODUCT_HIGHLIGHTS);

    const custom = {
      replacementInfo: ['15-day replacement'],
      deliveryInfo: ['Same-day dispatch'],
      supportInfo: ['Phone & WhatsApp support'],
      packagingInfo: ['Eco-friendly corrugated box'],
    };
    db.prepare('INSERT INTO "Settings" (key, value) VALUES (?, ?)').run(
      PRODUCT_HIGHLIGHTS_SETTINGS_KEY,
      JSON.stringify(custom)
    );

    const stored = await getStoredProductHighlights(fakePrisma);
    assert.deepEqual(stored, custom);
  } finally {
    db.close();
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
