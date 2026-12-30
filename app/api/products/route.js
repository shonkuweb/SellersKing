import { NextResponse } from 'next/server';
import { randomUUID } from 'node:crypto';
import { prisma } from '../../../lib/prisma';
import { isAdminRequest } from '../../../lib/admin-session.mjs';
import { uploadDataUrlToR2 } from '../../../lib/r2.mjs';
import { enqueueProductStockSync, scheduleStrataSyncFlush } from '../../../lib/strata-sync.mjs';
import { parseProductReviews, validateProductReviewsInput } from '../../../lib/product-reviews.mjs';
import { normalizeGstPercent } from '../../../lib/gst.mjs';
import { normalizeRewardCoins } from '../../../lib/coins.mjs';
import { parseSearchKeywords, validateSearchKeywordsInput } from '../../../lib/product-search.mjs';
import { parseChargeMap } from '../../../lib/indian-regions.mjs';
import { collectColorImages, collectProductBaseImages, MAX_PRODUCT_IMAGES, normalizeProductColors, PRODUCT_IMAGE_FIELDS } from '../../../lib/product-colors.mjs';

export const dynamic = 'force-dynamic';
const authorized = isAdminRequest;
const money = value => typeof value === 'string' && /^\d+(\.\d{1,2})?$/.test(value) && Number.isFinite(Number(value)) && Number(value) <= 10000000;
const PRODUCT_IMAGE_LABELS = {
  image: 'image',
  image2: 'secondary image',
  image3: 'third image',
  image4: 'fourth image',
};

function isValidProductImageValue(value) {
  if (value == null || value === '') return true;
  if (typeof value !== 'string' || value.length > 1400000) return false;
  return (
    /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/]+={0,2}$/.test(value) ||
    /^https?:\/\/[^\s]+$/.test(value)
  );
}

function publicProduct(product) {
  let adeniumOptions = null;
  try { adeniumOptions = product.adeniumOptions ? JSON.parse(product.adeniumOptions) : null; } catch {}
  let categoryIds = [];
  try { categoryIds = product.categoryIds ? JSON.parse(product.categoryIds) : []; } catch {}
  if (!Array.isArray(categoryIds)) categoryIds = [];
  if (!categoryIds.length && product.categoryId) {
    categoryIds = [product.categoryId];
  }
  let sizes = [];
  if (adeniumOptions && typeof adeniumOptions === 'object') {
    sizes = Object.entries(adeniumOptions).map(([size, val], idx) => ({
      id: String(idx + 1),
      size,
      price: typeof val === 'object' && val !== null ? String(val.price) : String(val),
      inStock: typeof val === 'object' && val !== null ? val.inStock !== false : true,
    }));
  }
  const images = collectProductBaseImages(product);
  const colors = normalizeProductColors(product.colors);
  const productReviews = parseProductReviews(product.productReviews);
  const searchKeywords = parseSearchKeywords(product.searchKeywords);
  const gstPercent = normalizeGstPercent(product.gstPercent);
  const rewardCoins = normalizeRewardCoins(product.rewardCoins);
  const stateDeliveryCharges = parseChargeMap(product.stateDeliveryCharges);
  const pincodeDeliveryCharges = parseChargeMap(product.pincodeDeliveryCharges);
  const deliveryCharge = product.deliveryCharge != null && Number.isFinite(Number(product.deliveryCharge))
    ? Number(product.deliveryCharge)
    : null;
  return {
    ...product,
    images,
    gstPercent,
    rewardCoins,
    deliveryCharge,
    stateDeliveryCharges,
    pincodeDeliveryCharges,
    adeniumOptions,
    sizes,
    categoryIds,
    colors,
    productReviews,
    searchKeywords,
  };
}

export async function GET(request) {
  const admin = new URL(request.url).searchParams.get('admin') === '1';
  if (admin && !await authorized(request)) return NextResponse.json({ error: 'Please log in to view inventory.' }, { status: 401 });
  try {
    const products = await prisma.product.findMany({
      where: admin ? {} : { isPublished: true, category: { is: { isVisible: true } } },
      orderBy: [
        { order: 'asc' },
        { createdAt: 'asc' },
      ],
    });
    return NextResponse.json(products.map(publicProduct));
  } catch {
    return NextResponse.json({ error: 'Unable to load products.' }, { status: 500 });
  }
}

