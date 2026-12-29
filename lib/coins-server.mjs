import { normalizePhone } from './customer-auth.mjs';

export async function creditOrderCoins(tx, order) {
  if (!order || order.status !== 'paid' || order.coinsCredited || !(Number(order.coinsEarned) > 0)) {
    return 0;
  }
  const claimed = await tx.order.updateMany({
    where: { id: order.id, status: 'paid', coinsCredited: false },
    data: { coinsCredited: true },
  });
  if (claimed.count !== 1) return 0;

  const cleanPhone = normalizePhone(String(order.phone || ''));
  if (!cleanPhone) return 0;
  await tx.customer.updateMany({
    where: { phone: cleanPhone },
    data: { coins: { increment: Number(order.coinsEarned) } },
  });
  return Number(order.coinsEarned);
}
