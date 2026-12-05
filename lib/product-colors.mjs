export const MAX_COLOR_IMAGES = 10;

export function collectColorImages(color) {
  if (!color || typeof color !== 'object') return [];
  const candidates = [];
  if (Array.isArray(color.images)) {
    candidates.push(...color.images);
  }
  if (typeof color.image === 'string') {
    candidates.push(color.image);
  }

  const seen = new Set();
  const images = [];
  for (const raw of candidates) {
    if (typeof raw !== 'string') continue;
    const trimmed = raw.trim();
    if (!trimmed || seen.has(trimmed)) continue;
    seen.add(trimmed);
    images.push(trimmed);
    if (images.length >= MAX_COLOR_IMAGES) break;
  }
  return images;
}

export function normalizeColorEntry(color, index = 0) {
  const c = color && typeof color === 'object' ? color : {};
  const images = collectColorImages(c);
  return {
    id: String(c.id || index + 1),
    name: typeof c.name === 'string' ? c.name.trim() : '',
    hex: typeof c.hex === 'string' && c.hex.trim() ? c.hex.trim() : '#2563EB',
    image: images[0] || null,
    images,
    inStock: c.inStock !== false,
  };
}

export function normalizeProductColors(rawColors) {
  let parsed = rawColors;
  if (typeof rawColors === 'string') {
    try {
      parsed = rawColors.trim() ? JSON.parse(rawColors) : [];
    } catch {
      return [];
    }
  }
  if (!Array.isArray(parsed)) return [];
  return parsed
    .map((entry, idx) => normalizeColorEntry(entry, idx))
    .filter((entry) => entry.name);
}

export function buildProductGalleryImages(product, selectedColorName = null) {
  const baseImages = [product?.image, product?.image2]
    .filter((img) => typeof img === 'string' && img.trim())
    .map((img) => img.trim());

  const colors = normalizeProductColors(product?.colors);
  const needle = typeof selectedColorName === 'string' ? selectedColorName.trim().toLowerCase() : '';
  const activeColor = needle
    ? colors.find((c) => c.name.toLowerCase() === needle)
    : null;
  const colorImages = activeColor ? activeColor.images : [];

  if (colorImages.length === 0) {
    return {
      colorImages: [],
      baseImages,
      activeImages: baseImages,
    };
  }

  const activeImages = [
    ...colorImages,
    ...baseImages.filter((img) => !colorImages.includes(img)),
  ];

  return {
    colorImages,
    baseImages,
    activeImages,
  };
}
