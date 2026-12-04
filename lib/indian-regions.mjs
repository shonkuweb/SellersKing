export const INDIAN_STATES = [
  'Andhra Pradesh',
  'Arunachal Pradesh',
  'Assam',
  'Bihar',
  'Chhattisgarh',
  'Goa',
  'Gujarat',
  'Haryana',
  'Himachal Pradesh',
  'Jharkhand',
  'Karnataka',
  'Kerala',
  'Madhya Pradesh',
  'Maharashtra',
  'Manipur',
  'Meghalaya',
  'Mizoram',
  'Nagaland',
  'Odisha',
  'Punjab',
  'Rajasthan',
  'Sikkim',
  'Tamil Nadu',
  'Telangana',
  'Tripura',
  'Uttar Pradesh',
  'Uttarakhand',
  'West Bengal',
  'Andaman and Nicobar Islands',
  'Chandigarh',
  'Dadra and Nagar Haveli and Daman and Diu',
  'Delhi',
  'Jammu and Kashmir',
  'Ladakh',
  'Lakshadweep',
  'Puducherry',
];

export function parseChargeMap(raw) {
  if (!raw) return {};
  let obj = raw;
  if (typeof raw === 'string') {
    try {
      obj = JSON.parse(raw);
    } catch {
      return {};
    }
  }
  if (!obj || typeof obj !== 'object' || Array.isArray(obj)) return {};

  const cleaned = {};
  for (const [key, val] of Object.entries(obj)) {
    const k = String(key || '').trim();
    if (!k) continue;
    const num = Number(val);
    if (Number.isFinite(num) && num >= 0 && num <= 100000) {
      cleaned[k] = Math.round(num * 100) / 100;
    }
  }
  return cleaned;
}

export function getStateFromPincode(pincode) {
  if (!pincode || typeof pincode !== 'string') return null;
  const digits = pincode.trim().replace(/\D/g, '');
  if (digits.length < 2) return null;

  const prefix2 = Number(digits.slice(0, 2));
  const prefix3 = digits.length >= 3 ? Number(digits.slice(0, 3)) : null;

  // Accurate 3-digit exceptions before 2-digit general ranges
  if (prefix3 !== null) {
    if (prefix3 === 160) return 'Chandigarh';
    if (prefix3 === 194) return 'Ladakh';
    if (prefix3 === 396) return 'Dadra and Nagar Haveli and Daman and Diu';
    if (prefix3 === 403) return 'Goa';
    if (prefix3 >= 500 && prefix3 <= 509) return 'Telangana';
    if (prefix3 === 605) return 'Puducherry';
    if (prefix3 === 682) return 'Lakshadweep';
    if (prefix3 === 737) return 'Sikkim';
    if (prefix3 === 744) return 'Andaman and Nicobar Islands';
    if (prefix3 >= 790 && prefix3 <= 792) return 'Arunachal Pradesh';
    if (prefix3 === 793 || prefix3 === 794) return 'Meghalaya';
    if (prefix3 === 795) return 'Manipur';
    if (prefix3 === 796) return 'Mizoram';
    if (prefix3 === 797 || prefix3 === 798) return 'Nagaland';
    if (prefix3 === 799) return 'Tripura';
    if (prefix3 >= 813 && prefix3 <= 835 && (prefix3 >= 825 || prefix3 === 814 || prefix3 === 815 || prefix3 === 816)) {
      return 'Jharkhand';
    }
  }

  if (!Number.isInteger(prefix2)) return null;

  if (prefix2 === 11) return 'Delhi';
  if (prefix2 >= 12 && prefix2 <= 13) return 'Haryana';
  if (prefix2 >= 14 && prefix2 <= 16) return 'Punjab';
  if (prefix2 === 17) return 'Himachal Pradesh';
  if (prefix2 >= 18 && prefix2 <= 19) return 'Jammu and Kashmir';
  if (prefix2 >= 20 && prefix2 <= 28) {
    if (prefix2 === 24 || prefix2 === 26) return 'Uttarakhand';
    return 'Uttar Pradesh';
  }
  if (prefix2 >= 30 && prefix2 <= 34) return 'Rajasthan';
  if (prefix2 >= 36 && prefix2 <= 39) return 'Gujarat';
  if (prefix2 >= 40 && prefix2 <= 44) return 'Maharashtra';
  if (prefix2 >= 45 && prefix2 <= 48) return 'Madhya Pradesh';
  if (prefix2 === 49) return 'Chhattisgarh';
  if (prefix2 >= 50 && prefix2 <= 53) return 'Andhra Pradesh';
  if (prefix2 >= 56 && prefix2 <= 59) return 'Karnataka';
  if (prefix2 >= 60 && prefix2 <= 64) return 'Tamil Nadu';
  if (prefix2 >= 67 && prefix2 <= 69) return 'Kerala';
  if (prefix2 >= 70 && prefix2 <= 74) return 'West Bengal';
  if (prefix2 >= 75 && prefix2 <= 77) return 'Odisha';
  if (prefix2 === 78) return 'Assam';
  if (prefix2 === 79) return 'Arunachal Pradesh';
  if (prefix2 >= 80 && prefix2 <= 85) return 'Bihar';
  return null;
}

