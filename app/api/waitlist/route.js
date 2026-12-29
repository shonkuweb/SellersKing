import { NextResponse } from 'next/server';
import { randomUUID } from 'node:crypto';
import { prisma } from '../../../lib/prisma';
import { isAdminRequest } from '../../../lib/admin-session.mjs';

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
      const next = [
        {
          id: randomUUID(),
          name,
          email,
          createdAt: new Date().toISOString(),
        },
        ...existing,
      ].slice(0, 5000);

      await prisma.settings.upsert({
        where: { key: WAITLIST_SETTINGS_KEY },
        update: { value: JSON.stringify(next) },
        create: { key: WAITLIST_SETTINGS_KEY, value: JSON.stringify(next) },
      });
    }

    return NextResponse.json({
      success: true,
      alreadyRegistered: alreadyExists,
      message: 'You will receive an email from the SellersKing team with the app download link to be an early user in a few hours.',
    });
  } catch (error) {
    console.error('Waitlist signup error:', error);
    return NextResponse.json(
      { success: false, message: 'Unable to save your request right now. Please try again.' },
      { status: 500 }
    );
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
