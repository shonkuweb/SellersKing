"use client";

import Link from "next/link";
import { whatsappUrl } from "../../../lib/business.mjs";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { FiCamera, FiCheck, FiCheckCircle, FiChevronDown, FiChevronLeft, FiChevronRight, FiHeart, FiImage, FiMapPin, FiMessageCircle, FiMinus, FiPackage, FiPlus, FiRefreshCw, FiTruck, FiX } from "react-icons/fi";
import { FaFacebookF, FaFire, FaStar, FaRegStar, FaTwitter } from "react-icons/fa";
import { useCategories } from "../../hooks/useCategories";
import { useCart } from "../../context/CartContext";
import { useCustomer } from "../../context/CustomerContext";
import { useStoreSettings } from "../../context/StoreSettingsContext";
import ProductCard from "../../components/ProductCard";
import PaymentMethods from "../../components/PaymentMethods";
import RichDescription from "../../components/RichDescription";
import { getStateFromPincode, isProductDeliverableToLocation, isProductVisibleToLocation } from "../../../lib/indian-regions.mjs";
import { resolveProductDeliveryPaise } from "../../../lib/shipping.mjs";
import { getCategoryPath } from "../../../lib/category-tree.mjs";
import { buildProductGalleryImages, normalizeProductColors } from "../../../lib/product-colors.mjs";
import styles from "./page.module.css";

