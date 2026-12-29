import { getStateFromPincode } from './indian-regions.mjs';

export const ADDRESS_TYPES = ['Home', 'Work', 'Other'];

export const EMPTY_ADDRESS_FIELDS = {
  houseNo: '',
  street: '',
  locality: '',
  landmark: '',
  city: '',
  pincode: '',
  state: '',
  addressType: 'Home',
  altPhone: '',
  deliveryInstructions: '',
};

/**
 * Formats structured Indian delivery address fields into a clean,
 * courier-ready string (max 1000 chars) compatible with Customer.address
 * and Order.address without requiring destructive schema migrations.
 */
export function formatFullAddress(fields = {}) {
  const clean = (val) => (typeof val === 'string' ? val.trim() : '');
  const parts = [];

  const houseNo = clean(fields.houseNo);
  const street = clean(fields.street);
  const locality = clean(fields.locality);
  const landmark = clean(fields.landmark);
  const city = clean(fields.city);
  const state = clean(fields.state);
  const pincode = clean(fields.pincode).replace(/\D/g, '').slice(0, 6);
  const addressType = ADDRESS_TYPES.includes(fields.addressType) ? fields.addressType : 'Home';
  const altPhone = clean(fields.altPhone).replace(/[\s()-]/g, '');
  const instructions = clean(fields.deliveryInstructions);

  if (houseNo) parts.push(`House/Flat: ${houseNo}`);
  if (street) parts.push(`Street/Road: ${street}`);
  if (locality) parts.push(`Area/Locality: ${locality}`);
  if (landmark) parts.push(`Landmark: ${landmark}`);
  if (city) parts.push(`City/District: ${city}`);
  if (state || pincode) {
    parts.push(`State/PIN: ${[state, pincode].filter(Boolean).join(' - ')}`);
  }
  if (addressType) parts.push(`Type: ${addressType}`);
  if (altPhone) parts.push(`Alt Phone: ${altPhone}`);
  if (instructions) parts.push(`Instructions: ${instructions}`);

  return parts.join(', ').slice(0, 1000);
}

/**
 * Parses a previously formatted full address string back into structured
 * fields so logged-in customers get their saved details pre-filled.
 * Falls back gracefully for legacy free-text addresses.
 */
export function parseFullAddress(rawAddress = '', fallback = {}) {
  const base = {
    ...EMPTY_ADDRESS_FIELDS,
    pincode: typeof fallback?.pincode === 'string' ? fallback.pincode.trim() : '',
    state: typeof fallback?.state === 'string' ? fallback.state.trim() : '',
  };

  if (!base.state && /^[1-9]\d{5}$/.test(base.pincode)) {
    base.state = getStateFromPincode(base.pincode) || '';
  }

  const text = typeof rawAddress === 'string' ? rawAddress.trim() : '';
  if (!text) return base;

  const hasLabeled = /(?:House\/Flat|Street\/Road|Area\/Locality|City\/District|State\/PIN):/i.test(text);
  if (!hasLabeled) {
    // Legacy unstructured address: keep it visible in street so nothing is lost
    return {
      ...base,
      street: text,
    };
  }

  const extract = (label) => {
    const regex = new RegExp(`${label}:\\s*(.+?)(?=,\\s*(?:House\\/Flat|Street\\/Road|Area\\/Locality|Landmark|City\\/District|State\\/PIN|Type|Alt Phone|Instructions):|$)`, 'i');
    const match = text.match(regex);
    return match ? match[1].trim() : '';
  };

  const statePin = extract('State\\/PIN');
  let parsedState = base.state;
  let parsedPin = base.pincode;
  if (statePin) {
    const pinMatch = statePin.match(/([1-9]\d{5})/);
    if (pinMatch && !parsedPin) parsedPin = pinMatch[1];
    const st = statePin.replace(/\s*-?\s*[1-9]\d{5}\s*$/, '').trim();
    if (st) parsedState = st;
  }

  const rawType = extract('Type');
  return {
    houseNo: extract('House\\/Flat'),
    street: extract('Street\\/Road'),
    locality: extract('Area\\/Locality'),
    landmark: extract('Landmark'),
    city: extract('City\\/District'),
    pincode: parsedPin,
    state: parsedState || (parsedPin ? getStateFromPincode(parsedPin) || '' : ''),
    addressType: ADDRESS_TYPES.includes(rawType) ? rawType : 'Home',
    altPhone: extract('Alt Phone'),
    deliveryInstructions: extract('Instructions'),
  };
}

/**
 * Validates structured Indian delivery address fields.
 */
export function validateAddressFields(fields = {}) {
  const houseNo = typeof fields.houseNo === 'string' ? fields.houseNo.trim() : '';
  const street = typeof fields.street === 'string' ? fields.street.trim() : '';
  const locality = typeof fields.locality === 'string' ? fields.locality.trim() : '';
  const city = typeof fields.city === 'string' ? fields.city.trim() : '';
  const pincode = typeof fields.pincode === 'string' ? fields.pincode.replace(/\D/g, '') : '';
  const state = typeof fields.state === 'string' ? fields.state.trim() : '';
  const altPhone = typeof fields.altPhone === 'string' ? fields.altPhone.replace(/[\s()-]/g, '') : '';

  if (houseNo.length < 1) {
    return { valid: false, error: 'Please enter your House / Flat / Building number.' };
  }
  if (street.length < 3) {
    return { valid: false, error: 'Please enter your Street / Road / Colony or Village.' };
  }
  if (locality.length < 2) {
    return { valid: false, error: 'Please enter your Area / Locality / Post Office.' };
  }
  if (city.length < 2) {
    return { valid: false, error: 'Please enter your City / Town / District.' };
  }
  if (!/^[1-9]\d{5}$/.test(pincode)) {
    return { valid: false, error: 'Please enter a valid 6-digit Indian pincode.' };
  }
  if (state.length < 2) {
    return { valid: false, error: 'Please select your State / Union Territory.' };
  }
  if (altPhone && !/^(?:\+?91)?[6-9]\d{9}$/.test(altPhone)) {
    return { valid: false, error: 'Alternate mobile number must be a valid 10-digit Indian number.' };
  }

  const formatted = formatFullAddress({ ...fields, pincode, state, altPhone });
  if (formatted.length < 10) {
    return { valid: false, error: 'Please provide a complete delivery address.' };
  }

  return { valid: true, error: '', formatted };
}
