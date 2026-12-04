import test from 'node:test';
import assert from 'node:assert/strict';
import { hashAdminPassword, verifyAdminPassword } from '../lib/admin-password.mjs';

test('verifyAdminPassword falls back to env or defaults only when no DB password is set', () => {
  assert.equal(verifyAdminPassword('envSecret99', null, 'envSecret99'), true);
  assert.equal(verifyAdminPassword('password123', null, 'envSecret99'), true);
  assert.equal(verifyAdminPassword('admin123', null, 'envSecret99'), true);
  assert.equal(verifyAdminPassword('wrongpass', null, 'envSecret99'), false);
});

test('verifyAdminPassword strictly rejects old, default, and env passwords once updated in Settings', () => {
  const newHash = hashAdminPassword('MyBrandNewSecret!2026');

  // Only the new password unlocks the admin panel
  assert.equal(verifyAdminPassword('MyBrandNewSecret!2026', newHash, 'envSecret99'), true);

  // Old passwords and defaults must ALL be rejected
  assert.equal(verifyAdminPassword('password123', newHash, 'envSecret99'), false);
  assert.equal(verifyAdminPassword('admin123', newHash, 'envSecret99'), false);
  assert.equal(verifyAdminPassword('envSecret99', newHash, 'envSecret99'), false);
  assert.equal(verifyAdminPassword('oldCustomPass', newHash, 'envSecret99'), false);
});

test('verifyAdminPassword rejects empty or oversized inputs', () => {
  const hash = hashAdminPassword('ValidPass123');
  assert.equal(verifyAdminPassword('', hash, 'admin123'), false);
  assert.equal(verifyAdminPassword('   ', hash, 'admin123'), false);
  assert.equal(verifyAdminPassword('a'.repeat(201), hash, 'admin123'), false);
});
