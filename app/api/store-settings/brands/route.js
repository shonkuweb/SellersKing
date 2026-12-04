import { NextResponse } from 'next/server';
import { prisma } from '../../../../lib/prisma';
import { isAdminRequest } from '../../../../lib/admin-session.mjs';
import {
  PRODUCT_BRANDS_SETTINGS_KEY,
  DEFAULT_BRAND_SETTINGS,
  getStoredBrandSettings,
  validateBrandSettings,
} from '../../../../lib/brand-settings.mjs';

export const dynamic = 'force-dynamic';

const json = (data, status = 200) =>
  NextResponse.json(data, { status, headers: { 'Cache-Control': 'no-store' } });

export async function GET() {
  try {
    const settings = await getStoredBrandSettings(prisma);
    return json(settings);
  } catch {
    return json(DEFAULT_BRAND_SETTINGS);
  }
}

export async function PUT(request) {
  if (!(await isAdminRequest(request))) {
    return json({ error: 'Sign in to configure brand names.' }, 401);
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return json({ error: 'Invalid JSON payload.' }, 400);
  }

  const { valid, settings, error } = validateBrandSettings(body);
  if (!valid) {
    return json({ error: error || 'Invalid brand settings.' }, 400);
  }

  try {
    await prisma.settings.upsert({
      where: { key: PRODUCT_BRANDS_SETTINGS_KEY },
      create: { key: PRODUCT_BRANDS_SETTINGS_KEY, value: JSON.stringify(settings) },
      update: { value: JSON.stringify(settings) },
    });
    return json(settings);
  } catch {
    return json({ error: 'Unable to save brand settings.' }, 500);
  }
}
