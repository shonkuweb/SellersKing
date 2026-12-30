import { createHash } from 'node:crypto';
import { prisma as defaultPrisma } from './prisma.js';
import { orderStages, orderStageIndex } from './order-status.mjs';
import { collectProductBaseImages } from './product-colors.mjs';

const MAX_PAYLOAD_BYTES = 256 * 1024;
const MAX_STRING_LEN = 256;
const DEFAULT_TIMEOUT_MS = 10_000;
const MAX_BACKOFF_MS = 5 * 60 * 1000;

function isLoopbackHost(hostname) {
  const host = String(hostname || '').toLowerCase();
  return host === 'localhost' || host === '127.0.0.1' || host === '::1' || host === '[::1]';
}

export function validateStrataSyncUrl(rawUrl) {
  if (typeof rawUrl !== 'string' || !rawUrl.trim()) {
    return { valid: false, reason: 'STRATA_SYNC_URL is not configured.' };
  }
  let parsed;
  try {
    parsed = new URL(rawUrl.trim());
  } catch {
    return { valid: false, reason: 'STRATA_SYNC_URL is not a valid URL.' };
  }
  if (!parsed.pathname.endsWith('/api/v1/sync')) {
    return { valid: false, reason: 'STRATA_SYNC_URL must end with /api/v1/sync.' };
  }
  if (parsed.protocol === 'https:') {
    return { valid: true, url: parsed.toString() };
  }
  if (parsed.protocol === 'http:' && isLoopbackHost(parsed.hostname)) {
    return { valid: true, url: parsed.toString() };
  }
  return { valid: false, reason: 'STRATA_SYNC_URL must use HTTPS (HTTP is allowed only on loopback).' };
}

export function getStrataConfig(env = process.env) {
  const rawUrl = typeof env.STRATA_SYNC_URL === 'string' ? env.STRATA_SYNC_URL.trim() : '';
  const storeKey = typeof env.STRATA_STORE_KEY === 'string' ? env.STRATA_STORE_KEY.trim() : '';
  if (!rawUrl || !storeKey) {
    return { enabled: false, reason: 'STRATA_SYNC_URL or STRATA_STORE_KEY is not set.' };
  }
  const urlCheck = validateStrataSyncUrl(rawUrl);
  if (!urlCheck.valid) {
    return { enabled: false, reason: urlCheck.reason };
  }
  return { enabled: true, url: urlCheck.url, storeKey };
}

function clampString(value, fallback = 'unknown') {
  const str = typeof value === 'string' ? value.trim() : String(value ?? '').trim();
  const nonEmpty = str || fallback;
  return nonEmpty.length > MAX_STRING_LEN ? nonEmpty.slice(0, MAX_STRING_LEN) : nonEmpty;
}

function slugifyKey(value) {
  return String(value || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '') || 'default';
}

function toUtcIso(dateInput) {
  const d = dateInput instanceof Date ? dateInput : new Date(dateInput || Date.now());
  return Number.isNaN(d.getTime()) ? new Date().toISOString() : d.toISOString();
}

function toSafeInt(value, min = 0) {
  const num = Math.trunc(Number(value));
  if (!Number.isSafeInteger(num) || num < min) return min;
  return num;
}

function parseJsonSafe(raw, fallback) {
  if (!raw) return fallback;
  if (typeof raw === 'object') return raw;
  try {
    return JSON.parse(raw);
  } catch {
    return fallback;
  }
}

const MAX_IMAGE_URL_LEN = 2048;

export function resolvePublicImageUrl(rawUrl, siteBaseUrl = process.env.NEXT_PUBLIC_SITE_URL || 'https://sellersking.in') {
  if (typeof rawUrl !== 'string') return null;
  const trimmed = rawUrl.trim();
  if (!trimmed || trimmed.startsWith('data:') || trimmed.startsWith('blob:')) return null;

  let resolved;
  try {
    if (trimmed.startsWith('/')) {
      const base = new URL(String(siteBaseUrl || 'https://sellersking.in').trim());
      if (base.protocol !== 'https:' && !(base.protocol === 'http:' && isLoopbackHost(base.hostname))) {
        return null;
      }
      resolved = new URL(trimmed, base.origin);
    } else {
      resolved = new URL(trimmed);
    }
  } catch {
    return null;
  }

  if (resolved.protocol !== 'https:' && !(resolved.protocol === 'http:' && isLoopbackHost(resolved.hostname))) {
    return null;
  }
  resolved.username = '';
  resolved.password = '';
  const finalStr = resolved.toString();
  return finalStr.length <= MAX_IMAGE_URL_LEN ? finalStr : null;
}