const money = value => Number(value).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export default function ProductPage() {
  const categories = useCategories();
  const params = useParams();
  const slug = Array.isArray(params?.slug) ? params.slug[0] : params?.slug;
  const router = useRouter();
  const [qty, setQty] = useState(1);
  const [variantQtys, setVariantQtys] = useState({});
  const [selectedColor, setSelectedColor] = useState(null);
  const [favorite, setFavorite] = useState(false);
  const [shareUrl, setShareUrl] = useState('');
  const [pincode, setPincode] = useState('');
  const [deliveryMessage, setDeliveryMessage] = useState('');
  const [purchaseError, setPurchaseError] = useState('');
  const [activeImageIndex, setActiveImageIndex] = useState(0);
  const [touchStartX, setTouchStartX] = useState(null);
  const [showReviewModal, setShowReviewModal] = useState(false);
  const reviewDialogRef = useRef(null);
  const { addItem, products, productsLoading, productsError, showCartAfterAdd } = useCart();
  const { customer, deliveryLocation } = useCustomer();
  const { deliverySettings } = useStoreSettings();
  const product = products.find(item => item.slug === slug);

  useEffect(() => {
    setQty(1); setVariantQtys({}); setPurchaseError('');
    setActiveImageIndex(0);
    setShowReviewModal(false);
    setShareUrl(window.location.href);
    try { setFavorite((JSON.parse(localStorage.getItem('sellersking-wishlist') || localStorage.getItem('nursery-wishlist') || '[]')).includes(slug)); }
    catch { setFavorite(false); }

    const prodColors = Array.isArray(product?.colors) ? product.colors : [];
    if (prodColors.length > 0) {
      const firstAvail = prodColors.find(c => c.inStock !== false) || prodColors[0];
      setSelectedColor(firstAvail?.name || null);
    } else {
      setSelectedColor(null);
    }

    const activePin = customer?.pincode || deliveryLocation?.pincode || '';
    const activeState = customer?.state || deliveryLocation?.state || '';
    if ((activePin || activeState) && product) {
      if (activePin) setPincode(activePin);
      const check = isProductDeliverableToLocation(product, activePin, activeState);
      if (check.deliverable) {
        const feePaise = resolveProductDeliveryPaise(product, activePin, activeState);
        const feeText = feePaise !== null
          ? (feePaise === 0 ? ' (Delivery: FREE)' : ` (Delivery charge: ₹${(feePaise / 100).toLocaleString('en-IN')})`)
          : '';
        setDeliveryMessage(`✓ Available for delivery to ${activePin || activeState}${activePin && activeState ? `, ${activeState}` : ''}!${feeText}`);
      } else {
        setDeliveryMessage(`⚠️ ${check.message || 'Out of your delivery region.'}`);
      }
    } else {
      setPincode('');
      setDeliveryMessage('');
    }
  }, [slug, customer, deliveryLocation, product]);

  useEffect(() => {
    const dialog = reviewDialogRef.current;
    if (!dialog) return;
    if (showReviewModal) {
      const prevOverflow = document.body.style.overflow;
      document.body.style.overflow = 'hidden';
      if (!dialog.open) dialog.showModal();
      return () => {
        if (dialog.open) dialog.close();
        document.body.style.overflow = prevOverflow;
      };
    } else if (dialog.open) {
      dialog.close();
    }
  }, [showReviewModal]);

  if (productsLoading) return <main className={styles.message} role="status">Loading product…</main>;
  if (productsError) return <main className={styles.message} role="alert">Unable to load this product. Please refresh to try again.</main>;
  if (!product) return <main className={styles.message}><h1>Product not found</h1><Link href="/">Back to store</Link></main>;

  const category = categories.find(item => item.id === product.categoryId);
  const categoryPath = getCategoryPath(product.categoryId, categories);
  const discount = Number(product.oldPrice) > Number(product.price) ? Math.round((Number(product.oldPrice) - Number(product.price)) / Number(product.oldPrice) * 100) : 0;
  const variants = Object.entries(product.adeniumOptions || {}).filter(([, price]) => price !== '' && price != null);
  const related = products
    .filter(item => item.categoryId === product.categoryId && item.id !== product.id && isProductVisibleToLocation(item, deliveryLocation))
    .slice(0, 4);
  const rating = product.demoMetrics ? 4.4 : Number(product.rating);
  const reviewCount = product.demoMetrics ? 110 : product.reviews;
  const colors = normalizeProductColors(product.colors);
  const activeColorObj = colors.find(c => c.name === selectedColor);
  const { activeImages: images } = buildProductGalleryImages(product, selectedColor);
  const safeImageIndex = images.length > 0 ? Math.min(activeImageIndex, images.length - 1) : 0;

  const handleSelectColor = (colorName) => {
    setSelectedColor(colorName);
    setActiveImageIndex(0);
  };

  const handleTouchStart = e => {
    setTouchStartX(e.touches[0].clientX);
  };

  const handleTouchEnd = e => {
    if (touchStartX === null) return;
    const diff = touchStartX - e.changedTouches[0].clientX;
    if (Math.abs(diff) > 40 && images.length > 1) {
      if (diff > 0) {
        setActiveImageIndex(current => (current + 1) % images.length);
      } else {
        setActiveImageIndex(current => (current - 1 + images.length) % images.length);
      }
    }
    setTouchStartX(null);
  };
  const productReviews = Array.isArray(product.productReviews)
    ? product.productReviews.filter(item => item && (item.image || item.text))
    : [];
  const reviewPhotoCount = productReviews.filter(item => item.image).length;
  const gstPercent = Number(product.gstPercent) || 0;
  const highlights = [
    [product.replacementInfo, FiRefreshCw], [product.deliveryInfo, FiTruck],
    [product.supportInfo, FiMessageCircle], [product.packagingInfo, FiPackage],
  ].filter(([text]) => text);

  const toggleFavorite = () => {
    const next = !favorite;
    setFavorite(next);
    try {
      const saved = JSON.parse(localStorage.getItem('sellersking-wishlist') || localStorage.getItem('nursery-wishlist') || '[]');
      localStorage.setItem('sellersking-wishlist', JSON.stringify(next ? [...new Set([...saved, slug])] : saved.filter(item => item !== slug)));
    } catch {}
  };

  const addSelection = () => {
    setPurchaseError('');
    if (!product.inStock) return false;
    if (colors.length > 0) {
      if (!selectedColor) {
        setPurchaseError('Please select a color for this product.');
        return false;
      }
      const chosen = colors.find(c => c.name === selectedColor);
      if (chosen && chosen.inStock === false) {
        setPurchaseError(`The color "${selectedColor}" is currently sold out. Please select an available color.`);
        return false;
      }
    }
    const activePin = (pincode && /^[1-9][0-9]{5}$/.test(pincode) ? pincode : deliveryLocation?.pincode) || '';
    const activeState = (activePin ? getStateFromPincode(activePin) : null) || deliveryLocation?.state || '';
    if (activePin || activeState) {
      const check = isProductDeliverableToLocation(product, activePin, activeState);
      if (!check.deliverable) {
        setPurchaseError(check.message || 'Out of your delivery region.');
        return false;
      }
    }
    if (variants.length) {
      const selected = Object.entries(variantQtys).filter(([variant, quantity]) => {
        if (!quantity || quantity <= 0) return false;
        const val = product.adeniumOptions?.[variant];
        const isAvailable = typeof val === 'object' && val !== null ? val.inStock !== false : true;
        return isAvailable;
      });
      if (!selected.length) { setPurchaseError('Please select at least one available size or option.'); return false; }
      selected.forEach(([variant, quantity]) => addItem(product.slug, quantity, variant, selectedColor));
    } else addItem(product.slug, qty, undefined, selectedColor);
    return true;
  };

  const checkDelivery = event => {
    event.preventDefault();
    if (!product.inStock) { setDeliveryMessage('This product is currently sold out.'); return; }
    const detectedState = getStateFromPincode(pincode);
    const check = isProductDeliverableToLocation(product, pincode, detectedState);
    if (!check.deliverable) {
      setDeliveryMessage(check.message || `Out of your delivery region (${pincode}).`);
    } else {
      const feePaise = resolveProductDeliveryPaise(product, pincode, detectedState);
      const feeNote = feePaise !== null
        ? (feePaise === 0 ? ' · Delivery: FREE' : ` · Delivery fee: ₹${(feePaise / 100).toLocaleString('en-IN')}`)
        : '';
      setDeliveryMessage(`✓ Delivery available to ${pincode}${detectedState ? ` (${detectedState})` : ''}${feeNote}!${product.deliveryNote ? ` ${product.deliveryNote}` : ''}`);
    }
  };

  return (
    <main className={styles.page}>
      <nav className={styles.breadcrumbs} aria-label="Breadcrumb">
        <Link href="/">Home</Link>
        <span>/</span>
        {categoryPath.length > 0 ? (
          categoryPath.map(cat => (
            <span key={cat.id} style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
              <Link href={`/category/${cat.slug}`}>{cat.name}</Link>
              <span>/</span>
            </span>
          ))
        ) : category ? (
          <>
            <Link href={`/category/${category.slug}`}>{category.name}</Link>
            <span>/</span>
          </>
        ) : null}
        <span>{product.title}</span>
      </nav>
      <div className={styles.layout}>
        {images.length > 1 ? (
          <div
            className={styles.carouselContainer}
            role="region"
            aria-label={`${product.title} image gallery`}
            onTouchStart={handleTouchStart}
            onTouchEnd={handleTouchEnd}
          >
            <div className={styles.productImage}>
              <img src={images[safeImageIndex]} alt={`${product.title}${selectedColor ? ` (${selectedColor})` : ''} - photo ${safeImageIndex + 1}`} />
            </div>
            <button
              type="button"
              className={`${styles.carouselBtn} ${styles.prevBtn}`}
              aria-label="Previous image"
              onClick={() => setActiveImageIndex(current => (current - 1 + images.length) % images.length)}
            >
              <FiChevronLeft aria-hidden="true" />
            </button>
            <button
              type="button"
              className={`${styles.carouselBtn} ${styles.nextBtn}`}
              aria-label="Next image"
              onClick={() => setActiveImageIndex(current => (current + 1) % images.length)}
            >
              <FiChevronRight aria-hidden="true" />
            </button>
            <div className={styles.carouselDots} role="tablist" aria-label="Image selection">
              {images.map((_, idx) => (
                <button
                  key={idx}
                  type="button"
                  role="tab"
                  aria-selected={idx === safeImageIndex}
                  aria-label={`Show image ${idx + 1}`}
                  className={`${styles.carouselDot} ${idx === safeImageIndex ? styles.carouselDotActive : ''}`}
                  onClick={() => setActiveImageIndex(idx)}
                />
              ))}
            </div>
            {/* Desktop thumbnails selector */}
            <div className={styles.desktopThumbnails} aria-hidden="true">
              {images.map((img, idx) => (
                <button
                  key={idx}
                  type="button"
                  className={`${styles.desktopThumbBtn} ${idx === safeImageIndex ? styles.desktopThumbBtnActive : ''}`}
                  onClick={() => setActiveImageIndex(idx)}
                  tabIndex={-1}
                >
                  <img src={img} alt="" />
                </button>
              ))}
            </div>
          </div>
        ) : (
          <div className={styles.productImage}>
            {images[0] ? <img src={images[0]} alt={selectedColor ? `${product.title} (${selectedColor})` : product.title} /> : <span><FiImage aria-hidden="true" />No product image</span>}
          </div>
        )}
        <section className={styles.details} aria-labelledby="product-title">
          <div className={styles.titleRow}>
            <div className={styles.titleHeadingGroup}>
              <h1 id="product-title">{product.title}</h1>
              {product.brandName && (
                <span className={styles.brandHighlightBadge}>{product.brandName}</span>
              )}
            </div>
            <button type="button" className={`${styles.favorite} ${favorite ? styles.saved : ''}`} aria-label={favorite ? 'Remove from wishlist' : 'Save to wishlist'} aria-pressed={favorite} onClick={toggleFavorite}><FiHeart /></button>
          </div>
          {product.soldLast24Hours > 0 && <p className={styles.sold}><FaFire aria-hidden="true" />{product.soldLast24Hours} sold in the last 24 hours</p>}
          <div className={styles.share}><span>Share this:</span><a href={`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(shareUrl)}`} target="_blank" rel="noopener noreferrer" aria-label="Share on Facebook"><FaFacebookF /></a><a href={`https://twitter.com/intent/tweet?url=${encodeURIComponent(shareUrl)}&text=${encodeURIComponent(product.title)}`} target="_blank" rel="noopener noreferrer" aria-label="Share on Twitter"><FaTwitter /></a></div>
          <div className={styles.rating}>
            {reviewCount > 0 ? <><span className={styles.stars} aria-hidden="true">{[1, 2, 3, 4, 5].map(star => star <= Math.round(rating) ? <FaStar key={star} /> : <FaRegStar key={star} />)}</span><span><strong>{rating.toFixed(1)}</strong> | {reviewCount} reviews</span>{product.demoMetrics && <span className={styles.demo}>Demo</span>}</> : <span className={styles.noReviews}>No reviews yet</span>}
          </div>
          <div className={styles.price}><strong>Rs. {money(product.price)}</strong>{discount > 0 && <><del>Rs. {money(product.oldPrice)}</del><span>{discount}% OFF</span></>}{gstPercent > 0 && <span className={styles.gstBadge}>+ {gstPercent}% GST</span>}</div>
          {variants.length > 0 ? (
            <div className={styles.sizeSection} aria-label="Available sizes">
              <span className={styles.sizeLabel}>Available Sizes:</span>
              <div className={styles.sizeBadgesWrap}>
                {variants.map(([variantName, val]) => {
                  const isAvailable = typeof val === 'object' && val !== null ? val.inStock !== false : true;
                  return (
                    <span
                      key={variantName}
                      className={`${styles.sizeBadge} ${!isAvailable ? styles.sizeBadgeSoldOut : ''}`}
                      title={!isAvailable ? `${variantName} is currently Sold Out` : `${variantName} is In Stock`}
                    >
                      {variantName}
                      {!isAvailable && <span className={styles.sizeSoldOutDot}>(Sold Out)</span>}
                    </span>
                  );
                })}
              </div>
            </div>
          ) : product.size ? (
            <div className={styles.sizeSection} aria-label={`Product size: ${product.size}`}>
              <span className={styles.sizeLabel}>Size:</span>
              <span className={styles.sizeBadge}>{product.size}</span>
            </div>
          ) : null}
          {colors.length > 0 && (
            <div className={styles.colorSection} aria-label="Available colors">
              <div className={styles.colorHeader}>
                <span className={styles.colorLabel}>
                  Color: <strong>{selectedColor || 'Choose a color'}</strong>
                </span>
                {activeColorObj?.inStock === false && (
                  <span className={styles.colorSoldOutNote}>(Currently Sold Out)</span>
                )}
              </div>
              <div className={styles.colorSwatchesWrap}>
                {colors.map((c) => {
                  const isSelected = selectedColor === c.name;
                  const isAvailable = c.inStock !== false;
                  const thumbImg = c.images?.[0] || c.image;
                  const photoCount = c.images?.length || (c.image ? 1 : 0);
                  return (
                    <button
                      key={c.id || c.name}
                      type="button"
                      className={`${styles.colorChip} ${isSelected ? styles.colorChipSelected : ''} ${!isAvailable ? styles.colorChipSoldOut : ''}`}
                      onClick={() => handleSelectColor(c.name)}
                      title={`${c.name}${!isAvailable ? ' (Sold Out)' : ''}${photoCount > 0 ? ` • ${photoCount} photo${photoCount > 1 ? 's' : ''}` : ''}`}
                      aria-label={`Select color ${c.name}`}
                      aria-pressed={isSelected}
                    >
                      {thumbImg ? (
                        <img src={thumbImg} alt="" className={styles.colorChipImg} />
                      ) : (
                        <span
                          className={styles.colorChipDot}
                          style={{ backgroundColor: c.hex || '#e2e8f0' }}
                        />
                      )}
                      <span className={styles.colorChipName}>{c.name}</span>
                      {isSelected && <FiCheck className={styles.colorChipCheck} aria-hidden="true" />}
                      {!isAvailable && <span className={styles.colorChipSoldOutBadge}>Sold Out</span>}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
          {product.demoMetrics && <p className={styles.viewers}><span className={styles.dot} /><span><strong>14</strong> people are viewing this right now</span><span className={styles.demo}>Demo</span></p>}
          {product.shippingScope === 'states' && product.deliveryStates && (
            <div style={{ fontSize: '0.84rem', color: '#0369a1', background: '#f0f9ff', border: '1px solid #bae6fd', padding: '0.45rem 0.75rem', borderRadius: '6px', margin: '0.6rem 0', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
              <span>🚚</span> <span><strong>Regional Availability:</strong> Ships to {product.deliveryStates} only.</span>
            </div>
          )}
          {product.shippingScope === 'pincodes' && product.deliveryPincodes && (
            <div style={{ fontSize: '0.84rem', color: '#0369a1', background: '#f0f9ff', border: '1px solid #bae6fd', padding: '0.45rem 0.75rem', borderRadius: '6px', margin: '0.6rem 0', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
              <span>📍</span> <span><strong>Select Pincodes Only:</strong> Check below to see if your location is supported.</span>
            </div>
          )}
          <form className={styles.delivery} onSubmit={checkDelivery}>
            <label htmlFor="delivery-pincode"><FiMapPin aria-hidden="true" />Check delivery & availability</label>
            <div><input id="delivery-pincode" placeholder="Enter Pincode" inputMode="numeric" pattern="[1-9][0-9]{5}" maxLength={6} required title="Enter a valid six-digit Indian pincode" value={pincode} onChange={event => { setPincode(event.target.value.replace(/\D/g, '')); setDeliveryMessage(''); }} /><button type="submit">Check</button></div>
            {deliveryMessage && <p role="status">{deliveryMessage}<a href={whatsappUrl(`Hello, please confirm delivery of ${product.title} to ${pincode}.`)} target="_blank" rel="noopener noreferrer">Contact support</a></p>}
          </form>
          {variants.length ? (
            <div className={styles.variants}>
              <div className={styles.variantsHeader}>
                <h2 className={styles.variantsTitle}>Select Available Sizes</h2>
                <span className={styles.variantsSubtitle}>You can choose multiple sizes for this product:</span>
              </div>
              <div className={styles.variantsList}>
                {variants.map(([variant, val]) => {
                  const price = typeof val === 'object' && val !== null ? val.price : val;
                  const isAvailable = typeof val === 'object' && val !== null ? val.inStock !== false : true;
                  const q = variantQtys[variant] || 0;
                  return (
                    <div
                      key={variant}
                      className={`${styles.variantCard} ${!isAvailable ? styles.variantCardSoldOut : q > 0 ? styles.variantCardSelected : ''}`}
                    >
                      <div className={styles.variantDetails}>
                        <strong className={styles.variantName}>{variant}</strong>
                        <span className={styles.variantPrice}>Rs. {money(price)}</span>
                        {!isAvailable ? (
                          <span className={styles.badgeSoldOut}>Sold Out</span>
                        ) : (
                          <span className={styles.badgeInStock}>● In Stock</span>
                        )}
                      </div>
                      <div className={styles.quantity}>
                        <button
                          type="button"
                          aria-label={`Decrease ${variant} quantity`}
                          disabled={!isAvailable || q <= 0}
                          onClick={() => setVariantQtys(current => ({ ...current, [variant]: Math.max(0, (current[variant] || 0) - 1) }))}
                        >
                          <FiMinus />
                        </button>
                        <strong className={q > 0 ? styles.activeQty : ''}>{q}</strong>
                        <button
                          type="button"
                          aria-label={`Increase ${variant} quantity`}
                          disabled={!isAvailable}
                          onClick={() => setVariantQtys(current => ({ ...current, [variant]: (current[variant] || 0) + 1 }))}
                        >
                          <FiPlus />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ) : (
            <div className={styles.quantityRow}>
              <strong>Qty:</strong>
              <div className={styles.quantity}>
                <button type="button" aria-label="Decrease quantity" disabled={qty <= 1} onClick={() => setQty(current => Math.max(1, current - 1))}><FiMinus /></button>
                <output aria-live="polite">{qty}</output>
                <button type="button" aria-label="Increase quantity" onClick={() => setQty(current => current + 1)}><FiPlus /></button>
              </div>
            </div>
          )}
          {purchaseError && <p role="alert" className={styles.error}>{purchaseError}</p>}
          <div className={styles.buttons}>
            <button
              type="button"
              disabled={!product.inStock}
              onClick={() => { if (addSelection()) showCartAfterAdd(); }}
            >
              {product.inStock ? (variants.length ? 'Add Selected to Cart' : 'Add to Cart') : 'Sold Out'}
            </button>
            <button
              type="button"
              disabled={!product.inStock}
              onClick={() => { if (addSelection()) router.push('/checkout'); }}
            >
              Buy It Now
            </button>
          </div>
          <div className={styles.productReviewBar}>
            <button
              type="button"
              className={styles.productReviewBtn}
              onClick={() => setShowReviewModal(true)}
            >
              <FiCamera aria-hidden="true" />
              <span>Product Review</span>
              {reviewPhotoCount > 0 ? (
                <span className={styles.reviewPhotoBadge}>
                  {reviewPhotoCount} Real {reviewPhotoCount === 1 ? 'Photo' : 'Photos'}
                </span>
              ) : productReviews.length > 0 ? (
                <span className={styles.reviewPhotoBadge}>
                  {productReviews.length} Verified
                </span>
              ) : null}
            </button>
          </div>
          <PaymentMethods />
          {highlights.length > 0 && <div className={styles.highlights}>{highlights.map(([text, Icon], index) => <div key={index}><Icon aria-hidden="true" /><span>{text}</span></div>)}</div>}
          <div className={styles.accordions}>
            {[['Product Description', product.description], ['Specifications & Details', product.plantCare]].map(([title, content], index) => (
              <details key={`${product.id}-${title}`} open={index === 0}>
                <summary>{title}<FiChevronDown aria-hidden="true" /></summary>
                <div style={{ padding: '0 0 12px' }}>
                  <RichDescription content={content} />
                </div>
              </details>
            ))}
            <details key={`${product.id}-delivery-returns`}>
              <summary>Delivery &amp; Returns<FiChevronDown aria-hidden="true" /></summary>
              <div className={styles.deliveryReturnsBody}>
                {product.deliveryReturns && product.deliveryReturns.trim() ? (
                  <RichDescription content={product.deliveryReturns} />
                ) : (
                  <div className={styles.policySummaryList}>
                    <div className={styles.policySummaryItem}>
                      <FiTruck aria-hidden="true" className={styles.policySummaryIcon} />
                      <div>
                        <strong>Shipping &amp; Delivery</strong>
                        <p>
                          Dispatched within 24–48 hours. Estimated delivery is 2–4 business days (West Bengal &amp; Eastern zones), 3–5 days (Metro cities), and 4–7 days (Rest of India).
                          {deliverySettings && typeof deliverySettings.deliveryCharge === 'number' && typeof deliverySettings.freeDeliveryThreshold === 'number' && (
                            <>
                              {' '}Standard shipping is ₹{deliverySettings.deliveryCharge.toLocaleString('en-IN')}
                              {deliverySettings.freeDeliveryThreshold > 0
                                ? ` (free on orders of ₹${deliverySettings.freeDeliveryThreshold.toLocaleString('en-IN')} or more)`
                                : ''}
                              , with exact rates confirmed at checkout.
                            </>
                          )}
                        </p>
                      </div>
                    </div>
                    <div className={styles.policySummaryItem}>
                      <FiRefreshCw aria-hidden="true" className={styles.policySummaryIcon} />
                      <div>
                        <strong>Returns &amp; Replacements</strong>
                        <p>
                          7-day return or replacement for defective, damaged, or incorrect items. For transit damage, please share photos or an unboxing video within 48 hours of delivery. Approved refunds are processed within 5–7 business days to your original payment method.
                        </p>
                      </div>
                    </div>
                  </div>
                )}
                <div className={styles.policyLinksRow}>
                  <Link href="/shipping-and-delivery">Shipping &amp; Delivery Policy</Link>
                  <Link href="/cancellation-and-refund">Cancellation &amp; Refund Policy</Link>
                </div>
              </div>
            </details>
          </div>
        </section>
      </div>
      {related.length > 0 && <section className={styles.related}><h2>You May Also Like</h2><div>{related.map(item => <ProductCard key={item.id} product={item} />)}</div></section>}
      <dialog
        ref={reviewDialogRef}
        className={styles.reviewDialog}
        aria-labelledby="product-review-modal-title"
        onCancel={event => {
          event.preventDefault();
          setShowReviewModal(false);
        }}
        onClick={event => {
          if (event.target === event.currentTarget) {
            setShowReviewModal(false);
          }
        }}
      >
        <div className={styles.reviewModalCard}>
          <header className={styles.reviewModalHeader}>
            <div>
              <span className={styles.reviewModalEyebrow}>VERIFIED REAL PRODUCT</span>
              <h2 id="product-review-modal-title">Product Review — {product.title}</h2>
            </div>
            <button
              type="button"
              className={styles.reviewModalCloseBtn}
              aria-label="Close product review"
              onClick={() => setShowReviewModal(false)}
            >
              <FiX aria-hidden="true" />
            </button>
          </header>

          <div className={styles.reviewModalBody}>
            {productReviews.length > 0 ? (
              <div className={styles.reviewItemsGrid}>
                {productReviews.map((rev, idx) => (
                  <article key={rev.id || idx} className={styles.reviewCardItem}>
                    {rev.image && (
                      <div className={styles.reviewRealImageWrap}>
                        <img
                          src={rev.image}
                          alt={`Real product photo of ${product.title} (${idx + 1})`}
                          className={styles.reviewRealImage}
                        />
                      </div>
                    )}
                    <div className={styles.reviewCardContent}>
                      <span className={styles.verifiedTag}>
                        <FiCheckCircle aria-hidden="true" />
                        <span>Verified Real Image &amp; Review</span>
                      </span>
                      {rev.text ? (
                        <p className={styles.reviewCardText}>{rev.text}</p>
                      ) : (
                        <p className={styles.reviewCardTextMuted}>Actual product inspection photograph uploaded by SellersKing.</p>
                      )}
                    </div>
                  </article>
                ))}
              </div>
            ) : (
              <div className={styles.reviewEmptyState}>
                <FiCamera aria-hidden="true" />
                <p>No real product review photos have been uploaded for this product yet.</p>
              </div>
            )}
          </div>
        </div>
      </dialog>
    </main>
  );
}
