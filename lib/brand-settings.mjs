export const PRODUCT_BRANDS_SETTINGS_KEY = 'product_brands';

export const DEFAULT_BRAND_SETTINGS = {
  brands: [],
};

const MAX_BRANDS = 200;
const MAX_BRAND_LENGTH = 100;

export function validateBrandSettings(input) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    return { valid: false, error: 'Invalid brand settings payload.' };
  }

  const rawBrands = input.brands;
  if (rawBrands !== undefined && rawBrands !== null && !Array.isArray(rawBrands)) {
    return { valid: false, error: 'Brand names must be provided as a list.' };
  }

  const seen = new Set();
  const brands = [];

  for (const rawItem of rawBrands || []) {
    if (typeof rawItem !== 'string') {
      return { valid: false, error: 'Each brand name must be text.' };
    }
    const trimmed = rawItem.trim();
    if (!trimmed) continue;
    if (trimmed.length > MAX_BRAND_LENGTH) {
      return { valid: false, error: `Brand names must be under ${MAX_BRAND_LENGTH} characters.` };
    }
    const key = trimmed.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      brands.push(trimmed);
    }
    if (brands.length > MAX_BRANDS) {
      return { valid: false, error: `You can configure up to ${MAX_BRANDS} brand names.` };
    }
  }

  return { valid: true, settings: { brands } };
}

export async function getStoredBrandSettings(prismaClient) {
  try {
    const record = await prismaClient.settings.findUnique({
      where: { key: PRODUCT_BRANDS_SETTINGS_KEY },
    });
    if (!record?.value) {
      return DEFAULT_BRAND_SETTINGS;
    }
    const parsed = JSON.parse(record.value);
    const { valid, settings } = validateBrandSettings(parsed);
    return valid && settings ? settings : DEFAULT_BRAND_SETTINGS;
  } catch {
    return DEFAULT_BRAND_SETTINGS;
  }
}
