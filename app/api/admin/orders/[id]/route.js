import { prisma } from '../../../../../lib/prisma';
import { isAdminRequest } from '../../../../../lib/admin-session.mjs';
import { orderStages } from '../../../../../lib/order-status.mjs';
import { checkoutBody, checkoutError, checkoutResponse } from '../../../../../lib/checkout-http';
import { enqueueOrderSync, scheduleStrataSyncFlush } from '../../../../../lib/strata-sync.mjs';

export async function PATCH(request, { params }) {
  if (!await isAdminRequest(request)) return checkoutResponse({ error: 'Please sign in again to update orders.' }, 401);
  try {
    const { id } = await params;
    const { fulfillmentStatus } = await checkoutBody(request);
    if (!orderStages.some(stage => stage.key === fulfillmentStatus)) return checkoutResponse({ error: 'Choose a valid fulfilment stage.' }, 400);
    const updated = await prisma.$transaction(async (tx) => {
      const result = await tx.order.updateMany({ where: { id, status: 'paid' }, data: { fulfillmentStatus } });
      if (!result.count) return null;
      const order = await tx.order.findUnique({ where: { id } });
      if (order) await enqueueOrderSync(tx, order);
      return order;
    });
    if (!updated) return checkoutResponse({ error: 'Paid order not found.' }, 404);
    scheduleStrataSyncFlush();
    return checkoutResponse({ fulfillmentStatus });
  } catch (error) { return checkoutError(error); }
}

export async function DELETE(request, { params }) {
  if (!await isAdminRequest(request)) return checkoutResponse({ error: 'Please sign in again to delete orders.' }, 401);
  try {
    const { id } = await params;
    const deleted = await prisma.$transaction(async (tx) => {
      const order = await tx.order.findUnique({ where: { id } });
      if (!order) return null;
      await tx.order.delete({ where: { id } });
      await enqueueOrderSync(tx, order, { statusOverride: 'cancelled' });
      return order;
    });
    if (!deleted) return checkoutResponse({ error: 'Order not found.' }, 404);
    scheduleStrataSyncFlush();
    return checkoutResponse({ success: true, id });
  } catch (error) { return checkoutError(error); }
}
