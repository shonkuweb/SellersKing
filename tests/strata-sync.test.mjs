import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import Database from 'better-sqlite3';
import { PrismaClient } from '@prisma/client';
import { PrismaBetterSqlite3 } from '@prisma/adapter-better-sqlite3';
import {
  buildCustomerPayload,
  buildOrderPayload,
  buildStockPayloads,
  enqueueCustomerSync,
  enqueueOrderSync,
  enqueueProductStockSync,
  flushStrataOutbox,
  getStrataConfig,
  pollStrataOrderChanges,
  resolvePublicImageUrl,
  resumePausedStrataOutbox,
  validateStrataSyncUrl,
} from '../lib/strata-sync.mjs';
import { runStrataBackfill } from '../lib/strata-backfill.mjs';

function createIsolatedDb() {
  const dir = mkdtempSync(path.join(tmpdir(), 'strata-sync-test-'));
  const dbPath = path.join(dir, 'test.db');
  const dbUrl = `file:${dbPath}`;
  const rawDb = new Database(dbPath);
  rawDb.exec(`
    CREATE TABLE IF NOT EXISTS "Settings" ("key" TEXT NOT NULL PRIMARY KEY, "value" TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS "Product" ("id" TEXT NOT NULL PRIMARY KEY, "slug" TEXT NOT NULL UNIQUE, "title" TEXT NOT NULL, "price" TEXT NOT NULL, "description" TEXT, "image" TEXT, "type" TEXT, "rating" REAL NOT NULL DEFAULT 0, "reviews" INTEGER NOT NULL DEFAULT 0, "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP, "updatedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP);
  `);
  rawDb.close();
  execFileSync('node', ['scripts/initialize-categories.cjs'], {
    cwd: process.cwd(),
    env: { ...process.env, DATABASE_URL: dbUrl },
  });
  const adapter = new PrismaBetterSqlite3({ url: dbUrl });
  const prisma = new PrismaClient({ adapter });
  return {
    prisma,
    cleanup: async () => {
      await prisma.$disconnect();
      rmSync(dir, { recursive: true, force: true });
    },
  };
}

function startMockStrataServer(handler) {
  return new Promise((resolve) => {
    const server = http.createServer(async (req, res) => {
      const chunks = [];
      for await (const chunk of req) chunks.push(chunk);
      const rawBody = Buffer.concat(chunks).toString('utf8');
      let json = null;
      try {
        json = JSON.parse(rawBody);
      } catch {}
      await handler(req, res, json, rawBody);
    });
    server.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      resolve({
        url: `http://127.0.0.1:${addr.port}/api/v1/sync`,
        close: () => new Promise((r) => server.close(r)),
      });
    });
  });
}

test('validateStrataSyncUrl enforces HTTPS except loopback and /api/v1/sync path', () => {
  assert.equal(validateStrataSyncUrl('https://erp.example.com/api/v1/sync').valid, true);
  assert.equal(validateStrataSyncUrl('http://127.0.0.1:4000/api/v1/sync').valid, true);
  assert.equal(validateStrataSyncUrl('http://localhost:4000/api/v1/sync').valid, true);
  assert.equal(validateStrataSyncUrl('http://erp.example.com/api/v1/sync').valid, false);
  assert.equal(validateStrataSyncUrl('https://erp.example.com/wrong/path').valid, false);
  assert.equal(getStrataConfig({ STRATA_SYNC_URL: '', STRATA_STORE_KEY: '' }).enabled, false);
});

