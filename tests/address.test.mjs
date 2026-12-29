import assert from 'node:assert/strict';
import test from 'node:test';
import { formatFullAddress, parseFullAddress, validateAddressFields } from '../lib/address.mjs';

test('formatFullAddress and parseFullAddress round-trip all delivery fields', () => {
  const input = {
    houseNo: 'Flat 3B, Sunrise Residency',
    street: 'MG Road, Ward 5',
    locality: 'Nayabasat',
    landmark: 'Near State Bank',
    city: 'Medinipur',
    pincode: '721253',
    state: 'West Bengal',
    addressType: 'Work',
    altPhone: '9876543210',
    deliveryInstructions: 'Call before delivery',
  };

  const formatted = formatFullAddress(input);
  assert.ok(formatted.includes('House/Flat: Flat 3B, Sunrise Residency'));
  assert.ok(formatted.includes('Landmark: Near State Bank'));
  assert.ok(formatted.includes('Alt Phone: 9876543210'));

  const parsed = parseFullAddress(formatted);
  assert.deepEqual(parsed, input);
});

test('parseFullAddress handles legacy unstructured addresses gracefully', () => {
  const parsed = parseFullAddress('123 Old Street, Kolkata', { pincode: '700001' });
  assert.equal(parsed.street, '123 Old Street, Kolkata');
  assert.equal(parsed.pincode, '700001');
  assert.equal(parsed.state, 'West Bengal');
  assert.equal(parsed.addressType, 'Home');
});

test('validateAddressFields catches missing required fields and invalid alternate phone', () => {
  assert.equal(validateAddressFields({}).valid, false);
  assert.equal(validateAddressFields({
    houseNo: '12A',
    street: 'Park Street',
    locality: 'Central',
    city: 'Kolkata',
    pincode: '700016',
    state: 'West Bengal',
    altPhone: '12345',
  }).valid, false);

  const ok = validateAddressFields({
    houseNo: '12A',
    street: 'Park Street',
    locality: 'Central',
    city: 'Kolkata',
    pincode: '700016',
    state: 'West Bengal',
  });
  assert.equal(ok.valid, true);
  assert.ok(ok.formatted.length >= 10);
});