function resolveProductPrimaryImage(product, siteBaseUrl) {
  const candidates = collectProductBaseImages(product);
  const colors = parseJsonSafe(product?.colors, []);
  if (Array.isArray(colors)) {
    for (const c of colors) {
      if (Array.isArray(c?.images)) {
        for (const img of c.images) candidates.push(img);
      }
      if (c?.image) candidates.push(c.image);
    }
  }
  for (const cand of candidates) {
    const resolved = resolvePublicImageUrl(cand, siteBaseUrl);
    if (resolved) return resolved;
  }
  return null;
}

export function buildStockPayloads(product, { retired = false, previousProduct = null, siteBaseUrl } = {}) {
  const records = [];
  const baseSku = `SK-${product.slug || product.id}`;
  const isAvailable = !retired && Boolean(product.isPublished) && Boolean(product.inStock);
  const primaryImageUrl = resolveProductPrimaryImage(product, siteBaseUrl);

  const options = parseJsonSafe(product.adeniumOptions, null);
  const optionEntries = options && typeof options === 'object' && !Array.isArray(options)
    ? Object.entries(options).filter(([, val]) => val != null && val !== '')
    : [];

  const emittedIds = new Set();

  if (optionEntries.length > 0) {
    for (const [variantName, opt] of optionEntries) {
      const variantKey = slugifyKey(variantName);
      const id = clampString(`product-${product.id}:${variantKey}:main`);
      const variantInStock = typeof opt === 'object' ? opt.inStock !== false : true;
      const quantity = isAvailable && variantInStock ? 1 : 0;
      const variantImageUrl = (typeof opt === 'object' ? resolvePublicImageUrl(opt?.image, siteBaseUrl) : null) || primaryImageUrl;
      emittedIds.add(id);
      records.push({
        type: 'stock',
        id,
        data: {
          sku: clampString(`${baseSku}-${variantKey}`),
          name: clampString(`${product.title || baseSku} (${variantName})`),
          ...(variantImageUrl ? { imageUrl: variantImageUrl } : {}),
          location: 'main',
          quantity,
        },
      });
    }
  } else {
    const id = clampString(`product-${product.id}:main`);
    emittedIds.add(id);
    records.push({
      type: 'stock',
      id,
      data: {
        sku: clampString(baseSku),
        name: clampString(product.title || baseSku),
        ...(primaryImageUrl ? { imageUrl: primaryImageUrl } : {}),
        location: 'main',
        quantity: isAvailable ? 1 : 0,
      },
    });
  }

  // Zero out any previously existing variants/default record that were removed
  if (previousProduct) {
    const prevPrimaryImage = resolveProductPrimaryImage(previousProduct, siteBaseUrl);
    const prevOptions = parseJsonSafe(previousProduct.adeniumOptions, null);
    const prevEntries = prevOptions && typeof prevOptions === 'object' && !Array.isArray(prevOptions)
      ? Object.entries(prevOptions).filter(([, val]) => val != null && val !== '')
      : [];
    if (prevEntries.length > 0) {
      for (const [variantName, prevOpt] of prevEntries) {
        const variantKey = slugifyKey(variantName);
        const prevId = clampString(`product-${previousProduct.id}:${variantKey}:main`);
        if (!emittedIds.has(prevId)) {
          const prevVarImg = (typeof prevOpt === 'object' ? resolvePublicImageUrl(prevOpt?.image, siteBaseUrl) : null) || prevPrimaryImage;
          records.push({
            type: 'stock',
            id: prevId,
            data: {
              sku: clampString(`SK-${previousProduct.slug || previousProduct.id}-${variantKey}`),
              name: clampString(`${previousProduct.title || previousProduct.slug} (${variantName})`),
              ...(prevVarImg ? { imageUrl: prevVarImg } : {}),
              location: 'main',
              quantity: 0,
            },
          });
        }
      }
    } else {
      const prevId = clampString(`product-${previousProduct.id}:main`);
      if (!emittedIds.has(prevId)) {
        records.push({
          type: 'stock',
          id: prevId,
          data: {
            sku: clampString(`SK-${previousProduct.slug || previousProduct.id}`),
            name: clampString(previousProduct.title || previousProduct.slug),
            ...(prevPrimaryImage ? { imageUrl: prevPrimaryImage } : {}),
            location: 'main',
            quantity: 0,
          },
        });
      }
    }
  }

  return records;
}

