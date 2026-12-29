import { NextResponse } from 'next/server';
import { getCustomerFromRequest } from '../../../../../lib/customer-session.mjs';
import { hashPassword, verifyPassword } from '../../../../../lib/customer-auth.mjs';
import { prisma } from '../../../../../lib/prisma';

export async function POST(request) {
  try {
    const session = await getCustomerFromRequest(request);
    if (!session || !session.id) {
      return NextResponse.json({ success: false, message: 'Please sign in first.' }, { status: 401 });
    }

    const body = await request.json();
    const { currentPassword, newPassword, confirmPassword } = body || {};

    if (typeof currentPassword !== 'string' || !currentPassword) {
      return NextResponse.json({ success: false, message: 'Please enter your current password.' }, { status: 400 });
    }
    if (typeof newPassword !== 'string' || newPassword.length < 6) {
      return NextResponse.json({ success: false, message: 'New password must be at least 6 characters long.' }, { status: 400 });
    }
    if (confirmPassword !== undefined && confirmPassword !== newPassword) {
      return NextResponse.json({ success: false, message: 'New passwords do not match.' }, { status: 400 });
    }

    const customer = await prisma.customer.findUnique({ where: { id: session.id } });
    if (!customer) {
      return NextResponse.json({ success: false, message: 'Account not found.' }, { status: 404 });
    }

    if (!verifyPassword(currentPassword, customer.passwordHash)) {
      return NextResponse.json({ success: false, message: 'Current password is incorrect.' }, { status: 401 });
    }

    await prisma.customer.update({
      where: { id: customer.id },
      data: { passwordHash: hashPassword(newPassword) },
    });

    return NextResponse.json({ success: true, message: 'Password updated successfully.' });
  } catch (error) {
    console.error('Customer change password error:', error);
    return NextResponse.json({ success: false, message: 'Unable to change password right now.' }, { status: 500 });
  }
}
