import test from 'node:test';
import assert from 'node:assert/strict';
import { lineGstPaise, normalizeGstPercent, summarizeOrderGst } from '../lib/gst.mjs';
import { prepareCheckout } from '../lib/payment-core.mjs';
import { createInvoice, validateInvoiceOrder } from '../lib/invoice.mjs';

test('multi-item GST calculations compute per-product GST and summary breakdown accurately', () => {
  assert.equal(normalizeGstPercent(18.126), 18.13);
  assert.equal(normalizeGstPercent(-5), 0);
  assert.equal(lineGstPaise(10000, 2, 18), 3600); // ₹100 * 2 @ 18% = ₹36

  const products = [
    {
      id: 'p1',
      slug: 'item-5-gst',
      title: 'Cotton Kurta',
      price: '1000',
      gstPercent: 5,
      inStock: true,
      isPublished: true,
      category: { isVisible: true },
    },
    {
      id: 'p2',
      slug: 'item-18-gst',
      title: 'Bluetooth Speaker',
      price: '2000',
      gstPercent: 18,
      inStock: true,
      isPublished: true,
      category: { isVisible: true },
    },
  ];

  const checkout = prepareCheckout(
    {
      customer: {
        name: 'Arijit Roy',
        phone: '9876543210',
        address: '12 College Street, Kolkata, West Bengal',
        pincode: '700073',
      },
      items: [
        { slug: 'item-5-gst', qty: 2 },   // Base: ₹2000 (200000p), GST 5%: ₹100 (10000p)
        { slug: 'item-18-gst', qty: 1 },  // Base: ₹2000 (200000p), GST 18%: ₹360 (36000p)
      ],
    },
    products,
    { deliveryCharge: 40, freeDeliveryThreshold: 3999 },
    null
  );

  // Subtotal = 400000 paise (₹4,000) -> free delivery (shipping = 0), totalGst = 46000 paise (₹460)
  assert.equal(checkout.subtotal, 400000);
  assert.equal(checkout.totalGst, 46000);
  assert.equal(checkout.shipping, 0);
  assert.equal(checkout.total, 446000);

  const items = JSON.parse(checkout.itemsJson);
  assert.equal(items.length, 2);
  const { totalGstPaise, breakdown } = summarizeOrderGst(items);
  assert.equal(totalGstPaise, 46000);
  assert.deepEqual(breakdown, [
    { rate: 5, taxableAmount: 200000, gstAmount: 10000 },
    { rate: 18, taxableAmount: 200000, gstAmount: 36000 },
  ]);
});

test('createInvoice validates multi-GST delivered orders and produces a single-page PDF', async () => {
  const order = {
    orderNumber: 1055,
    receipt: 'SK-1055',
    status: 'paid',
    fulfillmentStatus: 'Delivered',
    razorpayPaymentId: 'pay_TESTGST123',
    paidAt: '2026-12-04T10:00:00Z',
    currency: 'INR',
    customerName: 'Arijit Roy',
    phone: '9876543210',
    address: '12 College Street, Kolkata, West Bengal',
    pincode: '700073',
    items: [
      { title: 'Cotton Kurta', variant: 'L', color: 'Blue', qty: 2, unitAmount: 100000, gstPercent: 5, gstAmount: 10000 },
      { title: 'Bluetooth Speaker', qty: 1, unitAmount: 200000, gstPercent: 18, gstAmount: 36000 },
      { title: 'USB-C Cable', qty: 2, unitAmount: 25000, gstPercent: 18, gstAmount: 9000 },
      { title: 'Phone Stand', qty: 1, unitAmount: 15000, gstPercent: 12, gstAmount: 1800 },
    ],
    subtotal: 465000,
    shipping: 0,
    total: 521800,
    paymentMode: 'live',
  };

  assert.doesNotThrow(() => validateInvoiceOrder(order));
  const pdfBuffer = await createInvoice(order);
  assert.equal(pdfBuffer.subarray(0, 5).toString(), '%PDF-');

  // Verify the formatted invoice stays on 1 single page for multi-item order
  const pdfText = pdfBuffer.toString('latin1');
  const pageMatches = pdfText.match(/\/Type\s*\/Page\b(?!s)/g) || [];
  assert.equal(pageMatches.length, 1);
});
