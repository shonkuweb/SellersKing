import { prisma as defaultPrisma } from './prisma.js';
import {
  enqueueCustomerSync,
  enqueueOrderSync,
  enqueueProductStockSync,
  flushStrataOutbox,
  getStrataConfig,
} from './strata-sync.mjs';

export async function runStrataBackfill({
  prisma = defaultPrisma,
  types = ['stock', 'order', 'customer'],
  batchSize = 50,
  deliver = false,
  fetchImpl = fetch,
  config = getStrataConfig(),
} = {}) {
  const summary = {
    stock: { scanned: 0, enqueued: 0, skippedUnchanged: 0 },
    order: { scanned: 0, enqueued: 0, skippedUnchanged: 0 },
    customer: { scanned: 0, enqueued: 0, skippedUnchanged: 0 },
    delivery: null,
  };

  if (types.includes('stock')) {
    let cursor = null;
    while (true) {
      const products = await prisma.product.findMany({
        take: batchSize,
        ...(cursor ? { skip: 1, cursor: { id: cursor } } : {}),
        orderBy: { id: 'asc' },
      });
      if (products.length === 0) break;
      cursor = products[products.length - 1].id;

      await prisma.$transaction(async (tx) => {
        for (const p of products) {
          const current = await tx.product.findUnique({ where: { id: p.id } });
          if (!current) continue;
          summary.stock.scanned++;
          const results = await enqueueProductStockSync(tx, current);
          for (const r of results) {
            if (r.enqueued) summary.stock.enqueued++;
            else summary.stock.skippedUnchanged++;
          }
        }
      });
    }
  }

  if (types.includes('order')) {
    let cursor = null;
    while (true) {
      const orders = await prisma.order.findMany({
        take: batchSize,
        ...(cursor ? { skip: 1, cursor: { id: cursor } } : {}),
        orderBy: { id: 'asc' },
      });
      if (orders.length === 0) break;
      cursor = orders[orders.length - 1].id;

      await prisma.$transaction(async (tx) => {
        for (const o of orders) {
          const current = await tx.order.findUnique({ where: { id: o.id } });
          if (!current) continue;
          summary.order.scanned++;
          const r = await enqueueOrderSync(tx, current);
          if (r.enqueued) summary.order.enqueued++;
          else summary.order.skippedUnchanged++;
        }
      });
    }
  }

  if (types.includes('customer')) {
    let cursor = null;
    while (true) {
      const customers = await prisma.customer.findMany({
        take: batchSize,
        ...(cursor ? { skip: 1, cursor: { id: cursor } } : {}),
        orderBy: { id: 'asc' },
        select: { id: true, createdAt: true },
      });
      if (customers.length === 0) break;
      cursor = customers[customers.length - 1].id;

      await prisma.$transaction(async (tx) => {
        for (const c of customers) {
          const current = await tx.customer.findUnique({
            where: { id: c.id },
            select: { id: true, createdAt: true },
          });
          if (!current) continue;
          summary.customer.scanned++;
          const r = await enqueueCustomerSync(tx, current);
          if (r.enqueued) summary.customer.enqueued++;
          else summary.customer.skippedUnchanged++;
        }
      });
    }
  }

  if (deliver) {
    let totalSent = 0;
    let totalRetried = 0;
    let totalQuarantined = 0;
    let pausedAuth = false;
    while (true) {
      const batch = await flushStrataOutbox({ prisma, config, fetchImpl, batchSize });
      if (batch.skipped) {
        summary.delivery = batch;
        break;
      }
      totalSent += batch.sent;
      totalRetried += batch.retried;
      totalQuarantined += batch.quarantined;
      if (batch.pausedAuth) {
        pausedAuth = true;
        break;
      }
      if (batch.sent === 0 && batch.quarantined === 0) break;
    }
    if (!summary.delivery) {
      summary.delivery = {
        skipped: false,
        sent: totalSent,
        retried: totalRetried,
        quarantined: totalQuarantined,
        pausedAuth,
      };
    }
  }

  return summary;
}
