const MAX_PRODUCT_REVIEWS = 30;
const MAX_REVIEW_TEXT_LENGTH = 2000;
const MAX_IMAGE_DATA_URL_LENGTH = 1400000;

export function isValidProductReviewImage(value) {
  if (!value) return true;
  if (typeof value !== 'string') return false;
  if (value.length > MAX_IMAGE_DATA_URL_LENGTH) return false;
  return (
    /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/]+={0,2}$/.test(value) ||
    /^https?:\/\/[^\s]+$/.test(value)
  );
}

export function parseProductReviews(raw) {
  if (!raw) return [];
  let parsed = raw;
  if (typeof raw === 'string') {
    try {
      parsed = JSON.parse(raw);
    } catch {
      return [];
    }
  }
  if (!Array.isArray(parsed)) return [];

  return parsed
    .filter(item => item && typeof item === 'object')
    .map((item, idx) => ({
      id: typeof item.id === 'string' && item.id.trim() ? item.id.trim() : String(idx + 1),
      image: typeof item.image === 'string' && item.image.trim() ? item.image.trim() : null,
      text: typeof item.text === 'string' ? item.text.trim() : '',
    }))
    .filter(item => item.image || item.text)
    .slice(0, MAX_PRODUCT_REVIEWS);
}

export function validateProductReviewsInput(rawList) {
  if (rawList === undefined || rawList === null) {
    return [];
  }
  if (!Array.isArray(rawList)) {
    throw new Error('Product reviews must be a list.');
  }
  if (rawList.length > MAX_PRODUCT_REVIEWS) {
    throw new Error(`You can add up to ${MAX_PRODUCT_REVIEWS} product reviews per product.`);
  }

  const cleaned = [];
  for (let i = 0; i < rawList.length; i++) {
    const item = rawList[i];
    if (!item || typeof item !== 'object') continue;

    const image = typeof item.image === 'string' ? item.image.trim() : '';
    const text = typeof item.text === 'string' ? item.text.trim() : '';

    if (!image && !text) continue;

    if (image && !isValidProductReviewImage(image)) {
      throw new Error('Choose a valid JPG, PNG or WebP image for the product review.');
    }
    if (text.length > MAX_REVIEW_TEXT_LENGTH) {
      throw new Error(`Product review text must be under ${MAX_REVIEW_TEXT_LENGTH} characters.`);
    }

    cleaned.push({
      id: typeof item.id === 'string' && item.id.trim() ? item.id.trim().slice(0, 80) : String(i + 1),
      image: image || null,
      text,
    });
  }

  return cleaned;
}
