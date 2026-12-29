import { NextResponse } from 'next/server';
import { prisma } from '../../../../../lib/prisma';
import { hashPassword, isValidPhone, normalizePhone } from '../../../../../lib/customer-auth.mjs';
import { createCustomerSession } from '../../../../../lib/customer-session.mjs';
import { getStoredCoinsSettings } from '../../../../../lib/coins.mjs';
import { enqueueCustomerSync, scheduleStrataSyncFlush } from '../../../../../lib/strata-sync.mjs';

export async function POST(request) {
  try {
    const body = await request.json();
    const { name, email, address, password, confirmPassword, state, pincode } = body;
    const rawPhone = body.phone;

    const phone = normalizePhone(rawPhone);
    if (!phone || !isValidPhone(phone)) {
      return NextResponse.json({ success: false, message: 'Please enter a valid 10-digit mobile number.' }, { status: 400 });
    }

    if (typeof password !== 'string' || password.length < 6) {
      return NextResponse.json({ success: false, message: 'Password must be at least 6 characters long.' }, { status: 400 });
    }

    if (confirmPassword !== undefined && confirmPassword !== password) {
      return NextResponse.json({ success: false, message: 'Passwords do not match. Please ensure both passwords match.' }, { status: 400 });
    }

    const cleanPincode = typeof pincode === 'string' ? pincode.trim() : '';
    if (!/^[1-9][0-9]{5}$/.test(cleanPincode)) {
      return NextResponse.json({ success: false, message: 'Please enter a valid 6-digit delivery pincode.' }, { status: 400 });
    }

    const cleanState = typeof state === 'string' ? state.trim() : '';
    if (!cleanState || cleanState.length < 2) {
      return NextResponse.json({ success: false, message: 'Please select your state.' }, { status: 400 });
    }

    const cleanName = typeof name === 'string' ? name.trim().slice(0, 100) : '';
    const cleanEmail = typeof email === 'string' ? email.trim().slice(0, 150) : '';
    const cleanAddress = typeof address === 'string' ? address.trim().slice(0, 1000) : '';

    // Check if phone already registered
    const existing = await prisma.customer.findUnique({
      where: { phone }
    });

    if (existing) {
      return NextResponse.json({
        success: false,
        message: 'An account with this phone number already exists. Please log in.'
      }, { status: 409 });
    }

    const passwordHash = hashPassword(password);
    const customer = await prisma.$transaction(async (tx) => {
      const created = await tx.customer.create({
        data: {
          phone,
          passwordHash,
          name: cleanName || null,
          email: cleanEmail || null,
          address: cleanAddress || null,
          state: cleanState,
          pincode: cleanPincode,
          lastLoginAt: new Date(),
          lastActiveAt: new Date(),
        }
      });
      await enqueueCustomerSync(tx, created);
      return created;
    });
    scheduleStrataSyncFlush();

    const token = await createCustomerSession({
      id: customer.id,
      phone: customer.phone,
      name: customer.name || '',
      state: customer.state || '',
      pincode: customer.pincode || '',
    });

    const coinsSettings = await getStoredCoinsSettings(prisma);

    const response = NextResponse.json({
      success: true,
      message: 'Account created successfully!',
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
      }
    }, { status: 201 });

    response.cookies.set({
      name: 'customer_token',
      value: token,
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      path: '/',
      maxAge: 30 * 24 * 60 * 60, // 30 days
    });

    return response;
  } catch (error) {
    console.error('Customer signup error:', error);
    return NextResponse.json({ success: false, message: 'An error occurred during sign up. Please try again.' }, { status: 500 });
  }
}
