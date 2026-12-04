import { getStateFromPincode, parseChargeMap } from './indian-regions.mjs';

export const DEFAULT_FREE_DELIVERY_THRESHOLD = 3999;
export const DEFAULT_DELIVERY_CHARGE = 40;
export const FREE_DELIVERY_THRESHOLD = DEFAULT_FREE_DELIVERY_THRESHOLD;
export const DELIVERY_CHARGE = DEFAULT_DELIVERY_CHARGE;

export function deliveryPaise(subtotal, config = {}) {
  const charge = typeof config?.deliveryCharge === 'number' && config.deliveryCharge >= 0
    ? config.deliveryCharge
    : DELIVERY_CHARGE;
  const threshold = typeof config?.freeDeliveryThreshold === 'number' && config.freeDeliveryThreshold >= 0
    ? config.freeDeliveryThreshold
    : FREE_DELIVERY_THRESHOLD;
  return subtotal === 0 || subtotal >= threshold * 100 ? 0 : Math.round(charge * 100);
}

/**
 * Resolves the regional delivery fee (in paise) configured on a single product
 * for a given customer pincode/state. Returns null if the product has no custom
 * delivery fee configured for this region (falls back to store default).
 */
export function resolveProductDeliveryPaise(product, customerPincode = '', customerState = '') {
  if (!product || typeof product !== 'object') return null;

  const rawPin = typeof customerPincode === 'string' ? customerPincode.trim() : '';
  const cleanPincode = /^[1-9]\d{5}$/.test(rawPin) ? rawPin : '';
  const detectedState =
    (cleanPincode ? getStateFromPincode(cleanPincode) : null) ||
    (typeof customerState === 'string' ? customerState.trim() : '') ||
    null;

  // 1. Pincode-specific delivery fee (highest specificity)
  if (cleanPincode) {
    const pincodeMap = parseChargeMap(product.pincodeDeliveryCharges);
    if (Object.prototype.hasOwnProperty.call(pincodeMap, cleanPincode)) {
      return Math.round(pincodeMap[cleanPincode] * 100);
    }
  }

  // 2. State-specific delivery fee (defined per state on each product)
  if (detectedState) {
    const stateMap = parseChargeMap(product.stateDeliveryCharges);
    const matchedKey = Object.keys(stateMap).find(
      key => key.toLowerCase() === detectedState.toLowerCase()
    );
    if (matchedKey !== undefined) {
      return Math.round(stateMap[matchedKey] * 100);
    }
  }

  // 3. Product-level All India / default delivery fee
  if (product.deliveryCharge !== undefined && product.deliveryCharge !== null && product.deliveryCharge !== '') {
    const productFee = Number(product.deliveryCharge);
    if (Number.isFinite(productFee) && productFee >= 0) {
      return Math.round(productFee * 100);
    }
  }

  return null;
}

/**
 * Computes a ONE-TIME checkout delivery charge (in paise) across all products
 * in the order. Ordering 10 units or 10 items charges delivery once, never 10x.
 */
export function calculateOrderDeliveryPaise(
  productsInOrder = [],
  subtotalPaise = 0,
  shippingConfig = {},
  customerPincode = '',
  customerState = ''
) {
  if (!subtotalPaise || !Array.isArray(productsInOrder) || productsInOrder.length === 0) {
    return 0;
  }

  const seenProductIds = new Set();
  const explicitFees = [];

  for (const product of productsInOrder) {
    if (!product || typeof product !== 'object') continue;
    const key = product.id || product.slug;
    if (key && seenProductIds.has(key)) continue;
    if (key) seenProductIds.add(key);

    const feePaise = resolveProductDeliveryPaise(product, customerPincode, customerState);
    if (feePaise !== null) {
      explicitFees.push(feePaise);
    }
  }

  if (explicitFees.length === 0) {
    return deliveryPaise(subtotalPaise, shippingConfig);
  }

  // One-time delivery charge for the entire order
  return Math.max(...explicitFees);
}