async function save(request, update) {
  if (!await authorized(request)) return NextResponse.json({ error: 'Please log in to manage products.' }, { status: 401 });
  let data;
  try { data = await request.json(); } catch { return NextResponse.json({ error: 'Invalid product data.' }, { status: 400 }); }
  if (!data || typeof data !== 'object') return NextResponse.json({ error: 'Invalid product data.' }, { status: 400 });
  if (typeof data.title !== 'string' || !data.title.trim() || data.title.trim().length > 120) return NextResponse.json({ error: 'Enter a product name between 1 and 120 characters.' }, { status: 400 });
  if (!money(String(data.price ?? ''))) return NextResponse.json({ error: 'Enter a valid price with up to two decimal places.' }, { status: 400 });
  if (data.oldPrice != null && data.oldPrice !== '' && (!money(String(data.oldPrice)) || Number(data.oldPrice) <= Number(data.price))) return NextResponse.json({ error: 'Original price must be greater than the selling price.' }, { status: 400 });
  if (data.brandName != null && (typeof data.brandName !== 'string' || data.brandName.trim().length > 100)) {
    return NextResponse.json({ error: 'Brand name must be under 100 characters.' }, { status: 400 });
  }
  if (data.gstPercent != null && data.gstPercent !== '') {
    const gstNum = Number(data.gstPercent);
    if (!Number.isFinite(gstNum) || gstNum < 0 || gstNum > 100) {
      return NextResponse.json({ error: 'GST percentage must be a valid number between 0 and 100.' }, { status: 400 });
    }
  }
  if (data.rewardCoins != null && data.rewardCoins !== '') {
    const coinNum = Number(data.rewardCoins);
    if (!Number.isInteger(coinNum) || coinNum < 0 || coinNum > 1000000) {
      return NextResponse.json({ error: 'Reward coins must be a whole number between 0 and 1,000,000.' }, { status: 400 });
    }
  }
  let categoryIds = Array.isArray(data.categoryIds)
    ? data.categoryIds.map(String).filter(Boolean)
    : data.categoryId ? [String(data.categoryId).trim()].filter(Boolean) : [];
  if (!categoryIds.length) return NextResponse.json({ error: 'Choose at least one category.' }, { status: 400 });
  if (data.inStock != null && typeof data.inStock !== 'boolean') return NextResponse.json({ error: 'Invalid stock status.' }, { status: 400 });
  if (data.isPublished != null && typeof data.isPublished !== 'boolean') return NextResponse.json({ error: 'Invalid publication status.' }, { status: 400 });
  if (data.description != null && (typeof data.description !== 'string' || data.description.length > 10000)) return NextResponse.json({ error: 'Description must be under 10,000 characters.' }, { status: 400 });
  if (data.size != null && typeof data.size !== 'string' && typeof data.size !== 'number') return NextResponse.json({ error: 'Size must be text or a number.' }, { status: 400 });
  const sizeValue = data.size != null && String(data.size).trim() !== '' ? String(data.size).trim().slice(0, 100) : null;
  const hasExplicitImageFields = PRODUCT_IMAGE_FIELDS.some(field => data[field] !== undefined);
  if (data.images !== undefined) {
    if (!Array.isArray(data.images)) {
      return NextResponse.json({ error: 'Invalid product images list.' }, { status: 400 });
    }
    if (data.images.length > MAX_PRODUCT_IMAGES) {
      return NextResponse.json({ error: `You can upload up to ${MAX_PRODUCT_IMAGES} product images.` }, { status: 400 });
    }
    for (const img of data.images) {
      if (!isValidProductImageValue(img)) {
        return NextResponse.json({ error: 'Choose valid JPG, PNG or WebP product images.' }, { status: 400 });
      }
    }
  }
  for (const field of PRODUCT_IMAGE_FIELDS) {
    if (data[field] !== undefined && !isValidProductImageValue(data[field])) {
      return NextResponse.json({ error: `Choose a valid JPG, PNG or WebP ${PRODUCT_IMAGE_LABELS[field]}.` }, { status: 400 });
    }
  }
  const detailFields = ['plantCare', 'deliveryReturns', 'deliveryNote', 'deliveryPincodes', 'replacementInfo', 'deliveryInfo', 'supportInfo', 'packagingInfo'];
  for (const key of detailFields) {
    if (data[key] != null && (typeof data[key] !== 'string' || data[key].length > 10000)) return NextResponse.json({ error: 'Product detail fields must be text under 10,000 characters.' }, { status: 400 });
  }
  if (data.deliveryPincodes && !/^\s*[1-9]\d{5}(?:\s*,\s*[1-9]\d{5})*\s*$/.test(data.deliveryPincodes)) return NextResponse.json({ error: 'Enter six-digit delivery pincodes separated by commas.' }, { status: 400 });
  if (data.deliveryCharge != null && data.deliveryCharge !== '') {
    const dc = Number(data.deliveryCharge);
    if (!Number.isFinite(dc) || dc < 0 || dc > 100000) {
      return NextResponse.json({ error: 'Delivery charge must be between ₹0 and ₹1,00,000.' }, { status: 400 });
    }
  }
  if (data.pincodeDeliveryCharges !== undefined && data.pincodeDeliveryCharges !== null) {
    const pinMap = parseChargeMap(data.pincodeDeliveryCharges);
    for (const pinKey of Object.keys(pinMap)) {
      if (!/^[1-9]\d{5}$/.test(pinKey)) {
        return NextResponse.json({ error: `Invalid 6-digit pincode "${pinKey}" in pincode delivery charges.` }, { status: 400 });
      }
    }
  }
  if (data.soldLast24Hours != null && data.soldLast24Hours !== '' && (!Number.isInteger(Number(data.soldLast24Hours)) || Number(data.soldLast24Hours) < 0 || Number(data.soldLast24Hours) > 1000000)) return NextResponse.json({ error: 'Enter a valid sold count, or leave it blank.' }, { status: 400 });
  if (data.demoMetrics != null && typeof data.demoMetrics !== 'boolean') return NextResponse.json({ error: 'Invalid demo statistics setting.' }, { status: 400 });
  let validatedKeywordsInput = null;
  if (data.searchKeywords !== undefined) {
    try {
      validatedKeywordsInput = validateSearchKeywordsInput(data.searchKeywords);
    } catch (err) {
      return NextResponse.json({ error: err.message || 'Invalid search keywords.' }, { status: 400 });
    }
  }
  let validatedReviewsInput = null;
  if (data.productReviews !== undefined) {
    try {
      const parsedRaw = typeof data.productReviews === 'string'
        ? (data.productReviews.trim() ? JSON.parse(data.productReviews) : [])
        : data.productReviews;
      validatedReviewsInput = validateProductReviewsInput(parsedRaw);
    } catch (err) {
      return NextResponse.json({ error: err.message || 'Invalid product reviews data.' }, { status: 400 });
    }
  }
  try {
    const validCategories = await prisma.category.findMany({ where: { id: { in: categoryIds } } });
    if (!validCategories.length) return NextResponse.json({ error: 'This category no longer exists. Choose another category.' }, { status: 400 });
    categoryIds = validCategories.map(c => c.id);
    const primaryCategoryId = data.categoryId && categoryIds.includes(data.categoryId) ? data.categoryId : categoryIds[0];
    const existing = update && typeof data.id === 'string' ? await prisma.product.findUnique({ where: { id: data.id } }) : null;
    if (update && !existing) return NextResponse.json({ error: 'Product not found.' }, { status: 404 });
    const id = existing?.id || randomUUID();
    const title = data.title.trim();
    const baseSlug = title.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '') || 'product';
    const rawProductImages = [];
    for (let idx = 0; idx < PRODUCT_IMAGE_FIELDS.length; idx++) {
      const field = PRODUCT_IMAGE_FIELDS[idx];
      let val;
      if (hasExplicitImageFields) {
        val = data[field] !== undefined ? data[field] : (existing ? existing[field] : null);
      } else if (Array.isArray(data.images)) {
        val = data.images[idx] ?? null;
      } else {
        val = existing ? existing[field] : null;
      }
      const trimmed = typeof val === 'string' ? val.trim() : '';
      if (!trimmed) continue;
      let resolvedUrl = trimmed;
      if (resolvedUrl.startsWith('data:image/')) {
        const nameSuffix = idx === 0 ? baseSlug : `${baseSlug}-${idx + 1}`;
        try {
          resolvedUrl = await uploadDataUrlToR2(resolvedUrl, 'sellersking/products', nameSuffix);
        } catch (err) {
          console.warn(`R2 upload failed for ${field}, preserving provided image:`, err);
        }
      }
      if (resolvedUrl && !rawProductImages.includes(resolvedUrl)) {
        rawProductImages.push(resolvedUrl);
      }
    }
    const [imageUrl = null, imageUrl2 = null, imageUrl3 = null, imageUrl4 = null] = rawProductImages;
    const shippingScope = ['all_india', 'states', 'pincodes'].includes(data.shippingScope) ? data.shippingScope : 'all_india';
    const deliveryStates = typeof data.deliveryStates === 'string' ? data.deliveryStates.trim() || null : null;
    const deliveryPincodes = typeof data.deliveryPincodes === 'string' ? data.deliveryPincodes.trim() || null : null;
    const deliveryCharge = data.deliveryCharge === undefined
      ? (existing ? existing.deliveryCharge : null)
      : (data.deliveryCharge === null || data.deliveryCharge === '' ? null : Math.round(Number(data.deliveryCharge) * 100) / 100);
    const parsedStateCharges = data.stateDeliveryCharges !== undefined ? parseChargeMap(data.stateDeliveryCharges) : null;
    const stateDeliveryChargesJson = data.stateDeliveryCharges === undefined
      ? (existing ? existing.stateDeliveryCharges : null)
      : (Object.keys(parsedStateCharges || {}).length > 0 ? JSON.stringify(parsedStateCharges) : null);
    const parsedPinCharges = data.pincodeDeliveryCharges !== undefined ? parseChargeMap(data.pincodeDeliveryCharges) : null;
    const pincodeDeliveryChargesJson = data.pincodeDeliveryCharges === undefined
      ? (existing ? existing.pincodeDeliveryCharges : null)
      : (Object.keys(parsedPinCharges || {}).length > 0 ? JSON.stringify(parsedPinCharges) : null);

    // Process multiple sizes with individual price and stock
    let adeniumOptionsJson = null;
    let computedSizeStr = null;

    if (Array.isArray(data.sizes) && data.sizes.length > 0) {
      const optionsMap = {};
      const validSizeNames = [];
      for (const item of data.sizes) {
        if (!item) continue;
        const sName = typeof item === 'string' ? item.trim() : (item.size != null ? String(item.size).trim() : '');
        if (!sName) continue;
        const sPrice = item.price && money(String(item.price)) ? String(Number(item.price)) : String(Number(data.price));
        const sInStock = typeof item === 'object' && item !== null ? item.inStock !== false : true;
        optionsMap[sName] = {
          price: sPrice,
          inStock: sInStock,
        };
        validSizeNames.push(sName);
      }
      if (Object.keys(optionsMap).length > 0) {
        adeniumOptionsJson = JSON.stringify(optionsMap);
        computedSizeStr = validSizeNames.join(', ');
      }
    } else if (data.adeniumOptions && typeof data.adeniumOptions === 'object') {
      adeniumOptionsJson = JSON.stringify(data.adeniumOptions);
      computedSizeStr = Object.keys(data.adeniumOptions).join(', ');
    } else if (typeof data.adeniumOptions === 'string' && data.adeniumOptions.trim()) {
      adeniumOptionsJson = data.adeniumOptions.trim();
      try {
        const parsed = JSON.parse(adeniumOptionsJson);
        if (parsed && typeof parsed === 'object') {
          computedSizeStr = Object.keys(parsed).join(', ');
        }
      } catch {}
    }

    // Process product colors and multiple catalog photos per color
    let colorsJson = null;
    if (Array.isArray(data.colors) && data.colors.length > 0) {
      const processedColors = [];
      for (let i = 0; i < data.colors.length; i++) {
        const c = data.colors[i];
        if (!c || typeof c !== 'object') continue;
        const name = typeof c.name === 'string' ? c.name.trim() : '';
        if (!name) continue;
        const hex = typeof c.hex === 'string' && /^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/.test(c.hex.trim()) ? c.hex.trim() : '#22c55e';
        const colorSlug = name.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '') || `color-${i + 1}`;
        const rawColorImages = collectColorImages(c);
        const uploadedImages = [];

        for (let imgIdx = 0; imgIdx < rawColorImages.length; imgIdx++) {
          let imgVal = rawColorImages[imgIdx];
          if (
            imgVal.length > 1400000 ||
            (!/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/]+={0,2}$/.test(imgVal) && !/^https?:\/\/[^\s]+$/.test(imgVal))
          ) {
            return NextResponse.json({ error: `Choose valid JPG, PNG or WebP images for color "${name}".` }, { status: 400 });
          }
          if (imgVal.startsWith('data:image/')) {
            try {
              imgVal = await uploadDataUrlToR2(imgVal, 'sellersking/products/colors', `${baseSlug}-${colorSlug}-${imgIdx + 1}`);
            } catch (err) {
              console.warn(`R2 upload failed for color ${name} image ${imgIdx + 1}:`, err);
            }
          }
          if (imgVal) uploadedImages.push(imgVal);
        }

        processedColors.push({
          id: String(c.id || i + 1),
          name,
          hex,
          image: uploadedImages[0] || null,
          images: uploadedImages,
          inStock: c.inStock !== false,
        });
      }
      if (processedColors.length > 0) {
        colorsJson = JSON.stringify(processedColors);
      }
    } else if (typeof data.colors === 'string' && data.colors.trim()) {
      colorsJson = data.colors.trim();
    }

    // Process product reviews (real product images and review verification texts)
    let productReviewsJson = null;
    if (validatedReviewsInput !== null) {
      const processedReviews = [];
      for (let i = 0; i < validatedReviewsInput.length; i++) {
        const rev = validatedReviewsInput[i];
        let reviewImg = rev.image;
        if (reviewImg && reviewImg.startsWith('data:image/')) {
          try {
            reviewImg = await uploadDataUrlToR2(reviewImg, 'sellersking/products/reviews', `${baseSlug}-review-${i + 1}`);
          } catch (err) {
            console.warn(`R2 upload failed for product review ${i + 1}:`, err);
          }
        }
        processedReviews.push({
          id: rev.id,
          image: reviewImg || null,
          text: rev.text,
        });
      }
      if (processedReviews.length > 0) {
        productReviewsJson = JSON.stringify(processedReviews);
      }
    }

    let order = 0;
    if (!update) {
      if (typeof data.order === 'number' && Number.isFinite(data.order)) {
        order = Math.floor(data.order);
      } else {
        const lastProduct = await prisma.product.findFirst({
          orderBy: { order: 'desc' },
          select: { order: true },
        });
        order = (lastProduct?.order ?? -1) + 1;
      }
    } else {
      order = typeof data.order === 'number' && Number.isFinite(data.order)
        ? Math.floor(data.order)
        : (existing?.order ?? 0);
    }

    const fields = {
      title,
      brandName: data.brandName === undefined && existing
        ? existing.brandName
        : (typeof data.brandName === 'string' && data.brandName.trim() ? data.brandName.trim().slice(0, 100) : null),
      searchKeywords: validatedKeywordsInput !== null
        ? (validatedKeywordsInput.length > 0 ? JSON.stringify(validatedKeywordsInput) : null)
        : (existing ? existing.searchKeywords : null),
      order,
      categoryId: primaryCategoryId,
      categoryIds: JSON.stringify(categoryIds),
      shippingScope,
      deliveryStates,
      deliveryPincodes,
      deliveryCharge,
      stateDeliveryCharges: stateDeliveryChargesJson,
      pincodeDeliveryCharges: pincodeDeliveryChargesJson,
      price: String(Number(data.price)),
      oldPrice: data.oldPrice ? String(Number(data.oldPrice)) : null,
      gstPercent: data.gstPercent === undefined && existing
        ? normalizeGstPercent(existing.gstPercent)
        : normalizeGstPercent(data.gstPercent),
      rewardCoins: data.rewardCoins === undefined && existing
        ? normalizeRewardCoins(existing.rewardCoins)
        : normalizeRewardCoins(data.rewardCoins),
      size: computedSizeStr || (data.size !== undefined ? sizeValue : (existing ? existing.size : null)),
      adeniumOptions: data.sizes !== undefined || data.adeniumOptions !== undefined
        ? adeniumOptionsJson
        : (existing ? existing.adeniumOptions : null),
      colors: data.colors !== undefined
        ? colorsJson
        : (existing ? existing.colors : null),
      productReviews: data.productReviews !== undefined
        ? productReviewsJson
        : (existing ? existing.productReviews : null),
      description: data.description?.trim() || null,
      image: imageUrl,
      image2: imageUrl2,
      image3: imageUrl3,
      image4: imageUrl4,
      inStock: data.inStock !== false, isPublished: data.isPublished !== false,
    };
    for (const key of detailFields) {
      fields[key] = data[key] === undefined && existing ? existing[key] : data[key]?.trim() || null;
    }
    fields.soldLast24Hours = data.soldLast24Hours === undefined && existing ? existing.soldLast24Hours : data.soldLast24Hours == null || data.soldLast24Hours === '' ? null : Number(data.soldLast24Hours);
    fields.demoMetrics = data.demoMetrics ?? existing?.demoMetrics ?? true;
    const product = await prisma.$transaction(async (tx) => {
      const saved = update
        ? await tx.product.update({ where: { id }, data: fields })
        : await tx.product.create({ data: { id, slug: `${baseSlug}-${id.slice(0, 8)}`, rating: 0, reviews: 0, ...fields } });
      await tx.productCategory.deleteMany({ where: { productId: id } });
      await tx.productCategory.createMany({
        data: categoryIds.map(catId => ({ productId: id, categoryId: catId })),
      });
      await enqueueProductStockSync(tx, saved, { previousProduct: existing });
      return saved;
    });
    scheduleStrataSyncFlush();
    return NextResponse.json({ product: publicProduct(product) }, { status: update ? 200 : 201 });
  } catch {
    return NextResponse.json({ error: 'Unable to save product. Please try again.' }, { status: 500 });
  }
}

export async function POST(request) { return save(request, false); }
export async function PUT(request) { return save(request, true); }
export async function DELETE(request) {
  if (!await authorized(request)) return NextResponse.json({ error: 'Please log in to manage products.' }, { status: 401 });
  const url = new URL(request.url);
  const slug = url.searchParams.get('slug');
  const id = url.searchParams.get('id');
  if (!slug && !id) return NextResponse.json({ error: 'Product slug or ID is required.' }, { status: 400 });
  try {
    await prisma.$transaction(async (tx) => {
      const target = id
        ? await tx.product.findUnique({ where: { id } })
        : await tx.product.findUnique({ where: { slug } });
      if (!target) {
        const notFoundErr = new Error('Product not found.');
        notFoundErr.code = 'P2025';
        throw notFoundErr;
      }
      await tx.product.delete({ where: { id: target.id } });
      await enqueueProductStockSync(tx, target, { retired: true });
    });
    scheduleStrataSyncFlush();
    return NextResponse.json({ success: true });
  } catch (error) {
    return NextResponse.json({ error: error.code === 'P2025' ? 'Product not found.' : 'Unable to delete product.' }, { status: error.code === 'P2025' ? 404 : 500 });
  }
}
