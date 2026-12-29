"use client";

import Link from "next/link";
import { business } from "../../lib/business.mjs";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { FiCreditCard, FiLock, FiShield } from "react-icons/fi";
import { useCart } from "../context/CartContext";
import { useCustomer } from "../context/CustomerContext";
import { useStoreSettings } from "../context/StoreSettingsContext";
import { calculateOrderDeliveryPaise, FREE_DELIVERY_THRESHOLD } from "../../lib/shipping.mjs";
import { getStateFromPincode, isProductDeliverableToLocation } from "../../lib/indian-regions.mjs";
import { EMPTY_ADDRESS_FIELDS, parseFullAddress, validateAddressFields } from "../../lib/address.mjs";
import AddressFields from "../components/AddressFields";
import { checkoutPost, loadRazorpay } from "../../lib/razorpay-checkout";
import { calculateDiscount } from "../../lib/discounts.mjs";
import { lineGstPaise, normalizeGstPercent, summarizeOrderGst } from "../../lib/gst.mjs";
import DiscountNudgeBanner from "../components/DiscountNudgeBanner";
import styles from "./page.module.css";

const money = paise => (paise / 100).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export default function CheckoutPage() {
  const router = useRouter();
  const { items, productsLoading, productsError, removePurchased } = useCart();
  const { customer, deliveryLocation } = useCustomer();
  const { deliverySettings, offersSettings } = useStoreSettings();
  const [form, setForm] = useState({ name: '', phone: '', email: '' });
  const [addressFields, setAddressFields] = useState(EMPTY_ADDRESS_FIELDS);
  const prefilledRef = useRef(false);

  useEffect(() => {
    const defaultPin = customer?.pincode || deliveryLocation?.pincode || '';
    const defaultState = customer?.state || deliveryLocation?.state || '';
    if (customer || defaultPin || defaultState) {
      setForm(current => ({
        ...current,
        name: current.name || customer?.name || '',
        phone: current.phone || customer?.phone || '',
        email: current.email || customer?.email || '',
      }));
      if (!prefilledRef.current && (customer?.address || defaultPin || defaultState)) {
        const parsed = parseFullAddress(customer?.address || '', {
          pincode: defaultPin,
          state: defaultState,
        });
        setAddressFields(parsed);
        if (customer?.address) prefilledRef.current = true;
      }
    }
  }, [customer, deliveryLocation]);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [pending, setPending] = useState(null);
  const [testMode, setTestMode] = useState(false);
  const attempt = useRef(null);
  const subtotal = items.reduce((sum, item) => sum + Math.round(Number(item.price) * 100) * item.qty, 0);
  const { totalGstPaise: totalGst, breakdown: gstBreakdown } = summarizeOrderGst(
    items.map(item => ({
      qty: item.qty,
      unitAmount: Math.round(Number(item.price) * 100),
      gstPercent: normalizeGstPercent(item.gstPercent),
      gstAmount: lineGstPaise(Math.round(Number(item.price) * 100), item.qty, item.gstPercent),
    }))
  );
  const discountRule = offersSettings?.discountRule;
  const subtotalRupees = Math.floor(subtotal / 100);
  const discountRupees = calculateDiscount(subtotalRupees, discountRule);
  const discountPaise = discountRupees * 100;
  const cleanPincode = /^\d{6}$/.test((addressFields.pincode || '').trim()) ? addressFields.pincode.trim() : '';
  const detectedState = addressFields.state || (cleanPincode ? getStateFromPincode(cleanPincode) : null) || deliveryLocation?.state || customer?.state || '';
  const outOfRegionItems = (cleanPincode || detectedState)
    ? items.filter(item => !isProductDeliverableToLocation(item, cleanPincode, detectedState).deliverable)
    : [];
  const shipping = calculateOrderDeliveryPaise(items, subtotal, deliverySettings, cleanPincode, detectedState);
  const total = Math.max(100, subtotal - discountPaise + totalGst + shipping);

  const [couponInput, setCouponInput] = useState('');
  const [appliedCoupon, setAppliedCoupon] = useState(null);
  const [couponMsg, setCouponMsg] = useState('');
  const [couponBusy, setCouponBusy] = useState(false);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      const ref = params.get('ref') || params.get('coupon');
      if (ref) {
        const clean = ref.toUpperCase().trim();
        setCouponInput(clean);
        validateCoupon(clean);
      }
    }
  }, []);

  const validateCoupon = async (codeToTest) => {
    const code = (codeToTest || couponInput).trim().toUpperCase();
    if (!code) return;
    setCouponBusy(true);
    setCouponMsg('');
    try {
      const res = await fetch(`/api/affiliate/coupon/validate?code=${encodeURIComponent(code)}`);
      const data = await res.json();
      if (res.ok && data.valid) {
        setAppliedCoupon(data);
        setCouponMsg(`✓ ${data.message || 'Coupon code applied!'}`);
      } else {
        setAppliedCoupon(null);
        setCouponMsg(data.message || 'Invalid or inactive coupon code.');
      }
    } catch {
      setCouponMsg('Could not validate coupon code.');
    } finally {
      setCouponBusy(false);
    }
  };

  const finish = useCallback((order, token) => {
    sessionStorage.setItem(`paid-order:${order.id}`, token);
    sessionStorage.removeItem('pending-checkout');
    removePurchased(order.id, order.items);
    router.replace(`/order-confirmation/${order.id}`);
  }, [removePurchased, router]);

  useEffect(() => {
    let active = true;
    let saved;
    try { saved = JSON.parse(sessionStorage.getItem('pending-checkout') || 'null'); } catch {}
    if (saved?.orderId && saved?.token) {
      setPending(saved);
      checkoutPost('/api/checkout/status', saved).then(result => {
        if (active && result.status === 'paid') finish(result.order, saved.token);
      }).catch(() => { if (active) setMessage('A previous checkout is awaiting confirmation. Check its payment status before paying again.'); });
    }
    return () => { active = false; };
  }, [finish]);

  const checkStatus = async () => {
    if (!pending) return;
    setBusy(true); setMessage('Checking your payment…');
    try {
      const result = await checkoutPost('/api/checkout/status', pending);
      if (result.status === 'paid') finish(result.order, pending.token);
      else setMessage('No completed payment is confirmed yet. You can retry checkout using the same order.');
    } catch (error) { setMessage(error.message); }
    finally { setBusy(false); }
  };

  const pay = async event => {
    event.preventDefault();
    if (busy || !items.length) return;
    const addrCheck = validateAddressFields(addressFields);
    if (!addrCheck.valid) {
      setMessage(addrCheck.error);
      return;
    }
    setBusy(true); setMessage('Preparing secure checkout…');
    try {
      if (pending) {
        const existing = await checkoutPost('/api/checkout/status', pending);
        if (existing.status === 'paid') { finish(existing.order, pending.token); return; }
      }
      const payload = {
        customer: {
          name: form.name,
          phone: form.phone,
          email: form.email,
          pincode: addressFields.pincode,
          address: addrCheck.formatted,
          state: detectedState || addressFields.state || undefined,
        },
        items: items.map(item => ({ slug: item.slug, qty: item.qty, variant: item.variant || null, color: item.color || null })),
        expectedTotal: total,
        couponCode: appliedCoupon?.couponCode || undefined
      };
      const fingerprint = JSON.stringify(payload);
      if (!attempt.current || attempt.current.fingerprint !== fingerprint) attempt.current = { fingerprint, token: !attempt.current && pending ? pending.token : `${crypto.randomUUID()}${crypto.randomUUID()}` };
      const token = attempt.current.token;
      // Check browser storage before opening a payment so the receipt can be recovered.
      sessionStorage.setItem('checkout-storage-check', 'ok'); sessionStorage.removeItem('checkout-storage-check');
      const Razorpay = await loadRazorpay();
      const result = await checkoutPost('/api/checkout/create', { ...payload, token });
      if (result.status === 'paid') { finish(result.order, token); return; }
      const session = { orderId: result.orderId, token };
      sessionStorage.setItem('pending-checkout', JSON.stringify(session));
      setPending(session); setTestMode(result.paymentMode === 'test');
      const checkout = new Razorpay({
        key: result.keyId, amount: result.amount, currency: result.currency,
        order_id: result.razorpayOrderId, name: business.name, description: `Order ${result.receipt}`,
        prefill: result.customer, theme: { color: '#2563EB' },
        handler: async payment => {
          setMessage('Confirming your payment with Razorpay…');
          try {
            const verified = await checkoutPost('/api/checkout/verify', { ...session, ...payment });
            if (verified.status === 'paid') finish(verified.order, token);
            else setMessage('Payment is awaiting capture. Use “Check payment status” before retrying.');
          } catch (error) { setMessage(`${error.message} Check payment status before paying again.`); }
          finally { setBusy(false); }
        },
        modal: { ondismiss: async () => {
          try {
            const status = await checkoutPost('/api/checkout/status', session);
            if (status.status === 'paid') { finish(status.order, token); return; }
            setMessage('Payment checkout was closed. Your cart is saved; retry when you are ready.');
          } catch { setMessage('Checkout closed. Check payment status before retrying.'); }
          finally { setBusy(false); }
        } },
      });
      checkout.on('payment.failed', () => setMessage('Payment failed. You can retry in Razorpay or close checkout. Your cart has been kept.'));
      setMessage(result.paymentMode === 'test' ? 'Razorpay test checkout is open. No real money will be charged.' : 'Complete your payment in Razorpay.');
      checkout.open();
    } catch (error) {
      if (error.code === 'restart_checkout' || error.status === 502) attempt.current = attempt.current ? { ...attempt.current, token: `${crypto.randomUUID()}${crypto.randomUUID()}` } : null;
      setMessage(error.message || 'Unable to start payment. Please try again.'); setBusy(false);
    }
  };

  return (
    <main className={styles.page}>
      <div className={styles.heading}><span><FiLock aria-hidden="true" />Secure checkout</span><h1>Complete Your Order</h1><p>Enter your delivery details and pay securely with Razorpay.</p></div>
      {productsLoading ? <p role="status">Loading your cart…</p> : productsError ? <p role="alert">Your cart could not be loaded. Refresh before checking out.</p> : <form onSubmit={pay}>
        <fieldset disabled={busy} className={styles.fields}>
          <div className={styles.checkoutLayout}>
            <div className={styles.leftCol}>
              <section className={styles.card}><h2><span>1</span>Delivery details</h2>
                {[
                  ['name', 'Full name', 'text', 'name'],
                  ['phone', 'Mobile number', 'tel', 'tel'],
                  ['email', 'Email (optional)', 'email', 'email'],
                ].map(([key, label, type, autoComplete]) => <label className={styles.label} key={key}>{label}<input type={type} autoComplete={autoComplete} required={key !== 'email'} maxLength={key === 'phone' ? 16 : key === 'name' ? 100 : 254} minLength={key === 'name' ? 2 : undefined} pattern={key === 'phone' ? '(\\+?91)?[6-9][0-9]{9}' : undefined} value={form[key]} onChange={event => setForm(current => ({ ...current, [key]: event.target.value }))} /></label>)}
                <div style={{ marginTop: '14px', paddingTop: '14px', borderTop: '1px solid #e2e8f0' }}>
                  <h3 style={{ margin: '0 0 12px', fontSize: '0.95rem', fontWeight: 700, color: '#0f172a' }}>Full Delivery Address</h3>
                  <AddressFields
                    value={addressFields}
                    onChange={setAddressFields}
                    idPrefix="checkout-addr"
                    disabled={busy}
                    required
                  />
                </div>
              </section>
            </div>
            <div className={styles.rightCol}>
              <section className={styles.card}><h2><span>2</span>Order summary</h2>
                {items.length > 0 && (
                  <div style={{ marginBottom: '1rem' }}>
                    <DiscountNudgeBanner subtotal={subtotal} />
                  </div>
                )}
                {!items.length ? <p className={styles.empty}>Your cart is empty. <Link href="/">Browse products</Link></p> : items.map(item => {
                  const itemRate = normalizeGstPercent(item.gstPercent);
                  const itemBase = Math.round(Number(item.price) * 100) * item.qty;
                  const itemGst = lineGstPaise(Math.round(Number(item.price) * 100), item.qty, itemRate);
                  return (
                    <div className={styles.line} key={JSON.stringify([item.slug, item.variant, item.color])}>
                      {item.image && <img src={item.image} alt="" />}
                      <div>
                        <strong>{item.title}</strong>
                        <span>
                          {item.variant ? `Size: ${item.variant} · ` : ''}
                          {item.color ? `Color: ${item.color} · ` : ''}
                          Qty: {item.qty}
                          {itemRate > 0 ? ` · GST ${itemRate}% (+₹${money(itemGst)})` : ''}
                        </span>
                      </div>
                      <strong>₹{money(itemBase)}</strong>
                    </div>
                  );
                })}
                {/* Affiliate Coupon Input */}
                <div className={styles.couponSection}>
                  <div className={styles.couponInputRow}>
                    <input
                      type="text"
                      placeholder="Coupon / Partner code..."
                      value={couponInput}
                      onChange={e => setCouponInput(e.target.value.toUpperCase())}
                      className={styles.couponInput}
                      aria-label="Partner coupon code"
                    />
                    <button
                      type="button"
                      disabled={couponBusy || !couponInput.trim()}
                      onClick={() => validateCoupon()}
                      className={styles.couponBtn}
                    >
                      {couponBusy ? 'Checking…' : 'Apply'}
                    </button>
                  </div>
                  {couponMsg && (
                    <p className={appliedCoupon ? styles.couponSuccess : styles.couponError}>
                      {couponMsg}
                    </p>
                  )}
                </div>

                <div className={styles.totals}>
                  <p><span>Items subtotal</span><strong>₹{money(subtotal)}</strong></p>
                  {totalGst > 0 && (
                    <p>
                      <span>
                        GST ({gstBreakdown.map(g => `${g.rate}%`).join(' + ')})
                      </span>
                      <strong>+₹{money(totalGst)}</strong>
                    </p>
                  )}
                  {discountPaise > 0 && (
                    <p style={{ color: '#16a34a' }}><span>Discount ({discountRule?.title || 'Offer'})</span><strong>-₹{money(discountPaise)}</strong></p>
                  )}
                  <p>
                    <span>Delivery {detectedState ? `(${detectedState})` : ''}</span>
                    <strong>{shipping === 0 ? 'FREE' : `₹${money(shipping)}`}</strong>
                  </p>
                  <p className={styles.total}><span>Total payable</span><strong>₹{money(total)}</strong></p>
                </div>
                {outOfRegionItems.length > 0 && (
                  <p role="alert" className={styles.couponError} style={{ marginTop: 10 }}>
                    Out of your delivery region: {outOfRegionItems.map(i => i.title).join(', ')} cannot be delivered to {cleanPincode || detectedState}.
                  </p>
                )}
                <p className={styles.hint}>One-time delivery charge applies per checkout order. Free delivery threshold (₹{(deliverySettings?.freeDeliveryThreshold ?? FREE_DELIVERY_THRESHOLD).toLocaleString('en-IN')}+) applies to store-default products.</p>
              </section>
              <button className={styles.pay} type="submit" disabled={!items.length || busy || outOfRegionItems.length > 0}><FiCreditCard aria-hidden="true" />{busy ? 'Processing…' : `Pay ₹${money(total)} with Razorpay`}</button>
            </div>
          </div>
        </fieldset>
      </form>}
      {message && <p className={styles.notice} role="status">{message}</p>}
      {pending && <button type="button" className={styles.statusButton} disabled={busy} onClick={checkStatus}>Check payment status</button>}
      {testMode && <p className={styles.test}>Test mode · no real money is charged</p>}
      <p className={styles.secure}><FiShield aria-hidden="true" />Orders are confirmed only after payment verification.</p>
    </main>
  );
}