export function getOrderWireStatusAndAllowed(order, statusOverride = null) {
  if (statusOverride) {
    return { status: clampString(statusOverride), allowedStatuses: [] };
  }
  if (order?.status !== 'paid') {
    return { status: clampString((order?.status || 'pending').toLowerCase()), allowedStatuses: [] };
  }
  const ff = typeof order.fulfillmentStatus === 'string' ? order.fulfillmentStatus.trim() : '';
  if (!ff || ff.toLowerCase() === 'new') {
    return {
      status: 'paid',
      allowedStatuses: orderStages.map((s) => s.key.toLowerCase()),
    };
  }
  const idx = orderStageIndex(ff);
  const currentStage = orderStages[idx]?.key || 'Confirmed';
  const allowedStatuses = orderStages.slice(idx + 1).map((s) => s.key.toLowerCase());
  return {
    status: clampString(currentStage.toLowerCase()),
    allowedStatuses,
  };
}

export function buildOrderPayload(order, { customerId = null, statusOverride = null } = {}) {
  const rawItems = parseJsonSafe(order.itemsJson, []);
  const items = Array.isArray(rawItems)
    ? rawItems.map((item) => {
        const variantSuffix = item?.variant ? `-${slugifyKey(item.variant)}` : '';
        const sku = clampString(`SK-${item?.slug || item?.productId || 'item'}${variantSuffix}`);
        return {
          sku,
          quantity: toSafeInt(item?.qty, 1),
          unitMinor: toSafeInt(item?.unitAmount, 0),
        };
      })
    : [];

  const { status, allowedStatuses } = getOrderWireStatusAndAllowed(order, statusOverride);

  const data = {
    createdAt: toUtcIso(order.createdAt),
    status,
    allowedStatuses,
    ...(customerId ? { customerId: clampString(`customer-${customerId}`) } : {}),
    currency: clampString((order.currency || 'INR').toUpperCase().slice(0, 3), 'INR'),
    totalMinor: toSafeInt(order.total, 0),
    items,
  };

  return {
    type: 'order',
    id: clampString(`order-${order.id}`),
    data,
  };
}

export function buildCustomerPayload(customer) {
  return {
    type: 'customer',
    id: clampString(`customer-${customer.id}`),
    data: {
      createdAt: toUtcIso(customer.createdAt),
    },
  };
}

export async function resolveOrderCustomerId(tx, order) {
  const cleanPhone = String(order?.phone || '').replace(/\D/g, '').slice(-10);
  if (cleanPhone.length !== 10) return null;
  const customer = await tx.customer.findUnique({
    where: { phone: cleanPhone },
    select: { id: true },
  });
  return customer?.id || null;
}

export async function enqueueStrataSync(tx, entityType, entityId, data) {
  const type = clampString(entityType);
  const id = clampString(entityId);
  const canonicalDataJson = JSON.stringify(data);
  const dataHash = createHash('sha256').update(canonicalDataJson).digest('hex');

  const existing = await tx.strataSyncState.findUnique({
    where: { entityType_entityId: { entityType: type, entityId: id } },
  });

  if (existing && existing.lastHash === dataHash && existing.version >= 1) {
    return { enqueued: false, version: existing.version };
  }

  const nextVersion = (existing?.version || 0) + 1;
  const envelope = {
    type,
    id,
    version: nextVersion,
    data,
  };
  const payloadJson = JSON.stringify(envelope);
  if (Buffer.byteLength(payloadJson, 'utf8') >= MAX_PAYLOAD_BYTES) {
    throw new Error(`Strata sync payload exceeds 256 KiB limit for ${type}:${id}`);
  }

  await tx.strataSyncState.upsert({
    where: { entityType_entityId: { entityType: type, entityId: id } },
    update: { version: nextVersion, lastHash: dataHash },
    create: { entityType: type, entityId: id, version: nextVersion, lastHash: dataHash },
  });

  await tx.strataOutbox.create({
    data: {
      entityType: type,
      entityId: id,
      version: nextVersion,
      payloadJson,
      status: 'pending',
      attempts: 0,
      nextRetryAt: new Date(),
    },
  });

  return { enqueued: true, version: nextVersion };
}

export async function enqueueProductStockSync(tx, product, options = {}) {
  const records = buildStockPayloads(product, options);
  const results = [];
  for (const rec of records) {
    results.push(await enqueueStrataSync(tx, rec.type, rec.id, rec.data));
  }
  return results;
}

