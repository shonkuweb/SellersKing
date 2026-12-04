import PDFDocument from 'pdfkit';
import fs from 'node:fs';
import path from 'node:path';
import { business, siteUrl } from './business.mjs';
import { orderReference } from './order-reference.mjs';
import { lineGstPaise, normalizeGstPercent, summarizeOrderGst } from './gst.mjs';

const brandPrimary = '#1E3A8A';
const brandInk = '#0F172A';
const muted = '#64748B';
const border = '#E2E8F0';
const money = amount => `₹${(amount / 100).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const clean = value => String(value ?? '').replace(/\s+/g, ' ').trim();

export const invoiceNumber = order => `INV-${orderReference(order)}`;

export function validateInvoiceOrder(order) {
  if (order.currency !== 'INR' || !Number.isFinite(new Date(order.paidAt).getTime())) {
    throw new Error('Invalid invoice currency or date.');
  }
  if (order.status !== 'paid' || !order.razorpayPaymentId || !order.paidAt) {
    throw new Error('Invoices require a confirmed paid order.');
  }
  if (!Array.isArray(order.items) || !order.items.length) {
    throw new Error('Invoice has no order items.');
  }

  let subtotal = 0;
  let totalGst = 0;
  for (const item of order.items) {
    if (!Number.isSafeInteger(item.qty) || item.qty < 1 || !Number.isSafeInteger(item.unitAmount) || item.unitAmount < 0) {
      throw new Error('Invalid invoice line.');
    }
    const gstPercent = normalizeGstPercent(item.gstPercent);
    if (item.gstPercent != null && (!Number.isFinite(Number(item.gstPercent)) || Number(item.gstPercent) < 0 || Number(item.gstPercent) > 100)) {
      throw new Error('Invalid item GST rate.');
    }
    if (item.gstAmount != null && (!Number.isSafeInteger(item.gstAmount) || item.gstAmount < 0)) {
      throw new Error('Invalid item GST amount.');
    }
    const itemGst = Number.isSafeInteger(item.gstAmount)
      ? item.gstAmount
      : lineGstPaise(item.unitAmount, item.qty, gstPercent);

    subtotal += item.qty * item.unitAmount;
    totalGst += itemGst;
  }

  if (
    !Number.isSafeInteger(subtotal) ||
    !Number.isSafeInteger(order.total) ||
    subtotal !== order.subtotal ||
    !Number.isSafeInteger(order.shipping) ||
    order.shipping < 0
  ) {
    throw new Error('Invoice totals do not match the paid order snapshot.');
  }

  const grossTotal = subtotal + totalGst + order.shipping;
  const discount = grossTotal - order.total;
  if (
    order.total < Math.max(100, order.shipping) ||
    order.total > grossTotal ||
    discount < 0 ||
    discount > subtotal
  ) {
    throw new Error('Invoice totals do not match the paid order snapshot.');
  }
}

export async function createInvoice(order) {
  validateInvoiceOrder(order);
  order = { ...order, receipt: orderReference(order) };

  const fonts = path.join(process.cwd(), 'public/fonts');
  const font = fs.readFileSync(path.join(fonts, 'NotoSans-Regular.ttf'));
  const bold = fs.readFileSync(path.join(fonts, 'NotoSans-Bold.ttf'));
  const bengali = fs.readFileSync(path.join(fonts, 'NotoSansBengali-Regular.ttf'));
  const bengaliBold = fs.readFileSync(path.join(fonts, 'NotoSansBengali-Bold.ttf'));
  const logoPath = path.join(process.cwd(), 'public', business.logo);
  const logo = fs.existsSync(logoPath) ? fs.readFileSync(logoPath) : null;

  const doc = new PDFDocument({
    size: 'A4',
    margins: { top: 32, right: 38, bottom: 24, left: 38 },
    font,
    bufferPages: true,
    info: {
      Title: `Invoice ${invoiceNumber(order)}`,
      Author: business.name,
      Subject: `Paid order invoice (${order.receipt})`,
      Creator: business.name,
    },
  });

  doc.registerFont('Body', font);
  doc.registerFont('Bold', bold);
  doc.registerFont('Bangla', bengali);
  doc.registerFont('BanglaBold', bengaliBold);

  const chunks = [];
  const completed = new Promise((resolve, reject) => {
    doc.on('data', chunk => chunks.push(chunk));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);
  });

  const left = 38;
  const right = doc.page.width - 38;
  const width = right - left;

  const parts = value => value.split(/([\u0980-\u09ff\u200c\u200d]+)/).filter(Boolean);
  const fontFor = (value, isBold) =>
    /[\u0980-\u09ff]/.test(value)
      ? isBold ? 'BanglaBold' : 'Bangla'
      : isBold ? 'Bold' : 'Body';

  const widthOf = (value, size, isBold) =>
    parts(value).reduce((sum, run) => sum + doc.font(fontFor(run, isBold)).fontSize(size).widthOfString(run), 0);

  const layouts = new Map();
  const layout = (value, w, size, isBold) => {
    const valueText = clean(value);
    const key = JSON.stringify([valueText, w, size, isBold]);
    if (layouts.has(key)) return layouts.get(key);
    const lines = [];
    let current = '';
    for (const word of valueText.split(' ')) {
      const candidate = current ? `${current} ${word}` : word;
      if (widthOf(candidate, size, isBold) <= w) {
        current = candidate;
        continue;
      }
      if (current) {
        lines.push(current);
        current = '';
      }
      if (widthOf(word, size, isBold) <= w) {
        current = word;
        continue;
      }
      for (const { segment } of new Intl.Segmenter('bn', { granularity: 'grapheme' }).segment(word)) {
        if (current && widthOf(current + segment, size, isBold) > w) {
          lines.push(current);
          current = '';
        }
        current += segment;
      }
    }
    if (current || !lines.length) lines.push(current);
    const lineHeight = size * (/[\u0980-\u09ff]/.test(valueText) ? 1.5 : 1.32) + 1.5;
    const result = { lines, lineHeight, height: lines.length * lineHeight };
    layouts.set(key, result);
    return result;
  };

  const measure = (value, w, size = 8.5, isBold = false) => layout(value, w, size, isBold).height;

  const text = (value, x, y, w, size = 8.5, color = brandInk, isBold = false, align = 'left') => {
    const block = layout(value, w, size, isBold);
    block.lines.forEach((lineText, index) => {
      const lineWidth = widthOf(lineText, size, isBold);
      let at = x + (align === 'right' ? w - lineWidth : align === 'center' ? (w - lineWidth) / 2 : 0);
      for (const run of parts(lineText)) {
        doc.font(fontFor(run, isBold)).fontSize(size).fillColor(color).text(run, at, y + index * block.lineHeight, { lineBreak: false });
        at += doc.widthOfString(run);
      }
    });
  };

  const line = yPos => doc.moveTo(left, yPos).lineTo(right, yPos).lineWidth(0.7).strokeColor(border).stroke();
  const date = new Date(order.paidAt).toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    timeZone: 'Asia/Kolkata',
  });

  const websiteHost = /^https?:\/\/localhost/i.test(siteUrl)
    ? 'sellersking.in'
    : siteUrl.replace(/^https?:\/\//i, '');

  const businessLocation = [business.region, business.country].filter(Boolean).join(', ') +
    (business.postalCode ? ` - ${business.postalCode}` : '');

  const pill = (label, x, y, w, color, fill) => {
    doc.roundedRect(x, y, w, 20, 6).fill(fill);
    text(label, x + 6, y + 4.5, w - 12, 7.5, color, true, 'center');
  };

  // Top Accent Bar
  doc.rect(0, 0, doc.page.width, 6).fill(brandPrimary);

  // Header Left: SellersKing Logo & Details
  if (logo) {
    doc.image(logo, left - 2, 20, { fit: [148, 44] });
  }
  text(business.name, left, 72, 290, 13.5, brandPrimary, true);
  text(`${businessLocation}  |  Web: ${websiteHost}`, left, 92, 310, 8.5, muted);
  text(`Phone: ${business.phoneDisplay}  |  Email: ${business.email}`, left, 106, 310, 8.5, muted);

  // Header Right: Invoice Title & Metadata
  text('TAX INVOICE', 330, 22, right - 330, 22, brandPrimary, true, 'right');

  const isDelivered = order.fulfillmentStatus === 'Delivered';
  const statusPillLabel = order.paymentMode === 'test'
    ? (isDelivered ? 'DELIVERED · TEST SAMPLE' : 'TEST PAYMENT / SAMPLE')
    : (isDelivered ? 'DELIVERED · PAID' : 'PAYMENT RECEIVED');
  const pillColor = order.paymentMode === 'test' ? '#92400e' : isDelivered ? '#047857' : brandPrimary;
  const pillFill = order.paymentMode === 'test' ? '#fef3c7' : isDelivered ? '#ecfdf5' : '#EFF6FF';
  pill(statusPillLabel, right - 160, 52, 160, pillColor, pillFill);

  text('Invoice number', 330, 80, right - 330, 8, muted, false, 'right');
  text(invoiceNumber(order), 310, 92, right - 310, 9, brandInk, true, 'right');
  text(`Invoice date: ${date}`, 330, 106, right - 330, 8, muted, false, 'right');

  line(126);

  // Two-column Customer & Payment Details
  text('BILL TO & SHIPPING ADDRESS', left, 136, 245, 7.5, muted, true);
  let customerY = 152;
  const customerLines = [
    [order.customerName, 11, true],
    [order.address, 8.5, false],
    [`PIN: ${order.pincode}  |  Phone: ${order.phone}`, 8.5, false],
    ...(order.email ? [[`Email: ${order.email}`, 8.5, false]] : []),
  ];
  for (const [value, size, weight] of customerLines) {
    text(value, left, customerY, 248, size, brandInk, weight);
    customerY += measure(value, 248, size, weight) + 4;
  }

  text('ORDER & PAYMENT DETAILS', 312, 136, right - 312, 7.5, muted, true);
  let paymentY = 152;
  const paymentRows = [
    ['Order Reference', order.receipt],
    ['Order Status', order.fulfillmentStatus || 'Confirmed'],
    ['Payment Method', 'Razorpay'],
    ['Payment Reference', order.razorpayPaymentId],
    ['Paid On', date],
  ];
  for (const [label, value] of paymentRows) {
    text(`${label}:`, 312, paymentY, 96, 8, muted, false);
    text(value, 410, paymentY, right - 410, 8.5, brandInk, true, 'right');
    paymentY += Math.max(13, measure(value, right - 410, 8.5, true) + 4);
  }

  const gstSummary = summarizeOrderGst(order.items);
  const grossTotal = order.subtotal + gstSummary.totalGstPaise + order.shipping;
  const discountPaise = Math.max(0, grossTotal - order.total);

  const compact = order.items.length > 6;
  const itemFontSize = compact ? 8 : 8.8;
  const itemPadV = compact ? 5 : 8;
  const minRowH = compact ? 24 : 32;

  const col = {
    idxX: left + 6,
    idxW: 18,
    nameX: left + 26,
    nameW: 198,
    qtyX: left + 228,
    qtyW: 28,
    rateX: left + 260,
    rateW: 72,
    gstX: left + 336,
    gstW: 84,
    amtX: left + 424,
    amtW: right - (left + 424) - 6,
  };

  const tableHeader = at => {
    doc.roundedRect(left, at, width, 24, 5).fill(brandPrimary);
    text('#', col.idxX, at + 7, col.idxW, 7.5, '#ffffff', true, 'left');
    text('PRODUCT / ITEM', col.nameX, at + 7, col.nameW, 7.5, '#ffffff', true, 'left');
    text('QTY', col.qtyX, at + 7, col.qtyW, 7.5, '#ffffff', true, 'center');
    text('UNIT PRICE', col.rateX, at + 7, col.rateW, 7.5, '#ffffff', true, 'right');
    text('GST (% / AMT)', col.gstX, at + 7, col.gstW, 7.5, '#ffffff', true, 'right');
    text('TAXABLE AMT', col.amtX, at + 7, col.amtW, 7.5, '#ffffff', true, 'right');
    return at + 24;
  };

  const continuePage = () => {
    doc.addPage();
    doc.rect(0, 0, doc.page.width, 5).fill(brandPrimary);
    text(business.name, left, 24, 260, 12, brandPrimary, true);
    text(invoiceNumber(order), 300, 26, right - 300, 8.5, muted, false, 'right');
    return tableHeader(52);
  };

  let y = Math.max(customerY, paymentY) + 12;
  if (y > 680) y = continuePage();
  else y = tableHeader(y);

  order.items.forEach((item, index) => {
    const title = clean(item.title);
    const options = [];
    if (item.variant) options.push(item.color ? `Size: ${clean(item.variant)}` : clean(item.variant));
    if (item.color) options.push(`Color: ${clean(item.color)}`);
    const variantText = options.length ? `Option: ${options.join(', ')}` : '';

    const gstRate = normalizeGstPercent(item.gstPercent);
    const lineBase = item.unitAmount * item.qty;
    const itemGst = Number.isSafeInteger(item.gstAmount)
      ? item.gstAmount
      : lineGstPaise(item.unitAmount, item.qty, gstRate);

    const titleHeight = measure(title, col.nameW, itemFontSize, true);
    const variantHeight = variantText ? measure(variantText, col.nameW, 7.2, false) + 2 : 0;
    const rowHeight = Math.max(minRowH, titleHeight + variantHeight + itemPadV * 2);

    if (y + rowHeight > 730) {
      y = continuePage();
    }

    if (index % 2 === 0) {
      doc.rect(left, y, width, rowHeight).fill('#F8FAFC');
    }

    text(index + 1, col.idxX, y + itemPadV, col.idxW, itemFontSize - 0.5, muted);
    text(title, col.nameX, y + itemPadV, col.nameW, itemFontSize, brandInk, true);
    if (variantText) {
      text(variantText, col.nameX, y + itemPadV + titleHeight + 2, col.nameW, 7.2, muted);
    }
    text(item.qty, col.qtyX, y + itemPadV, col.qtyW, itemFontSize, brandInk, false, 'center');
    text(money(item.unitAmount), col.rateX, y + itemPadV, col.rateW, itemFontSize, brandInk, false, 'right');
    text(
      gstRate > 0 ? `${gstRate}% (${money(itemGst)})` : '0% (₹0.00)',
      col.gstX,
      y + itemPadV,
      col.gstW,
      itemFontSize - 0.5,
      gstRate > 0 ? brandInk : muted,
      false,
      'right'
    );
    text(money(lineBase), col.amtX, y + itemPadV, col.amtW, itemFontSize, brandInk, true, 'right');

    y += rowHeight;
    line(y);
  });

  // Totals Box — keeps single page whenever space permits
  const neededTotalsHeight =
    96 +
    (gstSummary.totalGstPaise > 0 ? 18 : 0) +
    (gstSummary.breakdown.length > 0 ? gstSummary.breakdown.length * 13 : 0) +
    (discountPaise > 0 ? 18 : 0);

  if (y + neededTotalsHeight > 768) {
    doc.addPage();
    doc.rect(0, 0, doc.page.width, 5).fill(brandPrimary);
    text(business.name, left, 24, 250, 12, brandPrimary, true);
    text(invoiceNumber(order), 300, 26, right - 300, 8.5, muted, false, 'right');
    y = 58;
  }

  y += 14;
  const totalsX = 310;
  const totalsW = right - totalsX;

  // Left side summary note / GST rate breakdown
  if (gstSummary.breakdown.length > 0) {
    let gstNoteY = y;
    text('GST TAX SUMMARY', left, gstNoteY, 240, 7.5, muted, true);
    gstNoteY += 13;
    for (const rateRow of gstSummary.breakdown) {
      text(
        `GST @ ${rateRow.rate}% on ${money(rateRow.taxableAmount)}: ${money(rateRow.gstAmount)}`,
        left,
        gstNoteY,
        255,
        8,
        muted
      );
      gstNoteY += 13;
    }
  } else {
    text('All amounts are in Indian Rupees (INR).', left, y, 250, 8, muted);
  }

  text('Items Subtotal (Excl. GST)', totalsX, y, 130, 8.5, muted);
  text(money(order.subtotal), totalsX + 132, y, totalsW - 132, 9, brandInk, false, 'right');
  y += 18;

  if (gstSummary.totalGstPaise > 0) {
    text('Total GST', totalsX, y, 130, 8.5, muted);
    text(`+ ${money(gstSummary.totalGstPaise)}`, totalsX + 132, y, totalsW - 132, 9, brandInk, false, 'right');
    y += 18;
  }

  if (discountPaise > 0) {
    text(order.couponCode ? `Discount (${order.couponCode})` : 'Store Discount', totalsX, y, 130, 8.5, '#047857');
    text(`- ${money(discountPaise)}`, totalsX + 132, y, totalsW - 132, 9, '#047857', true, 'right');
    y += 18;
  }

  text('Delivery Shipping', totalsX, y, 130, 8.5, muted);
  text(order.shipping ? money(order.shipping) : 'FREE', totalsX + 132, y, totalsW - 132, 9, brandInk, false, 'right');
  y += 22;

  doc.roundedRect(totalsX - 10, y - 6, totalsW + 10, 32, 6).fill('#EFF6FF');
  text('TOTAL PAID', totalsX, y + 3, 100, 9.5, brandPrimary, true);
  text(money(order.total), totalsX + 102, y + 1, totalsW - 102, 13, brandPrimary, true, 'right');
  y += 34;
  text('Balance due: ₹0.00', totalsX, y, totalsW, 8, muted, false, 'right');

  if (order.paymentMode === 'test') {
    text('This is a test-mode invoice. No real money was collected.', left, y + 2, 260, 7.5, '#92400e');
  }

  const range = doc.bufferedPageRange();
  const closingName = business.name.replace(/\.+$/, '');
  for (let page = 0; page < range.count; page++) {
    doc.switchToPage(page);
    line(780);
    text(`Thank you for shopping with ${closingName}.`, left, 787, 390, 8, brandPrimary, true);
    text(`${business.email}  |  ${business.phoneDisplay}  |  ${websiteHost}`, left, 801, 390, 7.5, muted);
    text(`Page ${page + 1} of ${range.count}`, right - 75, 795, 75, 8, muted, false, 'right');
  }

  doc.end();
  return completed;
}
