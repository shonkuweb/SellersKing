import { NextResponse } from 'next/server';
import { prisma } from '../../../../../../lib/prisma';
import { getCustomerFromRequest } from '../../../../../../lib/customer-session.mjs';
import { normalizePhone } from '../../../../../../lib/customer-auth.mjs';
import { createInvoice, invoiceNumber } from '../../../../../../lib/invoice.mjs';
import { orderStageIndex } from '../../../../../../lib/order-status.mjs';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(request, { params }) {
  const session = await getCustomerFromRequest(request);
  if (!session || !session.phone) {
    return NextResponse.json(
      { error: 'Please log in to your customer account to download your invoice.' },
      { status: 401 }
    );
  }

  const { id } = await params;
  if (!id || typeof id !== 'string') {
    return NextResponse.json({ error: 'Order ID is required.' }, { status: 400 });
  }

  try {
    const order = await prisma.order.findUnique({ where: { id } });
    if (!order) {
      return NextResponse.json({ error: 'Order not found.' }, { status: 404 });
    }

    if (normalizePhone(order.phone) !== normalizePhone(session.phone)) {
      return NextResponse.json(
        { error: 'You do not have permission to download this order invoice.' },
        { status: 403 }
      );
    }

    if (order.status !== 'paid') {
      return NextResponse.json(
        { error: 'Invoices are only available for confirmed paid orders.' },
        { status: 403 }
      );
    }

    const isDelivered =
      order.fulfillmentStatus === 'Delivered' || orderStageIndex(order.fulfillmentStatus) === 4;

    if (!isDelivered) {
      return NextResponse.json(
        { error: 'Invoice PDF can be downloaded once your order status is marked as Delivered.' },
        { status: 403 }
      );
    }

    const pdf = await createInvoice({ ...order, items: JSON.parse(order.itemsJson || '[]') });
    const filename = `${invoiceNumber(order).replace(/[^A-Za-z0-9_-]/g, '')}.pdf`;

    return new NextResponse(new Uint8Array(pdf), {
      headers: {
        'Content-Type': 'application/pdf',
        'Content-Disposition': `attachment; filename="${filename}"`,
        'Cache-Control': 'private, no-store',
        'X-Content-Type-Options': 'nosniff',
      },
    });
  } catch (error) {
    console.error('Customer invoice generation failed', { name: error?.name, message: error?.message });
    return NextResponse.json(
      { error: 'Unable to generate your invoice right now. Please try again.' },
      { status: 500 }
    );
  }
}
