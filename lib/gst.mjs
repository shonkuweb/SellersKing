export function normalizeGstPercent(value) {
  if (value === undefined || value === null || value === '') return 0;
  const num = Number(value);
  if (!Number.isFinite(num) || num < 0) return 0;
  if (num > 100) return 100;
  return Math.round(num * 100) / 100;
}

export function lineGstPaise(unitAmountPaise, qty, gstPercent) {
  const unit = Number(unitAmountPaise) || 0;
  const count = Number(qty) || 0;
  const rate = normalizeGstPercent(gstPercent);
  if (unit <= 0 || count <= 0 || rate <= 0) return 0;
  return Math.round((unit * count * rate) / 100);
}

export function summarizeOrderGst(items = []) {
  let subtotalPaise = 0;
  let totalGstPaise = 0;
  const byRate = new Map();

  for (const item of items) {
    if (!item || typeof item !== 'object') continue;
    const qty = Number(item.qty) || 0;
    const unitAmount = Number.isSafeInteger(item.unitAmount)
      ? item.unitAmount
      : Math.round((Number(item.price) || 0) * 100);
    const rate = normalizeGstPercent(item.gstPercent);
    const lineBase = unitAmount * qty;
    const lineGst = Number.isSafeInteger(item.gstAmount)
      ? item.gstAmount
      : lineGstPaise(unitAmount, qty, rate);

    subtotalPaise += lineBase;
    totalGstPaise += lineGst;

    if (rate > 0 || lineGst > 0) {
      const existing = byRate.get(rate) || { rate, taxableAmount: 0, gstAmount: 0 };
      existing.taxableAmount += lineBase;
      existing.gstAmount += lineGst;
      byRate.set(rate, existing);
    }
  }

  const breakdown = [...byRate.values()].sort((a, b) => a.rate - b.rate);
  return { subtotalPaise, totalGstPaise, breakdown };
}
