import { NextResponse } from 'next/server';
import { randomUUID } from 'node:crypto';
import { prisma } from '../../../lib/prisma';
import { isAdminRequest } from '../../../lib/admin-session.mjs';
import { sendWaitlistInviteEmail } from '../../../lib/waitlist-email.mjs';

export const dynamic = 'force-dynamic';

const WAITLIST_SETTINGS_KEY = 'app_waitlist_entries';
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

async function readWaitlist() {
  try {
    const row = await prisma.settings.findUnique({ where: { key: WAITLIST_SETTINGS_KEY } });
    if (!row?.value) return [];
    const parsed = JSON.parse(row.value);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export async function GET(request) {
  if (!(await isAdminRequest(request))) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  const entries = await readWaitlist();
  return NextResponse.json({ count: entries.length, entries });
}

export async function POST(request) {
  let body;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ success: false, message: 'Invalid request data.' }, { status: 400 });
  }

  const name = typeof body?.name === 'string' ? body.name.trim() : '';
  const email = typeof body?.email === 'string' ? body.email.trim().toLowerCase() : '';

  if (name.length < 2 || name.length > 100) {
    return NextResponse.json(
      { success: false, message: 'Please enter your full name (2 to 100 characters).' },
      { status: 400 }
    );
  }

  if (!email || email.length > 254 || !EMAIL_REGEX.test(email)) {
    return NextResponse.json(
      { success: false, message: 'Please enter a valid email address.' },
      { status: 400 }
    );
  }

  try {
    const existing = await readWaitlist();
    const alreadyExists = existing.some(item => String(item?.email || '').toLowerCase() === email);

    if (!alreadyExists) {
      const entryId = randomUUID();
      const newEntry = {
        id: entryId,
        name,
        email,
        createdAt: new Date().toISOString(),
        invitedAt: null,
      };
      const next = [newEntry, ...existing].slice(0, 5000);

      await prisma.settings.upsert({
        where: { key: WAITLIST_SETTINGS_KEY },
        update: { value: JSON.stringify(next) },
        create: { key: WAITLIST_SETTINGS_KEY, value: JSON.stringify(next) },
      });

      const emailResult = await sendWaitlistInviteEmail({ name, email });
      if (emailResult.sent) {
        const latest = await readWaitlist();
        const updated = latest.map(item =>
          item?.id === entryId ? { ...item, invitedAt: new Date().toISOString() } : item
        );
        await prisma.settings.upsert({
          where: { key: WAITLIST_SETTINGS_KEY },
          update: { value: JSON.stringify(updated) },
          create: { key: WAITLIST_SETTINGS_KEY, value: JSON.stringify(updated) },
        });
      } else if (!emailResult.skipped) {
        console.warn('Waitlist auto-invite failed:', emailResult.error);
      }
    }

    return NextResponse.json({
      success: true,
      alreadyRegistered: alreadyExists,
      message: 'Check your email! We have sent your SellersKing early access app download link.',
    });
  } catch (error) {
    console.error('Waitlist signup error:', error);
    return NextResponse.json(
      { success: false, message: 'Unable to save your request right now. Please try again.' },
      { status: 500 }
    );
  }
}

export async function PATCH(request) {
  if (!(await isAdminRequest(request))) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  let body = {};
  try {
    body = await request.json();
  } catch {}

  const targetId = typeof body?.id === 'string' ? body.id : null;
  const resend = body?.resend === true;

  try {
    const existing = await readWaitlist();
    const targets = targetId
      ? existing.filter(item => String(item?.id) === targetId)
      : existing.filter(item => resend || !item?.invitedAt);

    if (targetId && targets.length === 0) {
      return NextResponse.json({ error: 'Waitlist entry not found.' }, { status: 404 });
    }

    let sentCount = 0;
    let failedCount = 0;
    let lastError = '';
    const sentIds = new Set();

    for (const item of targets) {
      const res = await sendWaitlistInviteEmail({ name: item.name, email: item.email });
      if (res.sent) {
        sentCount++;
        sentIds.add(item.id);
      } else {
        failedCount++;
        lastError = res.error || res.reason || 'Failed to send email.';
      }
    }

    let next = existing;
    if (sentIds.size > 0) {
      const nowIso = new Date().toISOString();
      next = existing.map(item => (sentIds.has(item.id) ? { ...item, invitedAt: nowIso } : item));
      await prisma.settings.upsert({
        where: { key: WAITLIST_SETTINGS_KEY },
        update: { value: JSON.stringify(next) },
        create: { key: WAITLIST_SETTINGS_KEY, value: JSON.stringify(next) },
      });
    }

    return NextResponse.json({
      success: failedCount === 0 || sentCount > 0,
      sentCount,
      failedCount,
      error: failedCount > 0 && sentCount === 0 ? lastError : undefined,
      entries: next,
    });
  } catch (error) {
    console.error('Waitlist invite error:', error);
    return NextResponse.json({ error: 'Unable to send waitlist invites.' }, { status: 500 });
  }
}

export async function DELETE(request) {
  if (!(await isAdminRequest(request))) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const id = new URL(request.url).searchParams.get('id');
  if (!id) {
    return NextResponse.json({ error: 'Entry ID is required.' }, { status: 400 });
  }

  try {
    const existing = await readWaitlist();
    const next = existing.filter(item => String(item?.id) !== String(id));
    if (next.length === existing.length) {
      return NextResponse.json({ error: 'Waitlist entry not found.' }, { status: 404 });
    }
    await prisma.settings.upsert({
      where: { key: WAITLIST_SETTINGS_KEY },
      update: { value: JSON.stringify(next) },
      create: { key: WAITLIST_SETTINGS_KEY, value: JSON.stringify(next) },
    });
    return NextResponse.json({ success: true, count: next.length });
  } catch (error) {
    console.error('Waitlist delete error:', error);
    return NextResponse.json({ error: 'Unable to remove waitlist entry.' }, { status: 500 });
  }
}
