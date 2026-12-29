import { NextResponse } from 'next/server';
import { getCustomerFromRequest, createCustomerSession } from '../../../../../lib/customer-session.mjs';
import { isValidPhone, normalizePhone } from '../../../../../lib/customer-auth.mjs';
import { prisma } from '../../../../../lib/prisma';
import { getStoredCoinsSettings } from '../../../../../lib/coins.mjs';

export async function GET(request) {
  try {
    const session = await getCustomerFromRequest(request);
    if (!session || !session.id) {
      return NextResponse.json({ authenticated: false, customer: null });
    }

    const customer = await prisma.customer.findUnique({
      where: { id: session.id },
      select: {
        id: true,
        phone: true,
        name: true,
        email: true,
        address: true,
        state: true,
        pincode: true,
        coins: true,
        isBanned: true,
        banReason: true,
        lastActiveAt: true,
        createdAt: true,
      }
    });

    if (!customer) {
      return NextResponse.json({ authenticated: false, customer: null });
    }

    if (customer.isBanned) {
      const response = NextResponse.json({
        authenticated: false,
        banned: true,
        banReason: customer.banReason,
        customer: null,
      });
      response.cookies.delete('customer_token');
      return response;
    }

    // Keep activity timestamp updated periodically (at most once every 60 seconds)
    if (!customer.lastActiveAt || Date.now() - new Date(customer.lastActiveAt).getTime() > 60000) {
      await prisma.customer.update({
        where: { id: customer.id },
        data: { lastActiveAt: new Date() }
      });
    }

    const coinsSettings = await getStoredCoinsSettings(prisma);

    return NextResponse.json({
      authenticated: true,
      customer: {
        id: customer.id,
        phone: customer.phone,
        name: customer.name || '',
        email: customer.email || '',
        address: customer.address || '',
        state: customer.state || '',
        pincode: customer.pincode || '',
        coins: Number(customer.coins) || 0,
        coinValueRupees: coinsSettings.coinValueRupees,
        coinsEnabled: coinsSettings.enabled,
        createdAt: customer.createdAt,
      }
    });
  } catch (error) {
    console.error('Customer me error:', error);
    return NextResponse.json({ authenticated: false, customer: null }, { status: 500 });
  }
}

export async function PATCH(request) {
  try {
    const session = await getCustomerFromRequest(request);
    if (!session || !session.id) {
      return NextResponse.json({ success: false, message: 'Please sign in first.' }, { status: 401 });
    }

    const body = await request.json();
    const existing = await prisma.customer.findUnique({ where: { id: session.id } });
    if (!existing) {
      return NextResponse.json({ success: false, message: 'Account not found.' }, { status: 404 });
    }

    const updateData = {};

    if (body.name !== undefined) {
      updateData.name = typeof body.name === 'string' ? body.name.trim().slice(0, 100) || null : null;
    }
    if (body.email !== undefined) {
      const cleanEmail = typeof body.email === 'string' ? body.email.trim().slice(0, 150) : '';
      if (cleanEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
        return NextResponse.json({ success: false, message: 'Please enter a valid email address.' }, { status: 400 });
      }
      updateData.email = cleanEmail || null;
    }
    if (body.address !== undefined) {
      updateData.address = typeof body.address === 'string' ? body.address.trim().slice(0, 1000) || null : null;
    }
    if (body.pincode !== undefined) {
      const cleanPin = typeof body.pincode === 'string' ? body.pincode.trim() : '';
      if (cleanPin && !/^[1-9][0-9]{5}$/.test(cleanPin)) {
        return NextResponse.json({ success: false, message: 'Please enter a valid 6-digit pincode.' }, { status: 400 });
      }
      updateData.pincode = cleanPin || null;
    }
    if (body.state !== undefined) {
      updateData.state = typeof body.state === 'string' ? body.state.trim().slice(0, 80) || null : null;
    }
    if (body.phone !== undefined) {
      const nextPhone = normalizePhone(String(body.phone || ''));
      if (!isValidPhone(nextPhone)) {
        return NextResponse.json({ success: false, message: 'Please enter a valid 10-digit Indian mobile number.' }, { status: 400 });
      }
      if (nextPhone !== existing.phone) {
        const conflict = await prisma.customer.findUnique({ where: { phone: nextPhone } });
        if (conflict && conflict.id !== existing.id) {
          return NextResponse.json({ success: false, message: 'Another account already uses this mobile number.' }, { status: 409 });
        }
        updateData.phone = nextPhone;
      }
    }

    const updated = await prisma.customer.update({
      where: { id: existing.id },
      data: updateData,
    });

    const token = await createCustomerSession({
      id: updated.id,
      phone: updated.phone,
      name: updated.name || '',
      state: updated.state || '',
      pincode: updated.pincode || '',
    });

    const coinsSettings = await getStoredCoinsSettings(prisma);
    const response = NextResponse.json({
      success: true,
      message: 'Profile updated successfully.',
      customer: {
        id: updated.id,
        phone: updated.phone,
        name: updated.name || '',
        email: updated.email || '',
        address: updated.address || '',
        state: updated.state || '',
        pincode: updated.pincode || '',
        coins: Number(updated.coins) || 0,
        coinValueRupees: coinsSettings.coinValueRupees,
        coinsEnabled: coinsSettings.enabled,
      },
    });

    response.cookies.set({
      name: 'customer_token',
      value: token,
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      path: '/',
      maxAge: 30 * 24 * 60 * 60,
    });

    return response;
  } catch (error) {
    console.error('Customer profile update error:', error);
    return NextResponse.json({ success: false, message: 'Unable to update profile.' }, { status: 500 });
  }
}