export async function enqueueOrderSync(tx, order, options = {}) {
  const customerId = options.customerId !== undefined
    ? options.customerId
    : await resolveOrderCustomerId(tx, order);
  const rec = buildOrderPayload(order, { customerId, statusOverride: options.statusOverride });
  return enqueueStrataSync(tx, rec.type, rec.id, rec.data);
}

export async function enqueueCustomerSync(tx, customer) {
  const rec = buildCustomerPayload(customer);
  return enqueueStrataSync(tx, rec.type, rec.id, rec.data);
}

export function computeBackoffMs(attempts, randomFn = Math.random) {
  const exp = Math.min(MAX_BACKOFF_MS, 1000 * Math.pow(2, Math.max(0, attempts - 1)));
  const jitter = Math.floor(randomFn() * Math.min(5000, Math.max(250, exp * 0.25)));
  return exp + jitter;
}

export async function flushStrataOutbox({
  prisma = defaultPrisma,
  config = getStrataConfig(),
  fetchImpl = fetch,
  timeoutMs = DEFAULT_TIMEOUT_MS,
  batchSize = 25,
  now = new Date(),
  randomFn = Math.random,
} = {}) {
  if (!config.enabled) {
    return { skipped: true, reason: config.reason, sent: 0, retried: 0, quarantined: 0, pausedAuth: false };
  }

  const dueItems = await prisma.strataOutbox.findMany({
    where: {
      status: 'pending',
      nextRetryAt: { lte: now },
    },
    orderBy: [{ version: 'asc' }, { createdAt: 'asc' }],
    take: batchSize,
  });

  let sent = 0;
  let retried = 0;
  let quarantined = 0;
  let pausedAuth = false;

  for (const item of dueItems) {
    if (pausedAuth) break;

    // Ensure strict per-record version ordering: do not send a newer version if an older one is not yet sent
    const earlierPending = await prisma.strataOutbox.findFirst({
      where: {
        entityType: item.entityType,
        entityId: item.entityId,
        version: { lt: item.version },
        status: { in: ['pending', 'processing', 'paused_auth'] },
      },
      select: { id: true, version: true },
    });
    if (earlierPending) continue;

    let response;
    let bodyText = '';
    try {
      response = await fetchImpl(config.url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${config.storeKey}`,
        },
        body: item.payloadJson,
        redirect: 'manual',
        signal: AbortSignal.timeout(timeoutMs),
      });
      bodyText = await response.text().catch(() => '');
    } catch (err) {
      const nextAttempts = item.attempts + 1;
      const delayMs = computeBackoffMs(nextAttempts, randomFn);
      await prisma.strataOutbox.update({
        where: { id: item.id },
        data: {
          attempts: nextAttempts,
          nextRetryAt: new Date(now.getTime() + delayMs),
          lastHttpStatus: null,
          lastError: clampString(err?.name === 'TimeoutError' ? 'Request timed out' : (err?.message || 'Network error')),
        },
      });
      retried++;
      continue;
    }

    if (response.status === 200) {
      const parsed = parseJsonSafe(bodyText, null);
      if (parsed && typeof parsed.applied === 'boolean') {
        await prisma.strataOutbox.update({
          where: { id: item.id },
          data: {
            status: 'sent',
            sentAt: new Date(),
            lastHttpStatus: 200,
            lastError: null,
          },
        });
        sent++;
        continue;
      }
      // Unexpected 200 body — treat as retryable unless malformed
      const nextAttempts = item.attempts + 1;
      const delayMs = computeBackoffMs(nextAttempts, randomFn);
      await prisma.strataOutbox.update({
        where: { id: item.id },
        data: {
          attempts: nextAttempts,
          nextRetryAt: new Date(now.getTime() + delayMs),
          lastHttpStatus: 200,
          lastError: 'Unexpected 200 response payload (missing applied boolean)',
        },
      });
      retried++;
      continue;
    }

    if (response.status === 401) {
      await prisma.strataOutbox.update({
        where: { id: item.id },
        data: {
          status: 'paused_auth',
          lastHttpStatus: 401,
          lastError: 'Authorization failed (401). Verify STRATA_STORE_KEY and resume.',
        },
      });
      console.error(`[strata-sync] Paused on HTTP 401 for ${item.entityType}:${item.entityId} v${item.version}. Check STRATA_STORE_KEY.`);
      pausedAuth = true;
      continue;
    }

    if (response.status === 429 || response.status >= 500) {
      const nextAttempts = item.attempts + 1;
      const delayMs = computeBackoffMs(nextAttempts, randomFn);
      await prisma.strataOutbox.update({
        where: { id: item.id },
        data: {
          attempts: nextAttempts,
          nextRetryAt: new Date(now.getTime() + delayMs),
          lastHttpStatus: response.status,
          lastError: `Temporary ERP error HTTP ${response.status}`,
        },
      });
      retried++;
      continue;
    }

    // Redirects (3xx) or permanent 4xx errors -> quarantine for review & replay
    await prisma.strataOutbox.update({
      where: { id: item.id },
      data: {
        status: 'quarantined',
        lastHttpStatus: response.status,
        lastError: clampString(`Permanent failure HTTP ${response.status}`),
      },
    });
    console.warn(`[strata-sync] Quarantined ${item.entityType}:${item.entityId} v${item.version} (HTTP ${response.status}).`);
    quarantined++;
  }

  return { skipped: false, sent, retried, quarantined, pausedAuth };
}

export async function resumePausedStrataOutbox(prisma = defaultPrisma) {
  const res = await prisma.strataOutbox.updateMany({
    where: { status: 'paused_auth' },
    data: { status: 'pending', nextRetryAt: new Date(), lastError: null },
  });
  return res.count;
}

let activeFlushPromise = null;
let pendingReschedule = false;

export function scheduleStrataSyncFlush() {
  const cfg = getStrataConfig();
  if (!cfg.enabled) return;

  if (activeFlushPromise) {
    pendingReschedule = true;
    return;
  }

  activeFlushPromise = Promise.resolve()
    .then(() => flushStrataOutbox())
    .catch((err) => {
      console.warn('[strata-sync] Background flush error:', err?.message || 'unknown');
    })
    .finally(() => {
      activeFlushPromise = null;
      if (pendingReschedule) {
        pendingReschedule = false;
        setTimeout(() => scheduleStrataSyncFlush(), 250);
      }
    });
}

export function getStrataOrderChangesUrl(syncUrl) {
  return new URL('/api/v1/order-changes', syncUrl).toString();
}

function mapWireStatusToCanonicalStage(wireStatus) {
  const clean = String(wireStatus || '').trim().toLowerCase();
  const stage = orderStages.find((s) => s.key.toLowerCase() === clean);
  return stage ? stage.key : null;
}

async function postOrderChangesAction({ url, storeKey, payload, fetchImpl = fetch, timeoutMs = DEFAULT_TIMEOUT_MS }) {
  return fetchImpl(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${storeKey}`,
    },
    body: JSON.stringify(payload),
    redirect: 'manual',
    signal: AbortSignal.timeout(timeoutMs),
  });
}

