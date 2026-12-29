import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildWaitlistInviteEmail,
  getWaitlistEmailConfig,
  sendWaitlistInviteEmail,
} from '../lib/waitlist-email.mjs';

test('getWaitlistEmailConfig handles missing and configured Resend settings', () => {
  assert.equal(getWaitlistEmailConfig({}).enabled, false);
  const cfg = getWaitlistEmailConfig({
    RESEND_API_KEY: 're_test_123',
    RESEND_FROM_EMAIL: 'SellersKing <hello@sellersking.in>',
    WAITLIST_INVITE_URL: 'https://play.google.com/apps/internaltest/4701657358669788692',
  });
  assert.equal(cfg.enabled, true);
  assert.equal(cfg.from, 'SellersKing <hello@sellersking.in>');
});

test('buildWaitlistInviteEmail escapes HTML and includes Google Play invite URL', () => {
  const { subject, text, html } = buildWaitlistInviteEmail({
    name: '<script>alert(1)</script>',
    inviteUrl: 'https://play.google.com/apps/internaltest/4701657358669788692',
  });
  assert.match(subject, /SellersKing/);
  assert.match(text, /https:\/\/play\.google\.com\/apps\/internaltest\/4701657358669788692/);
  assert.ok(!html.includes('<script>'));
  assert.ok(html.includes('&lt;script&gt;alert(1)&lt;/script&gt;'));
});

test('sendWaitlistInviteEmail sends expected Resend payload and handles errors safely', async () => {
  const skipped = await sendWaitlistInviteEmail({
    name: 'Test User',
    email: 'test@example.com',
    config: { enabled: false },
  });
  assert.equal(skipped.sent, false);
  assert.equal(skipped.skipped, true);

  let captured = null;
  const ok = await sendWaitlistInviteEmail({
    name: 'Rahul Sen',
    email: 'rahul@example.com',
    config: {
      enabled: true,
      apiKey: 're_mock_key',
      from: 'SellersKing <hello@sellersking.in>',
      inviteUrl: 'https://play.google.com/apps/internaltest/4701657358669788692',
      replyTo: 'sellersking20@gmail.com',
    },
    fetchImpl: async (url, init) => {
      captured = { url, headers: init.headers, body: JSON.parse(init.body) };
      return new Response(JSON.stringify({ id: 'email_123' }), { status: 200 });
    },
  });
  assert.equal(ok.sent, true);
  assert.equal(ok.id, 'email_123');
  assert.equal(captured.url, 'https://api.resend.com/emails');
  assert.equal(captured.headers.Authorization, 'Bearer re_mock_key');
  assert.deepEqual(captured.body.to, ['rahul@example.com']);
  assert.equal(captured.body.reply_to, 'sellersking20@gmail.com');

  const errRes = await sendWaitlistInviteEmail({
    name: 'Rahul Sen',
    email: 'rahul@example.com',
    config: {
      enabled: true,
      apiKey: 're_mock_key',
      from: 'SellersKing <hello@sellersking.in>',
      inviteUrl: 'https://play.google.com/apps/internaltest/4701657358669788692',
      replyTo: 'sellersking20@gmail.com',
    },
    fetchImpl: async () => new Response(JSON.stringify({ message: 'Domain not verified' }), { status: 403 }),
  });
  assert.equal(errRes.sent, false);
  assert.equal(errRes.status, 403);
  assert.equal(errRes.error, 'Domain not verified');
});
