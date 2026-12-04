import { NextResponse } from 'next/server';
import { prisma } from '../../../../lib/prisma';
import { isAdminRequest } from '../../../../lib/admin-session.mjs';
import {
  ADMIN_PASSWORD_SETTING_KEY,
  hashAdminPassword,
  verifyAdminPassword,
} from '../../../../lib/admin-password.mjs';

export async function POST(request) {
  try {
    if (!(await isAdminRequest(request))) {
      return NextResponse.json({ success: false, message: 'Unauthorized' }, { status: 401 });
    }

    const { currentPassword, newPassword } = await request.json();
    if (
      typeof currentPassword !== 'string' ||
      typeof newPassword !== 'string' ||
      newPassword.trim().length < 6 ||
      newPassword.length > 200
    ) {
      return NextResponse.json(
        { success: false, message: 'New password must be between 6 and 200 characters.' },
        { status: 400 }
      );
    }

    const passwordSetting = await prisma.settings.findUnique({
      where: { key: ADMIN_PASSWORD_SETTING_KEY },
    });

    const isCurrentValid = verifyAdminPassword(
      currentPassword,
      passwordSetting?.value || null,
      process.env.ADMIN_PASSWORD
    );

    if (!isCurrentValid) {
      return NextResponse.json({ success: false, message: 'Current password is incorrect' }, { status: 400 });
    }

    const hashedNewPassword = hashAdminPassword(newPassword);

    await prisma.settings.upsert({
      where: { key: ADMIN_PASSWORD_SETTING_KEY },
      update: { value: hashedNewPassword },
      create: { key: ADMIN_PASSWORD_SETTING_KEY, value: hashedNewPassword },
    });

    return NextResponse.json({ success: true, message: 'Password updated successfully' });
  } catch (error) {
    console.error('Change password error:', error);
    return NextResponse.json({ success: false, message: 'Internal server error' }, { status: 500 });
  }
}
