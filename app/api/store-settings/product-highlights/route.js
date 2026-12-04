import { NextResponse } from 'next/server';
import { prisma } from '../../../../lib/prisma';
import { isAdminRequest } from '../../../../lib/admin-session.mjs';
import {
  PRODUCT_HIGHLIGHTS_SETTINGS_KEY,
  DEFAULT_PRODUCT_HIGHLIGHTS,
  getStoredProductHighlights,
  validateProductHighlights,
} from '../../../../lib/product-highlights.mjs';

export const dynamic = 'force-dynamic';

const json = (data, status = 200) =>
  NextResponse.json(data, { status, headers: { 'Cache-Control': 'no-store' } });

export async function GET() {
  try {
    const settings = await getStoredProductHighlights(prisma);
    return json(settings);
  } catch {
    return json(DEFAULT_PRODUCT_HIGHLIGHTS);
  }
}

export async function PUT(request) {
  if (!(await isAdminRequest(request))) {
    return json({ error: 'Sign in to configure product highlight dropdown options.' }, 401);
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return json({ error: 'Invalid JSON payload.' }, 400);
  }

  const { valid, settings, error } = validateProductHighlights(body);
  if (!valid) {
    return json({ error: error || 'Invalid product highlight options.' }, 400);
  }

  try {
    await prisma.settings.upsert({
      where: { key: PRODUCT_HIGHLIGHTS_SETTINGS_KEY },
      create: { key: PRODUCT_HIGHLIGHTS_SETTINGS_KEY, value: JSON.stringify(settings) },
      update: { value: JSON.stringify(settings) },
    });
    return json(settings);
  } catch {
    return json({ error: 'Unable to save product highlight options.' }, 500);
  }
}
