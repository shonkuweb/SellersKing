import test from 'node:test';
import assert from 'node:assert/strict';
import {
  MAX_SEARCH_KEYWORDS,
  parseSearchKeywords,
  validateSearchKeywordsInput,
  productMatchesSearch,
} from '../lib/product-search.mjs';

test('validateSearchKeywordsInput trims, deduplicates, and enforces max 10 keywords', () => {
  const valid = validateSearchKeywordsInput([
    '  earbuds ',
    'TWS',
    'Earbuds',
    '',
    'wireless earphones',
  ]);
  assert.deepEqual(valid, ['earbuds', 'TWS', 'wireless earphones']);

  const eleven = Array.from({ length: 11 }, (_, i) => `kw-${i + 1}`);
  assert.throws(
    () => validateSearchKeywordsInput(eleven),
    new RegExp(`up to ${MAX_SEARCH_KEYWORDS}`)
  );
});

test('parseSearchKeywords parses JSON arrays and comma-separated fallback safely', () => {
  assert.deepEqual(parseSearchKeywords('["a", "b", "c"]'), ['a', 'b', 'c']);
  assert.deepEqual(parseSearchKeywords('alpha, beta, alpha'), ['alpha', 'beta']);
  assert.deepEqual(parseSearchKeywords(null), []);
});

test('productMatchesSearch matches product title, brandName, alternative keywords, and multi-word queries', () => {
  const product = {
    title: 'Airdopes 141 Pro',
    brandName: 'Boat',
    searchKeywords: ['earbuds', 'tws', 'bluetooth headset', 'wireless earphones'],
  };

  assert.equal(productMatchesSearch(product, 'Airdopes'), true);
  assert.equal(productMatchesSearch(product, 'boat'), true);
  assert.equal(productMatchesSearch(product, 'bluetooth headset'), true);
  assert.equal(productMatchesSearch(product, 'tws'), true);
  assert.equal(productMatchesSearch(product, 'boat wireless'), true);
  assert.equal(productMatchesSearch(product, 'ceramic mug'), false);
});
