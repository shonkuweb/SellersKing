import assert from 'node:assert/strict';
import test from 'node:test';
import {
  calculateOrderCoins,
  coinsWorthRupees,
  normalizeRewardCoins,
  validateCoinsSettings,
} from '../lib/coins.mjs';
import { creditOrderCoins } from '../lib/coins-server.mjs';
import { prepareCheckout } from '../lib/payment-core.mjs';

test('normalizeRewardCoins clamps negatives, floats, and invalid values', () => {
  assert.equal(normalizeRewardCoins(undefined), 0);
  assert.equal(normalizeRewardCoins(''), 0);
  assert.equal(normalizeRewardCoins(-10), 0);
  assert.equal(normalizeRewardCoins('25.9'), 25);
  assert.equal(normalizeRewardCoins(100), 100);
  assert.equal(normalizeRewardCoins(5000000), 1000000);
});

test('validateCoinsSettings validates bounds and rounds to 2 decimals', () => {
  assert.deepEqual(validateCoinsSettings({ enabled: true, coinValueRupees: 0.5 }), {
    enabled: true,
    coinValueRupees: 0.5,
  });
  assert.deepEqual(validateCoinsSettings({ enabled: false, coinValueRupees: 1.256 }), {
    enabled: false,
    coinValueRupees: 1.26,
  });
  assert.throws(() => validateCoinsSettings({ enabled: true, coinValueRupees: -1 }));
  assert.throws(() => validateCoinsSettings({ enabled: true, coinValueRupees: 10001 }));
});

test('calculateOrderCoins and coinsWorthRupees compute earned rewards and rupee value', () => {
  const total = calculateOrderCoins([
    { qty: 2, rewardCoins: 15 },
    { qty: 3, rewardCoins: 10 },
    { qty: 1, rewardCoins: 0 },
  ]);
  assert.equal(total, 60);
  assert.equal(coinsWorthRupees(60, 0.5), 30);
  assert.equal(coinsWorthRupees(60, 1.25), 75);
});

test('prepareCheckout computes server-side coinsEarned from product rewardCoins and honours enabled toggle', () => {
  const products = [
    {
      id: 'p1',
      slug: 'smart-watch',
      title: 'Smart Watch',
      price: '1000',
      gstPercent: 0,
      rewardCoins: 45,
      inStock: true,
      isPublished: true,
      category: { isVisible: true },
    },
  ];
  const baseInput = {
    customer: {
      name: 'Rahul Sen',
      phone: '9876543210',
      address: 'Flat 4B, MG Road, Kolkata, West Bengal - 700125',
      pincode: '700125',
      state: 'West Bengal',
    },
    items: [{ slug: 'smart-watch', qty: 2 }],
  };

  const enabledCheckout = prepareCheckout(baseInput, products, {}, null, { enabled: true, coinValueRupees: 1 });
  assert.equal(enabledCheckout.coinsEarned, 90);

  const disabledCheckout = prepareCheckout(baseInput, products, {}, null, { enabled: false, coinValueRupees: 1 });
  assert.equal(disabledCheckout.coinsEarned, 0);
});

test('creditOrderCoins credits customer coins once per paid order (idempotent)', async () => {
  const orderRow = {
    id: 'ord-1',
    status: 'paid',
    phone: '+91 9876543210',
    coinsEarned: 50,
    coinsCredited: false,
  };
  const customerRow = { phone: '9876543210', coins: 20 };

  const fakeTx = {
    order: {
      updateMany: async ({ where, data }) => {
        if (
          where.id === orderRow.id &&
          where.status === orderRow.status &&
          where.coinsCredited === orderRow.coinsCredited
        ) {
          orderRow.coinsCredited = data.coinsCredited;
          return { count: 1 };
        }
        return { count: 0 };
      },
    },
    customer: {
      updateMany: async ({ where, data }) => {
        if (where.phone === customerRow.phone) {
          customerRow.coins += data.coins.increment;
          return { count: 1 };
        }
        return { count: 0 };
      },
    },
  };

  const first = await creditOrderCoins(fakeTx, { ...orderRow });
  assert.equal(first, 50);
  assert.equal(orderRow.coinsCredited, true);
  assert.equal(customerRow.coins, 70);

  // Duplicate invocation must not credit again even with stale snapshot object
  const second = await creditOrderCoins(fakeTx, { ...orderRow, coinsCredited: false });
  assert.equal(second, 0);
  assert.equal(customerRow.coins, 70);

  // Unpaid order must never credit coins
  const unpaid = await creditOrderCoins(fakeTx, { id: 'ord-2', status: 'pending', phone: '9876543210', coinsEarned: 30, coinsCredited: false });
  assert.equal(unpaid, 0);
  assert.equal(customerRow.coins, 70);
});