test('wire format builders produce exact spec-compliant fields, imageUrl, allowedStatuses, and omit guest customerId', () => {
  assert.equal(resolvePublicImageUrl('/images/pot.jpg', 'https://sellersking.in'), 'https://sellersking.in/images/pot.jpg');
  assert.equal(resolvePublicImageUrl('https://user:pass@cdn.example.com/a.jpg'), 'https://cdn.example.com/a.jpg');
  assert.equal(resolvePublicImageUrl('data:image/png;base64,AAAA'), null);

  const stock = buildStockPayloads({
    id: 'prod-1',
    slug: 'blue-tee',
    title: 'Blue Tee',
    image: '/images/blue-tee.jpg',
    inStock: true,
    isPublished: true,
    adeniumOptions: JSON.stringify({
      M: { price: '499', inStock: true, image: 'https://cdn.example.com/m.jpg' },
      L: { price: '599', inStock: false },
    }),
  }, { siteBaseUrl: 'https://sellersking.in' });
  assert.equal(stock.length, 2);
  assert.deepEqual(Object.keys(stock[0].data).sort(), ['imageUrl', 'location', 'name', 'quantity', 'sku']);
  assert.equal(stock[0].data.imageUrl, 'https://cdn.example.com/m.jpg');
  assert.equal(stock[1].data.imageUrl, 'https://sellersking.in/images/blue-tee.jpg');
  assert.equal(stock[0].data.quantity, 1);
  assert.equal(stock[1].data.quantity, 0);

  const guestOrder = buildOrderPayload({
    id: 'ord-1',
    createdAt: new Date('2026-12-18T09:00:00.000Z'),
    status: 'paid',
    fulfillmentStatus: 'New',
    currency: 'INR',
    total: 199900,
    itemsJson: JSON.stringify([{ slug: 'blue-tee', variant: 'M', qty: 2, unitAmount: 99950 }]),
  });
  assert.equal('customerId' in guestOrder.data, false);
  assert.equal(guestOrder.data.totalMinor, 199900);
  assert.equal(guestOrder.data.items[0].unitMinor, 99950);
  assert.deepEqual(guestOrder.data.allowedStatuses, ['confirmed', 'selection', 'packaging', 'dispatched', 'delivered']);
  assert.match(guestOrder.data.createdAt, /Z$/);

  const deliveredOrder = buildOrderPayload({
    id: 'ord-2',
    createdAt: new Date('2026-12-18T09:00:00.000Z'),
    status: 'paid',
    fulfillmentStatus: 'Delivered',
    currency: 'INR',
    total: 199900,
    itemsJson: JSON.stringify([{ slug: 'blue-tee', qty: 1, unitAmount: 199900 }]),
  });
  assert.deepEqual(deliveredOrder.data.allowedStatuses, []);

  const cust = buildCustomerPayload({
    id: 'cust-1',
    createdAt: new Date('2026-12-18T08:55:00.000Z'),
  });
  assert.deepEqual(Object.keys(cust.data), ['createdAt']);
});

test('transactional rollback prevents orphaned outbox or sync state rows', async () => {
  const { prisma, cleanup } = createIsolatedDb();
  try {
    await assert.rejects(
      prisma.$transaction(async (tx) => {
        const cust = await tx.customer.create({
          data: {
            id: 'cust-rb-1',
            phone: '9876543210',
            passwordHash: 'salt:hash',
            name: 'Rollback Test',
          },
        });
        await enqueueCustomerSync(tx, cust);
        throw new Error('Simulated DB failure after enqueue');
      })
    );

    const outboxCount = await prisma.strataOutbox.count();
    const stateCount = await prisma.strataSyncState.count();
    assert.equal(outboxCount, 0);
    assert.equal(stateCount, 0);
  } finally {
    await cleanup();
  }
});

