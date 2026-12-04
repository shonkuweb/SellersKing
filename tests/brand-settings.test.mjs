import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import Database from 'better-sqlite3';
import {
  PRODUCT_BRANDS_SETTINGS_KEY,
  DEFAULT_BRAND_SETTINGS,
  validateBrandSettings,
  getStoredBrandSettings,
} from '../lib/brand-settings.mjs';

test('validateBrandSettings trims, deduplicates case-insensitively, and rejects invalid inputs', () => {
  const valid = validateBrandSettings({
    brands: ['  SellersKing  ', '', 'Sony', 'sellersking', 'Boat'],
  });
  assert.equal(valid.valid, true);
  assert.deepEqual(valid.settings, { brands: ['SellersKing', 'Sony', 'Boat'] });

  const badType = validateBrandSettings({ brands: 'Sony' });
  assert.equal(badType.valid, false);

  const tooLong = validateBrandSettings({ brands: ['B'.repeat(101)] });
  assert.equal(tooLong.valid, false);
});

test('getStoredBrandSettings retrieves saved brands from Settings or falls back to defaults', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sellersking-brands-'));
  const dbPath = path.join(dir, 'test.db');
  const db = new Database(dbPath);
  db.exec('CREATE TABLE "Settings" ("key" TEXT PRIMARY KEY, "value" TEXT NOT NULL);');

  const fakePrisma = {
    settings: {
      findUnique: async ({ where }) => db.prepare('SELECT key, value FROM "Settings" WHERE key = ?').get(where.key) || null,
    },
  };

  try {
    assert.deepEqual(await getStoredBrandSettings(fakePrisma), DEFAULT_BRAND_SETTINGS);

    const saved = { brands: ['SellersKing', 'Philips', 'Boat'] };
    db.prepare('INSERT INTO "Settings" (key, value) VALUES (?, ?)').run(
      PRODUCT_BRANDS_SETTINGS_KEY,
      JSON.stringify(saved)
    );
    assert.deepEqual(await getStoredBrandSettings(fakePrisma), saved);
  } finally {
    db.close();
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
