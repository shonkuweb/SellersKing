import assert from 'node:assert/strict';
import test from 'node:test';
import { parseRichDescriptionBlocks } from '../lib/rich-text.mjs';

test('parseRichDescriptionBlocks parses h1-h6 headings and inline styles cleanly', () => {
  const html = '<h1>Main Title</h1><h3>Sub <strong>Bold</strong></h3><p>Normal <em>italic</em> and <mark>highlight</mark></p>';
  const blocks = parseRichDescriptionBlocks(html);
  assert.equal(blocks.length, 3);
  assert.equal(blocks[0].type, 'h1');
  assert.equal(blocks[0].inlines[0].text, 'Main Title');
  assert.equal(blocks[1].type, 'h3');
  assert.equal(blocks[1].inlines[1].bold, true);
  assert.equal(blocks[2].type, 'p');
  assert.equal(blocks[2].inlines.some(s => s.italic && s.text === 'italic'), true);
  assert.equal(blocks[2].inlines.some(s => s.highlight && s.text === 'highlight'), true);
});

test('parseRichDescriptionBlocks parses ul/ol lists and strips unsafe script tags', () => {
  const html = '<h2>Features</h2><ul><li>Fast delivery</li><li>1 Year Warranty</li></ul><script>alert(1)</script>';
  const blocks = parseRichDescriptionBlocks(html);
  assert.equal(blocks.length, 3);
  assert.equal(blocks[0].type, 'h2');
  assert.equal(blocks[1].type, 'li');
  assert.equal(blocks[1].inlines[0].text, 'Fast delivery');
  assert.equal(blocks[2].type, 'li');
  assert.equal(blocks[2].inlines[0].text, '1 Year Warranty');
});

test('parseRichDescriptionBlocks preserves plain multi-line text', () => {
  const blocks = parseRichDescriptionBlocks('Line one\nLine two');
  assert.equal(blocks.length, 2);
  assert.equal(blocks[0].inlines[0].text, 'Line one');
  assert.equal(blocks[1].inlines[0].text, 'Line two');
});
