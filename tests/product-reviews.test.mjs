import test from 'node:test';
import assert from 'node:assert/strict';
import {
  isValidProductReviewImage,
  parseProductReviews,
  validateProductReviewsInput,
} from '../lib/product-reviews.mjs';

test('validateProductReviewsInput cleans, preserves valid reviews, and skips empty rows', () => {
  const result = validateProductReviewsInput([
    { id: 'r1', image: 'https://example.com/photo1.jpg', text: '  Real unboxing photo  ' },
    { id: 'r2', image: '', text: '   ' },
    { id: 'r3', image: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUg==', text: '' },
  ]);

  assert.equal(result.length, 2);
  assert.deepEqual(result[0], {
    id: 'r1',
    image: 'https://example.com/photo1.jpg',
    text: 'Real unboxing photo',
  });
  assert.deepEqual(result[1], {
    id: 'r3',
    image: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUg==',
    text: '',
  });
});

test('validateProductReviewsInput rejects invalid image formats and oversized text', () => {
  assert.equal(isValidProductReviewImage('javascript:alert(1)'), false);
  assert.throws(
    () => validateProductReviewsInput([{ image: 'javascript:alert(1)', text: 'Bad' }]),
    /valid JPG, PNG or WebP/i
  );
  assert.throws(
    () => validateProductReviewsInput([{ image: '', text: 'x'.repeat(2001) }]),
    /2000/
  );
});

test('parseProductReviews parses JSON strings cleanly and handles invalid JSON safely', () => {
  const parsed = parseProductReviews(
    JSON.stringify([{ id: 'rev-1', image: 'https://cdn.example.com/real.webp', text: 'Verified' }])
  );
  assert.deepEqual(parsed, [
    { id: 'rev-1', image: 'https://cdn.example.com/real.webp', text: 'Verified' },
  ]);
  assert.deepEqual(parseProductReviews('not-valid-json'), []);
});
