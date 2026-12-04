export const PRODUCT_HIGHLIGHTS_SETTINGS_KEY = 'product_highlight_options';

export const HIGHLIGHT_FIELD_META = [
  {
    key: 'replacementInfo',
    label: 'Replacement',
    description: 'Options for return or replacement guarantees shown on product pages.',
    placeholder: 'e.g. 7-day replacement guarantee',
  },
  {
    key: 'deliveryInfo',
    label: 'Delivery',
    description: 'Options for delivery timeline or shipping coverage highlights.',
    placeholder: 'e.g. Ships across India in 3-5 days',
  },
  {
    key: 'supportInfo',
    label: 'Support',
    description: 'Options for customer support highlights shown below buy buttons.',
    placeholder: 'e.g. Dedicated WhatsApp customer support',
  },
  {
    key: 'packagingInfo',
    label: 'Packaging',
    description: 'Options for product packaging quality highlights.',
    placeholder: 'e.g. 5-layer shockproof protective carton',
  },
];

export const DEFAULT_PRODUCT_HIGHLIGHTS = {
  replacementInfo: [
    '7-day replacement guarantee',
    '10-day easy replacement',
    'No replacement on this item',
  ],
  deliveryInfo: [
    'Ships across India in 3-5 days',
    'Express 24-48 hour dispatch',
    'Delivery in 5-7 business days',
  ],
  supportInfo: [
    'Dedicated WhatsApp customer support',
    '24/7 WhatsApp & call assistance',
    'Priority post-order customer care',
  ],
  packagingInfo: [
    '5-layer shockproof protective carton',
    'Tamper-proof sealed packaging',
    'Moisture-resistant bubble-wrapped box',
  ],
};

const MAX_OPTIONS_PER_FIELD = 100;
const MAX_OPTION_LENGTH = 300;

export function sanitizeOptionList(list, fieldLabel) {
  if (list === undefined || list === null) {
    return [];
  }
  if (!Array.isArray(list)) {
    throw new Error(`${fieldLabel} options must be a list.`);
  }

  const seen = new Set();
  const cleaned = [];

  for (const rawItem of list) {
    if (typeof rawItem !== 'string') {
      throw new Error(`Each ${fieldLabel.toLowerCase()} option must be text.`);
    }
    const trimmed = rawItem.trim();
    if (!trimmed) continue;
    if (trimmed.length > MAX_OPTION_LENGTH) {
      throw new Error(`${fieldLabel} options must be under ${MAX_OPTION_LENGTH} characters.`);
    }
    if (!seen.has(trimmed)) {
      seen.add(trimmed);
      cleaned.push(trimmed);
    }
    if (cleaned.length > MAX_OPTIONS_PER_FIELD) {
      throw new Error(`${fieldLabel} supports up to ${MAX_OPTIONS_PER_FIELD} options.`);
    }
  }

  return cleaned;
}

export function validateProductHighlights(input) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    return { valid: false, error: 'Invalid product highlight options payload.' };
  }

  try {
    const settings = {};
    for (const { key, label } of HIGHLIGHT_FIELD_META) {
      settings[key] = sanitizeOptionList(input[key], label);
    }
    return { valid: true, settings };
  } catch (error) {
    return { valid: false, error: error.message || 'Invalid product highlight options.' };
  }
}

export async function getStoredProductHighlights(prismaClient) {
  try {
    const record = await prismaClient.settings.findUnique({
      where: { key: PRODUCT_HIGHLIGHTS_SETTINGS_KEY },
    });
    if (!record?.value) {
      return DEFAULT_PRODUCT_HIGHLIGHTS;
    }
    const parsed = JSON.parse(record.value);
    const { valid, settings } = validateProductHighlights(parsed);
    return valid && settings ? settings : DEFAULT_PRODUCT_HIGHLIGHTS;
  } catch {
    return DEFAULT_PRODUCT_HIGHLIGHTS;
  }
}
