const ALLOWED_TAGS = new Set([
  'h1', 'h2', 'h3', 'h4', 'h5', 'h6',
  'p', 'br', 'hr',
  'b', 'strong', 'i', 'em', 'u', 'mark',
  'ul', 'ol', 'li',
]);

const HEADING_TAGS = new Set(['h1', 'h2', 'h3', 'h4', 'h5', 'h6']);

function decodeBasicEntities(text) {
  return String(text || '')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'");
}

/**
 * Parses HTML-formatted product descriptions containing h1-h6, p, br, b, strong,
 * i, em, u, mark, ul, ol, li into a safe block/inline AST. Disallowed tags
 * (script, style, iframe, event handlers, etc.) are stripped cleanly.
 */
export function parseRichDescriptionBlocks(raw) {
  const input = typeof raw === 'string' ? raw.trim() : '';
  if (!input) return [];

  // Strip dangerous tag contents completely before tokenizing
  const cleaned = input
    .replace(/<\s*(script|style|iframe|object|embed)[^>]*>[\s\S]*?<\s*\/\s*\1\s*>/gi, '')
    .replace(/\r\n?/g, '\n');

  const blocks = [];
  let currentParagraphInlines = [];
  const styleStack = [];
  let listType = null; // 'ul' | 'ol' | null
  let listIndex = 0;

  const pushText = (text) => {
    const decoded = decodeBasicEntities(text);
    if (!decoded) return;
    currentParagraphInlines.push({
      text: decoded,
      bold: styleStack.some(t => t === 'b' || t === 'strong'),
      italic: styleStack.some(t => t === 'i' || t === 'em'),
      underline: styleStack.some(t => t === 'u'),
      highlight: styleStack.some(t => t === 'mark'),
    });
  };

  const flushParagraph = (type = 'p', extra = {}) => {
    // Trim leading/trailing pure whitespace if empty
    const hasContent = currentParagraphInlines.some(span => span.text.trim().length > 0);
    if (hasContent) {
      blocks.push({ type, inlines: currentParagraphInlines, ...extra });
    }
    currentParagraphInlines = [];
  };

  const tokenRegex = /(<\/?[a-zA-Z0-9]+(?:\s+[^>]*)?\/?>)|([^<]+)/g;
  let activeBlockTag = null;
  let match;

  while ((match = tokenRegex.exec(cleaned)) !== null) {
    const tagToken = match[1];
    const textToken = match[2];

    if (textToken !== undefined) {
      // Preserve explicit newlines inside plain text segments when outside tags
      const parts = textToken.split('\n');
      parts.forEach((part, idx) => {
        if (part) pushText(part);
        if (idx < parts.length - 1) {
          if (activeBlockTag && (HEADING_TAGS.has(activeBlockTag) || activeBlockTag === 'li')) {
            pushText(' ');
          } else {
            flushParagraph('p');
          }
        }
      });
      continue;
    }

    const tagMatch = /^<\s*(\/)?\s*([a-zA-Z0-9]+)/.exec(tagToken);
    if (!tagMatch) continue;
    const isClosing = Boolean(tagMatch[1]);
    const tag = tagMatch[2].toLowerCase();
    if (!ALLOWED_TAGS.has(tag)) continue;

    if (tag === 'br') {
      if (activeBlockTag && HEADING_TAGS.has(activeBlockTag)) {
        pushText(' ');
      } else {
        flushParagraph(activeBlockTag === 'li' ? 'li' : 'p', activeBlockTag === 'li' ? { ordered: listType === 'ol', index: listIndex } : {});
      }
      continue;
    }

    if (tag === 'hr') {
      flushParagraph('p');
      blocks.push({ type: 'hr', inlines: [] });
      continue;
    }

    if (['b', 'strong', 'i', 'em', 'u', 'mark'].includes(tag)) {
      if (isClosing) {
        const lastIdx = styleStack.lastIndexOf(tag);
        if (lastIdx !== -1) styleStack.splice(lastIdx, 1);
      } else {
        styleStack.push(tag);
      }
      continue;
    }

    if (tag === 'ul' || tag === 'ol') {
      flushParagraph(activeBlockTag === 'li' ? 'li' : 'p');
      activeBlockTag = null;
      if (isClosing) {
        listType = null;
        listIndex = 0;
      } else {
        listType = tag;
        listIndex = 0;
      }
      continue;
    }

    if (HEADING_TAGS.has(tag) || tag === 'p' || tag === 'li') {
      if (isClosing) {
        if (activeBlockTag === tag) {
          flushParagraph(tag, tag === 'li' ? { ordered: listType === 'ol', index: listIndex } : {});
          activeBlockTag = null;
        }
      } else {
        flushParagraph(activeBlockTag && activeBlockTag !== 'p' ? activeBlockTag : 'p');
        activeBlockTag = tag;
        if (tag === 'li') {
          listIndex += 1;
        }
      }
    }
  }

  flushParagraph(activeBlockTag || 'p', activeBlockTag === 'li' ? { ordered: listType === 'ol', index: listIndex } : {});
  return blocks;
}