export function getAllowedPincodesList(product) {
  const fromList = (product?.deliveryPincodes || '')
    .split(',')
    .map(p => p.trim())
    .filter(p => /^[1-9]\d{5}$/.test(p));
  const fromChargeMap = Object.keys(parseChargeMap(product?.pincodeDeliveryCharges))
    .filter(p => /^[1-9]\d{5}$/.test(p));
  return [...new Set([...fromList, ...fromChargeMap])];
}

export function isProductDeliverableToLocation(product, customerPincode, customerState = null) {
  if (!product || typeof product !== 'object') return { deliverable: true };

  const rawPin = typeof customerPincode === 'string' ? customerPincode.trim() : '';
  const cleanPincode = /^[1-9]\d{5}$/.test(rawPin) ? rawPin : '';
  const cleanStateInput = typeof customerState === 'string' ? customerState.trim() : '';
  const detectedState = (cleanPincode ? getStateFromPincode(cleanPincode) : null) || cleanStateInput || null;

  const scope = product.shippingScope || (product.deliveryPincodes ? 'pincodes' : 'all_india');

  if (scope === 'all_india') {
    return { deliverable: true, scope: 'all_india', detectedState };
  }

  if (scope === 'pincodes') {
    const allowed = getAllowedPincodesList(product);
    if (!allowed.length) return { deliverable: true, scope: 'pincodes', detectedState };

    if (cleanPincode) {
      const deliverable = allowed.includes(cleanPincode);
      return {
        deliverable,
        scope: 'pincodes',
        detectedState,
        message: deliverable
          ? 'Delivery available to this pincode.'
          : `Out of your delivery region. This product only ships to selected pincodes (${allowed.slice(0, 3).join(', ')}${allowed.length > 3 ? '...' : ''}).`,
      };
    }

    if (detectedState) {
      const anyPinInState = allowed.some(pin => {
        const pinState = getStateFromPincode(pin);
        return pinState && pinState.toLowerCase() === detectedState.toLowerCase();
      });
      if (!anyPinInState) {
        return {
          deliverable: false,
          scope: 'pincodes',
          detectedState,
          message: `Out of your delivery region. This product is not available in ${detectedState}.`,
        };
      }
    }

    return { deliverable: true, scope: 'pincodes', detectedState };
  }

  if (scope === 'states') {
    const allowedStatesFromText = (product.deliveryStates || '')
      .split(',')
      .map(s => s.trim())
      .filter(Boolean);
    const allowedStatesFromCharges = Object.keys(parseChargeMap(product.stateDeliveryCharges));
    const allowedStates = [...new Set([...allowedStatesFromText, ...allowedStatesFromCharges])];

    if (!allowedStates.length) return { deliverable: true, scope: 'states', detectedState };
    if (!cleanPincode && !detectedState) return { deliverable: true, scope: 'states', detectedState: null };

    const deliverable = Boolean(
      detectedState && allowedStates.some(s => s.toLowerCase() === detectedState.toLowerCase())
    );

    return {
      deliverable,
      scope: 'states',
      detectedState,
      message: deliverable
        ? `Delivery available in ${detectedState}.`
        : `Out of your delivery region. This product is only available in ${allowedStates.join(', ')}.`,
    };
  }

  return { deliverable: true, detectedState };
}

export function isProductVisibleToLocation(product, location = {}) {
  const pincode = typeof location?.pincode === 'string' ? location.pincode.trim() : '';
  const state = typeof location?.state === 'string' ? location.state.trim() : '';
  if (!pincode && !state) return true;
  return isProductDeliverableToLocation(product, pincode, state).deliverable;
}