export async function pollStrataOrderChanges({
  prisma = defaultPrisma,
  config = getStrataConfig(),
  fetchImpl = fetch,
  timeoutMs = DEFAULT_TIMEOUT_MS,
} = {}) {
  if (!config.enabled) {
    return { skipped: true, reason: config.reason, polled: 0, applied: 0, rejected: 0, duplicates: 0, conflicts: 0 };
  }

  const orderChangesUrl = getStrataOrderChangesUrl(config.url);
  let pollResp;
  try {
    pollResp = await postOrderChangesAction({
      url: orderChangesUrl,
      storeKey: config.storeKey,
      payload: { action: 'poll' },
      fetchImpl,
      timeoutMs,
    });
  } catch (err) {
    return { skipped: false, error: err?.message || 'Poll request failed', polled: 0, applied: 0, rejected: 0, duplicates: 0, conflicts: 0 };
  }

  if (pollResp.status === 401) {
    console.error('[strata-sync] Order changes poll failed with HTTP 401. Check STRATA_STORE_KEY.');
    return { skipped: false, pausedAuth: true, polled: 0, applied: 0, rejected: 0, duplicates: 0, conflicts: 0 };
  }
  if (pollResp.status !== 200) {
    return { skipped: false, httpStatus: pollResp.status, polled: 0, applied: 0, rejected: 0, duplicates: 0, conflicts: 0 };
  }

  const pollText = await pollResp.text().catch(() => '');
  const pollJson = parseJsonSafe(pollText, null);
  const changes = Array.isArray(pollJson?.changes) ? pollJson.changes : [];

  let applied = 0;
  let rejected = 0;
  let duplicates = 0;
  let conflicts = 0;
  let shouldFlush = false;

  for (const cmd of changes) {
    const commandId = typeof cmd?.commandId === 'string' ? cmd.commandId.trim() : '';
    const rawOrderId = typeof cmd?.orderId === 'string' ? cmd.orderId.trim() : '';
    const cmdVersion = Number(cmd?.version);
    const requestedWireStatus = typeof cmd?.status === 'string' ? cmd.status.trim().toLowerCase() : '';
    if (!commandId || !rawOrderId) continue;

    const dbOrderId = rawOrderId.startsWith('order-') ? rawOrderId.slice(6) : rawOrderId;
    const syncEntityId = `order-${dbOrderId}`;

    let txOutcome;
    try {
      txOutcome = await prisma.$transaction(async (tx) => {
        const existingCmd = await tx.strataProcessedCommand.findUnique({ where: { commandId } });
        if (existingCmd) {
          return { action: 'duplicate' };
        }

        const order = await tx.order.findUnique({ where: { id: dbOrderId } });
        const syncState = await tx.strataSyncState.findUnique({
          where: { entityType_entityId: { entityType: 'order', entityId: syncEntityId } },
        });

        if (!order) {
          await tx.strataProcessedCommand.create({
            data: {
              commandId,
              orderId: dbOrderId,
              requestedStatus: requestedWireStatus || 'unknown',
              outcome: 'rejected',
              resultingVersion: null,
            },
          });
          return { action: 'reject' };
        }

        // Stale version check: never overwrite a newer website state
        if (syncState && Number.isFinite(cmdVersion) && syncState.version > cmdVersion) {
          const enqueued = await enqueueOrderSync(tx, order);
          await tx.strataProcessedCommand.create({
            data: {
              commandId,
              orderId: dbOrderId,
              requestedStatus: requestedWireStatus || 'unknown',
              outcome: 'conflict',
              resultingVersion: enqueued.version,
            },
          });
          return { action: 'conflict' };
        }

        const { allowedStatuses } = getOrderWireStatusAndAllowed(order);
        const canonicalStage = mapWireStatusToCanonicalStage(requestedWireStatus);
        if (!canonicalStage || !allowedStatuses.includes(requestedWireStatus)) {
          await tx.strataProcessedCommand.create({
            data: {
              commandId,
              orderId: dbOrderId,
              requestedStatus: requestedWireStatus || 'unknown',
              outcome: 'rejected',
              resultingVersion: syncState?.version ?? null,
            },
          });
          return { action: 'reject' };
        }

        const updatedOrder = await tx.order.update({
          where: { id: dbOrderId },
          data: { fulfillmentStatus: canonicalStage },
        });
        const enqueued = await enqueueOrderSync(tx, updatedOrder);
        await tx.strataProcessedCommand.create({
          data: {
            commandId,
            orderId: dbOrderId,
            requestedStatus: requestedWireStatus,
            outcome: 'applied',
            resultingVersion: enqueued.version,
          },
        });
        console.info(`[strata-sync] Applied ERP order status update: order=${dbOrderId} status=${canonicalStage} version=${enqueued.version} commandId=${commandId}`);
        return { action: 'applied' };
      });
    } catch (err) {
      // Transient DB/transaction error — do not reject; next 5s poll will retry
      console.warn(`[strata-sync] Transient error processing ERP command ${commandId}:`, err?.message || 'unknown');
      continue;
    }

    if (txOutcome.action === 'duplicate') {
      duplicates++;
      shouldFlush = true;
    } else if (txOutcome.action === 'conflict') {
      conflicts++;
      shouldFlush = true;
    } else if (txOutcome.action === 'applied') {
      applied++;
      shouldFlush = true;
    } else if (txOutcome.action === 'reject') {
      rejected++;
      try {
        await postOrderChangesAction({
          url: orderChangesUrl,
          storeKey: config.storeKey,
          payload: { action: 'reject', commandId },
          fetchImpl,
          timeoutMs,
        });
      } catch (err) {
        console.warn(`[strata-sync] Failed to send reject for command ${commandId}:`, err?.message || 'unknown');
      }
    }
  }

  if (shouldFlush) {
    await flushStrataOutbox({ prisma, config, fetchImpl, timeoutMs });
  }

  return { skipped: false, polled: changes.length, applied, rejected, duplicates, conflicts };
}

let activePollPromise = null;
export function scheduleStrataOrderChangesPoll() {
  const cfg = getStrataConfig();
  if (!cfg.enabled || activePollPromise) return;
  activePollPromise = Promise.resolve()
    .then(() => pollStrataOrderChanges())
    .catch((err) => {
      console.warn('[strata-sync] Order changes poll error:', err?.message || 'unknown');
    })
    .finally(() => {
      activePollPromise = null;
    });
}