test('signup, stock change, order lifecycle, duplicate prevention, retries, 401 pause & recovery, and backfill', async () => {
  const { prisma, cleanup } = createIsolatedDb();
  const received = [];
  let mode = 'ok';
  const expectedKey = 'test-store-key-123';

  const mockServer = await startMockStrataServer((req, res, json) => {
    assert.equal(req.headers['content-type'], 'application/json');
    assert.equal(req.headers.cookie, undefined);
    assert.equal(req.headers.origin, undefined);

    if (req.headers.authorization !== `Bearer ${expectedKey}`) {
      res.writeHead(401, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'unauthorized' }));
      return;
    }
    if (mode === '503') {
      res.writeHead(503, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'erp offline' }));
      return;
    }
    if (mode === '400') {
      res.writeHead(400, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'bad payload' }));
      return;
    }

    // Simulate idempotent/stale version check like Strata ERP
    const existingMax = received
      .filter((r) => r.type === json.type && r.id === json.id)
      .reduce((max, r) => Math.max(max, r.version), 0);

    if (json.version <= existingMax) {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ applied: false }));
      return;
    }

    received.push(json);
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ applied: true }));
  });

  try {
    const validCfg = { enabled: true, url: mockServer.url, storeKey: expectedKey };

    // 1. Customer signup
    const customer = await prisma.$transaction(async (tx) => {
      const c = await tx.customer.create({
        data: {
          id: 'cust-100',
          phone: '9830012345',
          passwordHash: 'salt:hash',
          name: 'Amit Das',
        },
      });
      await enqueueCustomerSync(tx, c);
      return c;
    });

    // 2. Product create -> stock v1, duplicate no-op, update out-of-stock -> stock v2
    const product = await prisma.$transaction(async (tx) => {
      const p = await tx.product.create({
        data: {
          id: 'prod-100',
          slug: 'ceramic-pot',
          title: 'Ceramic Pot',
          price: '499',
          inStock: true,
          isPublished: true,
        },
      });
      await enqueueProductStockSync(tx, p);
      // Duplicate identical enqueue must not bump version
      const dup = await enqueueProductStockSync(tx, p);
      assert.equal(dup[0].enqueued, false);
      assert.equal(dup[0].version, 1);
      return p;
    });

    await prisma.$transaction(async (tx) => {
      const updated = await tx.product.update({
        where: { id: product.id },
        data: { inStock: false },
      });
      const res = await enqueueProductStockSync(tx, updated);
      assert.equal(res[0].version, 2);
    });

    // 3. Order creation -> paid -> dispatched -> cancelled
    const order = await prisma.$transaction(async (tx) => {
      const o = await tx.order.create({
        data: {
          id: 'ord-100',
          orderNumber: 1001,
          receipt: 'SK-1001',
          checkoutTokenHash: 'tok-hash-100',
          requestHash: 'req-hash-100',
          status: 'pending',
          fulfillmentStatus: 'New',
          customerName: 'Amit Das',
          phone: customer.phone,
          address: '123 Park St, Kolkata',
          pincode: '700016',
          itemsJson: JSON.stringify([{ slug: 'ceramic-pot', qty: 2, unitAmount: 49900 }]),
          subtotal: 99800,
          shipping: 4000,
          total: 103800,
          currency: 'INR',
          paymentMode: 'test',
        },
      });
      await enqueueOrderSync(tx, o);
      return o;
    });

    await prisma.$transaction(async (tx) => {
      const paid = await tx.order.update({
        where: { id: order.id },
        data: { status: 'paid', razorpayPaymentId: 'pay_100', paidAt: new Date() },
      });
      await enqueueOrderSync(tx, paid);
    });

    await prisma.$transaction(async (tx) => {
      const dispatched = await tx.order.update({
        where: { id: order.id },
        data: { fulfillmentStatus: 'Dispatched' },
      });
      await enqueueOrderSync(tx, dispatched);
    });

    await prisma.$transaction(async (tx) => {
      await enqueueOrderSync(tx, order, { statusOverride: 'cancelled' });
    });

    // 4. Test 503 offline retry & backoff, then recovery
    mode = '503';
    const failPass = await flushStrataOutbox({ prisma, config: validCfg, randomFn: () => 0 });
    assert.equal(failPass.sent, 0);
    assert.ok(failPass.retried > 0);

    // Force nextRetryAt to now to simulate backoff elapsed, bring ERP online
    await prisma.strataOutbox.updateMany({ data: { nextRetryAt: new Date(Date.now() - 1000) } });
    mode = 'ok';

    // Flush all pending batches in strict version order
    let pass;
    do {
      pass = await flushStrataOutbox({ prisma, config: validCfg });
    } while (pass.sent > 0);

    const custEvents = received.filter((r) => r.type === 'customer' && r.id === 'customer-cust-100');
    assert.equal(custEvents.length, 1);
    assert.equal(custEvents[0].version, 1);

    const stockEvents = received.filter((r) => r.type === 'stock' && r.id === 'product-prod-100:main');
    assert.deepEqual(stockEvents.map((e) => [e.version, e.data.quantity]), [[1, 1], [2, 0]]);

    const orderEvents = received.filter((r) => r.type === 'order' && r.id === 'order-ord-100');
    assert.deepEqual(orderEvents.map((e) => [e.version, e.data.status]), [
      [1, 'pending'],
      [2, 'paid'],
      [3, 'dispatched'],
      [4, 'cancelled'],
    ]);
    assert.equal(orderEvents[0].data.customerId, 'customer-cust-100');

    // 5. Test 401 pause & recovery
    await prisma.$transaction(async (tx) => {
      const p2 = await tx.product.update({ where: { id: product.id }, data: { inStock: true } });
      await enqueueProductStockSync(tx, p2);
    });
    const badCfg = { enabled: true, url: mockServer.url, storeKey: 'wrong-key' };
    const authFail = await flushStrataOutbox({ prisma, config: badCfg });
    assert.equal(authFail.pausedAuth, true);
    assert.equal(await prisma.strataOutbox.count({ where: { status: 'paused_auth' } }), 1);

    const resumed = await resumePausedStrataOutbox(prisma);
    assert.equal(resumed, 1);
    const recovered = await flushStrataOutbox({ prisma, config: validCfg });
    assert.equal(recovered.sent, 1);

    // 6. Test permanent 400 quarantine
    await prisma.$transaction(async (tx) => {
      const p3 = await tx.product.update({ where: { id: product.id }, data: { inStock: false } });
      await enqueueProductStockSync(tx, p3);
    });
    mode = '400';
    const qPass = await flushStrataOutbox({ prisma, config: validCfg });
    assert.equal(qPass.quarantined, 1);
    assert.equal(await prisma.strataOutbox.count({ where: { status: 'quarantined' } }), 1);

    // 7. Test backfill skips unchanged records and reconciles new/existing records safely
    mode = 'ok';
    const backfill = await runStrataBackfill({ prisma, deliver: true, config: validCfg });
    assert.ok(backfill.customer.scanned >= 1);
    assert.ok(backfill.customer.skippedUnchanged >= 1);
    assert.equal(backfill.stock.scanned, 1);
    assert.equal(backfill.stock.skippedUnchanged, 1);
  } finally {
    await mockServer.close();
    await cleanup();
  }
});

