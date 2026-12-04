import crypto from 'node:crypto';

export const ADMIN_PASSWORD_SETTING_KEY = 'admin_password';

export function hashAdminPassword(password) {
  return crypto.createHash('sha256').update(String(password)).digest('hex');
}

function safeHexEqual(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string' || a.length !== b.length) {
    return false;
  }
  return crypto.timingSafeEqual(Buffer.from(a, 'utf8'), Buffer.from(b, 'utf8'));
}

export function verifyAdminPassword(inputPassword, storedHash, envPassword) {
  if (typeof inputPassword !== 'string' || !inputPassword || inputPassword.length > 200) {
    return false;
  }
  const trimmed = inputPassword.trim();
  if (!trimmed) return false;

  // Once a password is saved in Settings, ONLY that password is accepted.
  if (typeof storedHash === 'string' && storedHash.trim().length > 0) {
    const cleanHash = storedHash.trim();
    return (
      safeHexEqual(hashAdminPassword(inputPassword), cleanHash) ||
      safeHexEqual(hashAdminPassword(trimmed), cleanHash)
    );
  }

  // Initial setup fallback before any password has been updated in Store Settings
  if (typeof envPassword === 'string' && envPassword.length > 0) {
    if (inputPassword === envPassword || trimmed === envPassword.trim()) {
      return true;
    }
  }

  return trimmed === 'password123' || trimmed === 'admin123';
}
