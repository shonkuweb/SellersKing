export const COINS_SETTINGS_KEY = 'coins_settings';

export const defaultCoinsSettings = {
  enabled: true,
  coinValueRupees: 1,
};

export function normalizeRewardCoins(value) {
  if (value === null || value === undefined || value === '') return 0;
  const num = Number(value);
  if (!Number.isFinite(num) || num <= 0) return 0;
  return Math.min(1000000, Math.floor(num));
}

export function validateCoinsSettings(input) {
  if (!input || typeof input !== 'object') {
    throw new Error('Invalid coins settings payload.');
  }
  const enabled = input.enabled !== false;
  const rawVal = Number(input.coinValueRupees);
  if (!Number.isFinite(rawVal) || rawVal < 0 || rawVal > 10000) {
    throw new Error('Value of 1 Coin must be between ₹0 and ₹10,000.');
  }
  const coinValueRupees = Math.round(rawVal * 100) / 100;
  return { enabled, coinValueRupees };
}

export async function getStoredCoinsSettings(prisma) {
  try {
    const record = await prisma.settings.findUnique({ where: { key: COINS_SETTINGS_KEY } });
    if (!record?.value) return { ...defaultCoinsSettings };
    const parsed = JSON.parse(record.value);
    return validateCoinsSettings(parsed);
  } catch {
    return { ...defaultCoinsSettings };
  }
}

export function calculateOrderCoins(items) {
  if (!Array.isArray(items)) return 0;
  let total = 0;
  for (const item of items) {
    const qty = Number.isInteger(item?.qty) && item.qty > 0 ? item.qty : 0;
    const perUnit = normalizeRewardCoins(item?.rewardCoins);
    total += perUnit * qty;
  }
  return Math.max(0, Math.floor(total));
}

export function coinsWorthRupees(coins, coinValueRupees) {
  const c = Math.max(0, Number(coins) || 0);
  const v = Math.max(0, Number(coinValueRupees) || 0);
  return Math.round(c * v * 100) / 100;
}
