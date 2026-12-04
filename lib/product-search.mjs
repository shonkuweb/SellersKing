export const MAX_SEARCH_KEYWORDS = 10;
export const MAX_KEYWORD_LENGTH = 80;

export function parseSearchKeywords(raw) {
  if (!raw) return [];
  let list = raw;
  if (typeof raw === 'string') {
    const trimmed = raw.trim();
    if (!trimmed) return [];
    if (trimmed.startsWith('[')) {
      try {
        list = JSON.parse(trimmed);
      } catch {
        list = trimmed.split(',');
      }
    } else {
      list = trimmed.split(',');
    }
  }
  if (!Array.isArray(list)) return [];

  const seen = new Set();
  const result = [];
  for (const item of list) {
    if (typeof item !== 'string') continue;
    const kw = item.trim();
    if (!kw) continue;
    const lower = kw.toLowerCase();
    if (!seen.has(lower)) {
      seen.add(lower);
      result.push(kw.slice(0, MAX_KEYWORD_LENGTH));
    }
    if (result.length >= MAX_SEARCH_KEYWORDS) break;
  }
  return result;
}

export function validateSearchKeywordsInput(raw) {
  if (raw === undefined || raw === null) {
    return [];
  }

  let list = raw;
  if (typeof raw === 'string') {
    const trimmed = raw.trim();
    if (!trimmed) return [];
    if (trimmed.startsWith('[')) {
      try {
        list = JSON.parse(trimmed);
      } catch {
        throw new Error('Search keywords must be a valid list.');
      }
    } else {
      list = trimmed.split(',');
    }
  }

  if (!Array.isArray(list)) {
    throw new Error('Search keywords must be provided as a list.');
  }

  const seen = new Set();
  const cleaned = [];
  for (const item of list) {
    if (typeof item !== 'string') {
      throw new Error('Each search keyword must be text.');
    }
    const kw = item.trim();
    if (!kw) continue;
    if (kw.length > MAX_KEYWORD_LENGTH) {
      throw new Error(`Each search keyword must be under ${MAX_KEYWORD_LENGTH} characters.`);
    }
    const lower = kw.toLowerCase();
    if (!seen.has(lower)) {
      seen.add(lower);
      cleaned.push(kw);
    }
    if (cleaned.length > MAX_SEARCH_KEYWORDS) {
      throw new Error(`You can add up to ${MAX_SEARCH_KEYWORDS} search keywords per product.`);
    }
  }

  return cleaned;
}

export function productMatchesSearch(product, rawQuery) {
  const q = String(rawQuery || '').trim().toLowerCase();
  if (!q) return true;

  const title = String(product?.title || '').toLowerCase();
  const brand = String(product?.brandName || '').toLowerCase();
  const keywords = parseSearchKeywords(product?.searchKeywords).map(k => k.toLowerCase());

  if (title.includes(q) || brand.includes(q) || keywords.some(k => k.includes(q))) {
    return true;
  }

  const tokens = q.split(/\s+/).filter(Boolean);
  if (tokens.length > 1) {
    const combined = [title, brand, ...keywords].join(' ');
    return tokens.every(token => combined.includes(token));
  }

  return false;
}
