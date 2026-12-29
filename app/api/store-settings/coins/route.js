import { NextResponse } from 'next/server';
import { prisma } from '../../../../lib/prisma';
import { isAdminRequest } from '../../../../lib/admin-session.mjs';
import { COINS_SETTINGS_KEY, defaultCoinsSettings, getStoredCoinsSettings, validateCoinsSettings } from '../../../../lib/coins.mjs';

export const dynamic = 'force-dynamic';

const json = (data, status = 200) => NextResponse.json(data, { status, headers: { 'Cache-Control': 'no-store' } });

export async function GET() {
  try {
    const settings = await getStoredCoinsSettings(prisma);
    return json(settings);
  } catch {
    return json(defaultCoinsSettings);
  }
}

export async function PUT(request) {
  if (!await isAdminRequest(request)) {
    return json({ error: 'Sign in to configure coins settings.' }, 401);
  }

  let settings;
  try {
    settings = validateCoinsSettings(await request.json());
  } catch (error) {
    return json({ error: error.message || 'Invalid coins settings.' }, 400);
  }

  try {
    await prisma.settings.upsert({
      where: { key: COINS_SETTINGS_KEY },
      create: { key: COINS_SETTINGS_KEY, value: JSON.stringify(settings) },
      update: { value: JSON.stringify(settings) },
    });
    return json(settings);
  } catch {
    return json({ error: 'Unable to save coins settings.' }, 500);
  }
}
