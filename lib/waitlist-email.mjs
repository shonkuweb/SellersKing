const DEFAULT_FROM_EMAIL = 'SellersKing <hello@sellersking.in>';
const DEFAULT_INVITE_URL = 'https://play.google.com/apps/internaltest/4701657358669788692';
const DEFAULT_REPLY_TO = 'sellersking20@gmail.com';

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function getWaitlistEmailConfig(env = process.env) {
  const apiKey = typeof env.RESEND_API_KEY === 'string' ? env.RESEND_API_KEY.trim() : '';
  const from = typeof env.RESEND_FROM_EMAIL === 'string' && env.RESEND_FROM_EMAIL.trim()
    ? env.RESEND_FROM_EMAIL.trim()
    : DEFAULT_FROM_EMAIL;
  const inviteUrl = typeof env.WAITLIST_INVITE_URL === 'string' && env.WAITLIST_INVITE_URL.trim()
    ? env.WAITLIST_INVITE_URL.trim()
    : DEFAULT_INVITE_URL;
  return {
    enabled: Boolean(apiKey),
    apiKey,
    from,
    inviteUrl,
    replyTo: DEFAULT_REPLY_TO,
  };
}

export function buildWaitlistInviteEmail({ name, inviteUrl = DEFAULT_INVITE_URL }) {
  const cleanName = String(name || '').trim() || 'there';
  const safeName = escapeHtml(cleanName);
  const safeUrl = escapeHtml(inviteUrl);
  const subject = "You're Invited: Early Access to the SellersKing Android App";

  const text = [
    `Hi ${cleanName},`,
    '',
    'Thank you for joining SellersKing as one of our early users! Our Android app is now ready for early access.',
    '',
    'How to download the SellersKing app from Google Play:',
    `1. Open this invite link on your Android phone with your registered Google account: ${inviteUrl}`,
    '2. Tap "Become a tester".',
    '3. Tap "Download it on Google Play" to install SellersKing.',
    '',
    'If you have any feedback or questions, simply reply to this email or write to sellersking20@gmail.com.',
    '',
    'Warm regards,',
    'The SellersKing Team',
    'https://sellersking.in',
  ].join('\n');

  const html = `
  <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; color: #0f172a; max-width: 560px; margin: 0 auto; padding: 24px; line-height: 1.6;">
    <h2 style="margin: 0 0 12px; color: #0f172a;">Welcome to SellersKing Early Access</h2>
    <p>Hi ${safeName},</p>
    <p>Thank you for joining <strong>SellersKing</strong> as one of our early users! Our Android app is now ready, and we'd love for you to try it out.</p>
    <div style="background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 12px; padding: 16px; margin: 20px 0;">
      <p style="margin: 0 0 10px; font-weight: 700;">How to download on Google Play:</p>
      <ol style="margin: 0; padding-left: 20px;">
        <li>Open the invite link below on your Android phone using the Gmail account you registered with us.</li>
        <li>Tap <strong>Become a tester</strong>.</li>
        <li>Tap <strong>Download it on Google Play</strong> to install <strong>SellersKing</strong>.</li>
      </ol>
      <p style="margin: 16px 0 4px;">
        <a href="${safeUrl}" style="display: inline-block; background: #2563eb; color: #ffffff; text-decoration: none; font-weight: 700; padding: 12px 20px; border-radius: 8px;">Download SellersKing App</a>
      </p>
    </div>
    <p style="font-size: 13px; color: #475569;">Direct link: <a href="${safeUrl}" style="color: #2563eb;">${safeUrl}</a></p>
    <p>Have feedback or need help? Just reply to this email or contact <a href="mailto:sellersking20@gmail.com" style="color: #2563eb;">sellersking20@gmail.com</a>.</p>
    <p style="margin-top: 24px;">Warm regards,<br/><strong>The SellersKing Team</strong><br/><a href="https://sellersking.in" style="color: #2563eb;">https://sellersking.in</a></p>
  </div>`.trim();

  return { subject, text, html };
}

export async function sendWaitlistInviteEmail({
  name,
  email,
  config = getWaitlistEmailConfig(),
  fetchImpl = fetch,
  timeoutMs = 10_000,
}) {
  if (!config.enabled) {
    return { sent: false, skipped: true, reason: 'RESEND_API_KEY is not configured.' };
  }

  const { subject, text, html } = buildWaitlistInviteEmail({ name, inviteUrl: config.inviteUrl });

  try {
    const resp = await fetchImpl('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${config.apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: config.from,
        to: [email],
        reply_to: config.replyTo,
        subject,
        html,
        text,
      }),
      signal: AbortSignal.timeout(timeoutMs),
    });

    const data = await resp.json().catch(() => ({}));
    if (!resp.ok) {
      return {
        sent: false,
        status: resp.status,
        error: data?.message || data?.error || `Resend returned HTTP ${resp.status}`,
      };
    }

    return { sent: true, id: data?.id || null };
  } catch (err) {
    return { sent: false, error: err?.message || 'Failed to reach Resend API.' };
  }
}
