import test from 'node:test';
import assert from 'node:assert/strict';
import {
  isProductDeliverableToLocation,
  isProductVisibleToLocation,
} from '../lib/indian-regions.mjs';
import {
  calculateOrderDeliveryPaise,
  resolveProductDeliveryPaise,
} from '../lib/shipping.mjs';
import { prepareCheckout } from '../lib/payment-core.mjs';

test('product visibility and deliverability respect All India, State-wise, and Pincode-wise scopes', () => {
  const allIndia = { id: 'p-ai', slug: 'all-india', shippingScope: 'all_india' };
  const wbOnly = {
    id: 'p-wb',
    slug: 'wb-only',
    shippingScope: 'states',
    deliveryStates: 'West Bengal',
    stateDeliveryCharges: JSON.stringify({ 'West Bengal': 50 }),
  };
  const pinOnly = {
    id: 'p-pin',
    slug: 'pin-only',
    shippingScope: 'pincodes',
    deliveryPincodes: '700001, 721253',
  };

  // Unknown location shows catalog until user selects region
  assert.equal(isProductVisibleToLocation(wbOnly, {}), true);

  // User in West Bengal sees all three (for valid pincode 700001)
  assert.equal(isProductVisibleToLocation(allIndia, { pincode: '700001', state: 'West Bengal' }), true);
  assert.equal(isProductVisibleToLocation(wbOnly, { pincode: '700001', state: 'West Bengal' }), true);
  assert.equal(isProductVisibleToLocation(pinOnly, { pincode: '700001', state: 'West Bengal' }), true);

  // User outside West Bengal (Maharashtra 400001) CANNOT see WB-only or WB-pincode-only products
  assert.equal(isProductVisibleToLocation(allIndia, { pincode: '400001', state: 'Maharashtra' }), true);
  assert.equal(isProductVisibleToLocation(wbOnly, { pincode: '400001', state: 'Maharashtra' }), false);
  assert.equal(isProductVisibleToLocation(pinOnly, { pincode: '400001', state: 'Maharashtra' }), false);

  // Adding out-of-region product gives clear Out of your delivery region message
  const check = isProductDeliverableToLocation(wbOnly, '400001', 'Maharashtra');
  assert.equal(check.deliverable, false);
  assert.match(check.message, /out of your delivery region/i);
});

test('regional delivery charges resolve per product and apply ONCE per checkout even for 10 products', () => {
  const prod = {
    id: 'prod-regional',
    slug: 'regional-item',
    title: 'Electronics Item',
    price: '500',
    inStock: true,
    isPublished: true,
    category: { isVisible: true },
    shippingScope: 'all_india',
    deliveryCharge: 90,
    stateDeliveryCharges: JSON.stringify({ 'West Bengal': 45, Maharashtra: 120 }),
    pincodeDeliveryCharges: JSON.stringify({ '700001': 25 }),
  };

  // Priority: Pincode > State > All India product fee
  assert.equal(resolveProductDeliveryPaise(prod, '700001', 'West Bengal'), 2500);
  assert.equal(resolveProductDeliveryPaise(prod, '721253', 'West Bengal'), 4500);
  assert.equal(resolveProductDeliveryPaise(prod, '400001', 'Maharashtra'), 12000);
  assert.equal(resolveProductDeliveryPaise(prod, '110001', 'Delhi'), 9000);

  // Ordering 10 units of the same product charges delivery ONCE (not 10x)
  const quote10Units = prepareCheckout(
    {
      customer: {
        name: 'Rahul Sen',
        phone: '9876543210',
        address: '10 Station Road, Midnapore, West Bengal',
        pincode: '721253',
      },
      items: [{ slug: 'regional-item', qty: 10 }],
    },
    [prod]
  );

  assert.equal(quote10Units.subtotal, 500000);
  assert.equal(quote10Units.shipping, 4500); // ₹45 ONCE, not ₹450!
  assert.equal(quote10Units.total, 504500);

  // Ordering 10 DIFFERENT products in West Bengal charges one-time highest regional delivery fee
  const tenDifferentProducts = Array.from({ length: 10 }, (_, idx) => ({
    ...prod,
    id: `prod-${idx + 1}`,
    slug: `regional-item-${idx + 1}`,
    title: `Item ${idx + 1}`,
    stateDeliveryCharges: JSON.stringify({ 'West Bengal': idx === 0 ? 75 : 40 }),
    pincodeDeliveryCharges: null,
  }));

  const oneTimeShipping = calculateOrderDeliveryPaise(
    tenDifferentProducts,
    500000,
    { deliveryCharge: 40, freeDeliveryThreshold: 3999 },
    '721253',
    'West Bengal'
  );
  assert.equal(oneTimeShipping, 7500); // ₹75 once, NOT 10x sum!
});