test('image changes resync even when quantity unchanged, and two-way order status sync handles apply, duplicate, conflict, and reject', async () => {
  const { prisma, cleanup } = createIsolatedDb();
  const syncedPayloads = [];
  const rejectedCommandIds = [];
  let pendingPollCommands = [];
  const storeKey = 'two-way-test-key';

  const mockServer = await startMockStrataServer((req, res, json) => {
    if (req.headers.authorization !== `Bearer ${storeKey}`) {
      res.writeHead(401, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'unauthorized' }));
      return;
    }

    if (req.url === '/api/v1/order-changes') {
      if (json?.action === 'poll') {
        const out = [...pendingPollCommands];
        pendingPollCommands = [];
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ changes: out }));
        return;
      }
      if (json?.action === 'reject') {
        rejectedCommandIds.push(json.commandId);
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ rejected: true }));
        return;
      }
    }

    if (req.url === '/api/v1/sync') {
      syncedPayloads.push(json);
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ applied: true }));
      return;
    }

    res.writeHead(404);
    res.end();
  });

  try {
    const cfg = { enabled: true, url: mockServer.url, storeKey };

    // 1. Image change with unchanged quantity must increment version and sync new imageUrl
    const prod = await prisma.$transaction(async (tx) => {
      const p = await tx.product.create({
        data: {
          id: 'prod-img-1',
          slug: 'orchid',
          title: 'Orchid',
          price: '799',
          image: 'https://cdn.example.com/orchid-v1.jpg',
          inStock: true,
          isPublished: true,
        },
      });
      await enqueueProductStockSync(tx, p);
      return p;
    });

    await prisma.$transaction(async (tx) => {
      const updated = await tx.product.update({
        where: { id: prod.id },
        data: { image: 'https://cdn.example.com/orchid-v2.jpg' },
      });
      const r = await enqueueProductStockSync(tx, updated);
      assert.equal(r[0].enqueued, true);
      assert.equal(r[0].version, 2);
    });

    // 2. Create a paid order (v1, status='paid', allowedStatuses=['confirmed','selection','packaging','dispatched','delivered'])
    const order = await prisma.$transaction(async (tx) => {
      const o = await tx.order.create({
        data: {
          id: 'ord-2way-1',
          orderNumber: 2001,
          receipt: 'SK-2001',
          checkoutTokenHash: 'tok-2way-1',
          requestHash: 'req-2way-1',
          status: 'paid',
          fulfillmentStatus: 'New',
          customerName: 'Riya Roy',
          phone: '9876543211',
          address: 'Kolkata 700001',
          pincode: '700001',
          itemsJson: JSON.stringify([{ slug: 'orchid', qty: 1, unitAmount: 79900 }]),
          subtotal: 79900,
          shipping: 0,
          total: 79900,
          currency: 'INR',
          paymentMode: 'test',
          paidAt: new Date(),
        },
      });
      await enqueueOrderSync(tx, o);
      return o;
    });

    await flushStrataOutbox({ prisma, config: cfg });

    // 3. ERP sends valid status update -> 'packaging' (v1 -> v2)
    pendingPollCommands = [
      { commandId: 'cmd-1', orderId: `order-${order.id}`, version: 1, status: 'packaging' },
    ];
    const p1 = await pollStrataOrderChanges({ prisma, config: cfg });
    assert.equal(p1.applied, 1);
    const dbAfter1 = await prisma.order.findUnique({ where: { id: order.id } });
    assert.equal(dbAfter1.fulfillmentStatus, 'Packaging');
    const orderSync2 = syncedPayloads.find((p) => p.type === 'order' && p.id === `order-${order.id}` && p.version === 2);
    assert.equal(orderSync2.data.status, 'packaging');
    assert.deepEqual(orderSync2.data.allowedStatuses, ['dispatched', 'delivered']);

    // 4. Duplicate commandId poll must NOT re-apply or increment version
    pendingPollCommands = [
      { commandId: 'cmd-1', orderId: `order-${order.id}`, version: 1, status: 'packaging' },
    ];
    const pDup = await pollStrataOrderChanges({ prisma, config: cfg });
    assert.equal(pDup.duplicates, 1);
    assert.equal(pDup.applied, 0);

    // 5. Concurrent admin edit moves order to Dispatched (v3), then stale ERP command (version: 2) arrives -> conflict, does not overwrite
    await prisma.$transaction(async (tx) => {
      const adm = await tx.order.update({ where: { id: order.id }, data: { fulfillmentStatus: 'Dispatched' } });
      await enqueueOrderSync(tx, adm);
    });
    await flushStrataOutbox({ prisma, config: cfg });

    pendingPollCommands = [
      { commandId: 'cmd-stale', orderId: `order-${order.id}`, version: 2, status: 'selection' },
    ];
    const pConflict = await pollStrataOrderChanges({ prisma, config: cfg });
    assert.equal(pConflict.conflicts, 1);
    const dbAfterConflict = await prisma.order.findUnique({ where: { id: order.id } });
    assert.equal(dbAfterConflict.fulfillmentStatus, 'Dispatched');

    // 6. Disallowed/invalid status (e.g. 'refunded' or backwards 'confirmed') -> permanent reject
    pendingPollCommands = [
      { commandId: 'cmd-bad', orderId: `order-${order.id}`, version: 3, status: 'refunded' },
    ];
    const pReject = await pollStrataOrderChanges({ prisma, config: cfg });
    assert.equal(pReject.rejected, 1);
    assert.deepEqual(rejectedCommandIds, ['cmd-bad']);
  } finally {
    await mockServer.close();
    await cleanup();
  }
});
