"use client";

import { useEffect, useRef, useState } from "react";
import imageCompression from "browser-image-compression";
import {
  FiArrowDown,
  FiArrowUp,
  FiBox,
  FiCheck,
  FiCopy,
  FiEdit2,
  FiGrid,
  FiImage,
  FiList,
  FiPlus,
  FiSearch,
  FiTag,
  FiTrash2,
  FiUpload,
  FiX
} from "react-icons/fi";
import { MdDragIndicator } from "react-icons/md";
import { useCategories } from "../../hooks/useCategories";
import { buildCategoryTree, flattenCategoryTree } from "../../../lib/category-tree.mjs";
import { INDIAN_STATES, parseChargeMap } from "../../../lib/indian-regions.mjs";
import { DEFAULT_PRODUCT_HIGHLIGHTS, HIGHLIGHT_FIELD_META } from "../../../lib/product-highlights.mjs";
import { parseProductReviews } from "../../../lib/product-reviews.mjs";
import { MAX_SEARCH_KEYWORDS, parseSearchKeywords, productMatchesSearch } from "../../../lib/product-search.mjs";
import { collectColorImages, MAX_COLOR_IMAGES, MAX_PRODUCT_IMAGES, PRODUCT_IMAGE_FIELDS } from "../../../lib/product-colors.mjs";
import RichDescription from "../../components/RichDescription";
import styles from "./CategoriesPanel.module.css";
import invStyles from "./InventoryPanel.module.css";

const blank = {
  title: "",
  brandName: "",
  searchKeywords: [],
  categoryId: "",
  categoryIds: [],
  shippingScope: "all_india",
  deliveryStates: "",
  deliveryPincodes: "",
  deliveryCharge: "",
  stateDeliveryCharges: {},
  pincodeDeliveryCharges: {},
  price: "",
  oldPrice: "",
  gstPercent: "0",
  rewardCoins: "0",
  size: "",
  sizes: [],
  colors: [],
  productReviews: [],
  description: "",
  image: "",
  image2: "",
  image3: "",
  image4: "",
  inStock: true,
  plantCare: "",
  deliveryReturns: "",
  deliveryNote: "",
  replacementInfo: "",
  deliveryInfo: "",
  supportInfo: "",
  packagingInfo: "",
  soldLast24Hours: "",
  demoMetrics: true,
};

export default function InventoryPanel() {
  const categories = useCategories();
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [form, setForm] = useState(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [saving, setSaving] = useState(false);
  const [processing, setProcessing] = useState(false);
  const [updatingStockId, setUpdatingStockId] = useState(null);
  const [draggingImageSlot, setDraggingImageSlot] = useState(null);
  const [isDraggingGallery, setIsDraggingGallery] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCatFilter, setSelectedCatFilter] = useState("");
  const [stockFilter, setStockFilter] = useState("all"); // 'all' | 'in_stock' | 'sold_out'
  const [viewMode, setViewMode] = useState("grid"); // 'grid' | 'list'
  const [draggedProdId, setDraggedProdId] = useState(null);
  const [dragOverProdId, setDragOverProdId] = useState(null);
  const [dropPosition, setDropPosition] = useState(null); // 'before' | 'after'
  const [reordering, setReordering] = useState(false);
  const [highlightOptions, setHighlightOptions] = useState(DEFAULT_PRODUCT_HIGHLIGHTS);
  const [brandOptions, setBrandOptions] = useState([]);
  const [keywordDraft, setKeywordDraft] = useState("");
  const [bulkStateFee, setBulkStateFee] = useState("");
  const [newStateChargeName, setNewStateChargeName] = useState("");
  const [newStateChargeFee, setNewStateChargeFee] = useState("");
  const [newPinCode, setNewPinCode] = useState("");
  const [newPinFee, setNewPinFee] = useState("");
  const [descPreviewMode, setDescPreviewMode] = useState(false);

  const imageSlotRefs = useRef([]);
  const multiImageRef = useRef(null);
  const nameRef = useRef(null);
  const descRef = useRef(null);
  const imageVersion = useRef(0);

  const applyDescriptionTag = (openTag, closeTag, defaultInner = "Text") => {
    const el = descRef.current;
    const current = String(form?.description || "");
    if (!el || typeof el.selectionStart !== "number") {
      change("description", `${current}${current ? "\n" : ""}${openTag}${defaultInner}${closeTag}`);
      return;
    }
    const start = el.selectionStart;
    const end = el.selectionEnd;
    const selected = current.slice(start, end);
    const inner = selected || defaultInner;
    const next = `${current.slice(0, start)}${openTag}${inner}${closeTag}${current.slice(end)}`;
    change("description", next);
    setDescPreviewMode(false);
    requestAnimationFrame(() => {
      el.focus();
      const cursorPos = start + openTag.length + inner.length + closeTag.length;
      el.setSelectionRange(cursorPos, cursorPos);
    });
  };

  const loadHighlightOptions = async () => {
    try {
      const response = await fetch("/api/store-settings/product-highlights", { cache: "no-store" });
      if (!response.ok) return;
      const data = await response.json();
      if (data && typeof data === "object") {
        setHighlightOptions(data);
      }
    } catch {}
  };

  const loadBrandOptions = async () => {
    try {
      const response = await fetch("/api/store-settings/brands", { cache: "no-store" });
      if (!response.ok) return;
      const data = await response.json();
      if (data && Array.isArray(data.brands)) {
        setBrandOptions(data.brands);
      }
    } catch {}
  };

  const load = async () => {
    setLoading(true);
    setLoadError("");
    try {
      const response = await fetch("/api/products?admin=1", { cache: "no-store" });
      const data = await response.json();
      if (!response.ok || !Array.isArray(data)) throw new Error(data.error || "Unable to load inventory.");
      setProducts(data);
    } catch (error) { setLoadError(error.message); }
    finally { setLoading(false); }
  };

  useEffect(() => {
    load();
    loadHighlightOptions();
    loadBrandOptions();
    if (typeof BroadcastChannel === "undefined") return undefined;
    const channel = new BroadcastChannel("store-settings");
    channel.onmessage = (event) => {
      if (event.data === "product-highlights-updated") {
        loadHighlightOptions();
      } else if (event.data === "brands-updated") {
        loadBrandOptions();
      }
    };
    return () => channel.close();
  }, []);
  useEffect(() => { if (form) nameRef.current?.focus(); }, [form?.id, form === null]);

  const openForm = product => {
    imageVersion.current++;
    loadHighlightOptions();
    loadBrandOptions();
    let catIds = [];
    let parsedSizes = [];
    let parsedColors = [];
    if (product) {
      if (Array.isArray(product.categoryIds)) catIds = product.categoryIds;
      else if (typeof product.categoryIds === "string") {
        try { catIds = JSON.parse(product.categoryIds); } catch {}
      }
      if (!catIds.length && product.categoryId) catIds = [product.categoryId];

      if (Array.isArray(product.sizes) && product.sizes.length > 0) {
        parsedSizes = product.sizes.map((s, idx) => ({
          id: s.id || String(idx + 1),
          size: s.size || "",
          price: s.price != null ? String(s.price) : "",
          inStock: s.inStock !== false,
        }));
      } else if (product.adeniumOptions) {
        try {
          const opts = typeof product.adeniumOptions === "string" ? JSON.parse(product.adeniumOptions) : product.adeniumOptions;
          if (opts && typeof opts === "object") {
            parsedSizes = Object.entries(opts).map(([sz, val], idx) => ({
              id: String(idx + 1),
              size: sz,
              price: typeof val === "object" && val !== null ? String(val.price || "") : String(val || ""),
              inStock: typeof val === "object" && val !== null ? val.inStock !== false : true,
            }));
          }
        } catch {}
      }

      if (Array.isArray(product.colors) && product.colors.length > 0) {
        parsedColors = product.colors.map((c, idx) => {
          const imgs = collectColorImages(c);
          return {
            id: c.id || String(idx + 1),
            name: c.name || "",
            hex: c.hex || "#10B981",
            image: imgs[0] || "",
            images: imgs,
            inStock: c.inStock !== false,
          };
        });
      } else if (product.colors && typeof product.colors === "string") {
        try {
          const parsed = JSON.parse(product.colors);
          if (Array.isArray(parsed)) {
            parsedColors = parsed.map((c, idx) => {
              const imgs = collectColorImages(c);
              return {
                id: c.id || String(idx + 1),
                name: c.name || "",
                hex: c.hex || "#10B981",
                image: imgs[0] || "",
                images: imgs,
                inStock: c.inStock !== false,
              };
            });
          }
        } catch {}
      }
    }
    const parsedReviews = product ? parseProductReviews(product.productReviews) : [];
    const initialReviews = parsedReviews.length
      ? parsedReviews
      : [{ id: String(Date.now()), image: "", text: "" }];

    setForm(product ? {
      ...blank,
      ...product,
      sizes: parsedSizes,
      colors: parsedColors,
      productReviews: initialReviews,
      brandName: product.brandName || "",
      searchKeywords: parseSearchKeywords(product.searchKeywords),
      categoryIds: catIds,
      categoryId: product.categoryId || catIds[0] || "",
      shippingScope: product.shippingScope || (product.deliveryPincodes ? "pincodes" : "all_india"),
      deliveryStates: product.deliveryStates || "",
      deliveryPincodes: product.deliveryPincodes || "",
      deliveryCharge: product.deliveryCharge != null ? String(product.deliveryCharge) : "",
      stateDeliveryCharges: parseChargeMap(product.stateDeliveryCharges),
      pincodeDeliveryCharges: parseChargeMap(product.pincodeDeliveryCharges),
      oldPrice: product.oldPrice || "",
      gstPercent: product.gstPercent != null ? String(product.gstPercent) : "0",
      rewardCoins: product.rewardCoins != null ? String(product.rewardCoins) : "0",
      image: product.image || "",
      image2: product.image2 || "",
      image3: product.image3 || "",
      image4: product.image4 || "",
      description: product.description || "",
      size: product.size || "",
      ...Object.fromEntries(["plantCare", "deliveryReturns", "deliveryNote", "replacementInfo", "deliveryInfo", "supportInfo", "packagingInfo", "soldLast24Hours"].map(key => [key, product[key] ?? ""]))
    } : { ...blank, productReviews: [{ id: String(Date.now()), image: "", text: "" }] });
    setKeywordDraft("");
    setBulkStateFee("");
    setNewStateChargeName("");
    setNewStateChargeFee("");
    setNewPinCode("");
    setNewPinFee("");
    setError(""); setNotice(""); setProcessing(false);
  };

  const handleAddSizeRow = () => {
    setForm(current => {
      const existing = current.sizes || [];
      const newRow = {
        id: String(Date.now() + Math.random()),
        size: "",
        price: current.price || "",
        inStock: true,
      };
      return { ...current, sizes: [...existing, newRow] };
    });
  };

  const handleRemoveSizeRow = (index) => {
    setForm(current => {
      const next = (current.sizes || []).filter((_, i) => i !== index);
      return { ...current, sizes: next };
    });
  };

  const handleSizeChange = (index, field, value) => {
    setForm(current => {
      const next = (current.sizes || []).map((item, i) => {
        if (i !== index) return item;
        return { ...item, [field]: value };
      });
      return { ...current, sizes: next };
    });
  };

  const COLOR_PRESETS = [
    { name: "Red", hex: "#EF4444" },
    { name: "Pink", hex: "#EC4899" },
    { name: "Yellow", hex: "#FACC15" },
    { name: "White", hex: "#F8FAFC" },
    { name: "Green", hex: "#10B981" },
    { name: "Blue", hex: "#3B82F6" },
    { name: "Orange", hex: "#F97316" },
    { name: "Purple", hex: "#8B5CF6" },
    { name: "Variegated", hex: "#84CC16" },
    { name: "Black", hex: "#0F172A" },
  ];

  const handleAddColorRow = (defaultPreset) => {
    setForm(current => {
      const existing = current?.colors || [];
      const presetImgs = defaultPreset ? collectColorImages(defaultPreset) : [];
      const newRow = {
        id: String(Date.now() + Math.random()),
        name: defaultPreset?.name || "",
        hex: defaultPreset?.hex || "#2563EB",
        image: presetImgs[0] || "",
        images: presetImgs,
        inStock: true,
      };
      return { ...current, colors: [...existing, newRow] };
    });
  };

  const handleRemoveColorRow = (index) => {
    setForm(current => {
      const next = (current?.colors || []).filter((_, i) => i !== index);
      return { ...current, colors: next };
    });
  };

  const handleColorChange = (index, field, value) => {
    setForm(current => {
      const next = (current?.colors || []).map((item, i) => {
        if (i !== index) return item;
        return { ...item, [field]: value };
      });
      return { ...current, colors: next };
    });
  };

  const handleColorImagesUpload = async (index, fileList) => {
    const files = Array.from(fileList || []);
    if (files.length === 0) return;

    for (const file of files) {
      if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
        setError("Choose JPG, PNG or WebP images for color photos.");
        return;
      }
    }

    setError("");
    const currentImages = collectColorImages(form?.colors?.[index]);
    const remainingSlots = Math.max(0, MAX_COLOR_IMAGES - currentImages.length);
    if (remainingSlots === 0) {
      setError(`You can upload up to ${MAX_COLOR_IMAGES} photos per color.`);
      return;
    }

    const toProcess = files.slice(0, remainingSlots);
    if (files.length > remainingSlots) {
      setError(`Only ${remainingSlots} more photo(s) allowed for this color (max ${MAX_COLOR_IMAGES}).`);
    }

    try {
      const uploadedUrls = [];
      for (const file of toProcess) {
        const compressed = await imageCompression(file, { maxSizeMB: 0.8, maxWidthOrHeight: 1200, useWebWorker: true });
        const dataUrl = await imageCompression.getDataUrlFromFile(compressed);
        uploadedUrls.push(dataUrl);
      }
      setForm(current => {
        const next = (current?.colors || []).map((item, i) => {
          if (i !== index) return item;
          const merged = [...collectColorImages(item), ...uploadedUrls].slice(0, MAX_COLOR_IMAGES);
          return { ...item, images: merged, image: merged[0] || "" };
        });
        return { ...current, colors: next };
      });
    } catch {
      setError("Unable to process color photo(s). Please try another image.");
    }
  };

  const handleRemoveColorImage = (colorIndex, imgIndex) => {
    setForm(current => {
      const next = (current?.colors || []).map((item, i) => {
        if (i !== colorIndex) return item;
        const currentImgs = collectColorImages(item);
        const filtered = currentImgs.filter((_, idx) => idx !== imgIndex);
        return { ...item, images: filtered, image: filtered[0] || "" };
      });
      return { ...current, colors: next };
    });
  };

  const handleSetPrimaryColorImage = (colorIndex, imgIndex) => {
    if (imgIndex <= 0) return;
    setForm(current => {
      const next = (current?.colors || []).map((item, i) => {
        if (i !== colorIndex) return item;
        const currentImgs = collectColorImages(item);
        if (imgIndex >= currentImgs.length) return item;
        const chosen = currentImgs[imgIndex];
        const reordered = [chosen, ...currentImgs.filter((_, idx) => idx !== imgIndex)];
        return { ...item, images: reordered, image: reordered[0] || "" };
      });
      return { ...current, colors: next };
    });
  };

  const handleClearColorImages = (colorIndex) => {
    setForm(current => {
      const next = (current?.colors || []).map((item, i) => {
        if (i !== colorIndex) return item;
        return { ...item, images: [], image: "" };
      });
      return { ...current, colors: next };
    });
  };

  const handleAddReviewRow = () => {
    setForm(current => ({
      ...current,
      productReviews: [
        ...(current?.productReviews || []),
        { id: String(Date.now() + Math.random()), image: "", text: "" },
      ],
    }));
  };

  const handleRemoveReviewRow = (index) => {
    setForm(current => {
      const existing = current?.productReviews || [];
      if (existing.length <= 1) {
        return {
          ...current,
          productReviews: [{ id: String(Date.now()), image: "", text: "" }],
        };
      }
      return {
        ...current,
        productReviews: existing.filter((_, i) => i !== index),
      };
    });
  };

  const handleReviewChange = (index, field, value) => {
    setForm(current => ({
      ...current,
      productReviews: (current?.productReviews || []).map((item, i) =>
        i === index ? { ...item, [field]: value } : item
      ),
    }));
  };

  const handleReviewImageUpload = async (index, file) => {
    if (!file) return;
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
      setError("Choose a JPG, PNG or WebP image for the product review photo.");
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      setError("Choose a product review image smaller than 10 MB.");
      return;
    }
    setError("");
    setProcessing(true);
    try {
      const compressed = await imageCompression(file, { maxSizeMB: 0.8, maxWidthOrHeight: 1200, useWebWorker: true });
      const dataUrl = await imageCompression.getDataUrlFromFile(compressed);
      handleReviewChange(index, "image", dataUrl);
    } catch {
      setError("Unable to process product review image. Please try another photo.");
    } finally {
      setProcessing(false);
    }
  };

  const handleAddKeywords = (rawText) => {
    const incoming = String(rawText ?? keywordDraft)
      .split(",")
      .map(s => s.trim())
      .filter(Boolean);
    if (!incoming.length) return;
    setError("");
    setForm(current => {
      if (!current) return current;
      const existing = Array.isArray(current.searchKeywords) ? [...current.searchKeywords] : [];
      for (const kw of incoming) {
        if (existing.some(item => item.toLowerCase() === kw.toLowerCase())) continue;
        if (existing.length >= MAX_SEARCH_KEYWORDS) {
          setError(`You can add up to ${MAX_SEARCH_KEYWORDS} search keywords per product.`);
          break;
        }
        existing.push(kw.slice(0, 80));
      }
      return { ...current, searchKeywords: existing };
    });
    setKeywordDraft("");
  };

  const handleRemoveKeyword = (idx) => {
    setForm(current => {
      if (!current) return current;
      return {
        ...current,
        searchKeywords: (current.searchKeywords || []).filter((_, i) => i !== idx),
      };
    });
  };

  const close = () => {
    imageVersion.current++;
    setForm(null);
    setKeywordDraft("");
    setProcessing(false);
    setError("");
    setDraggingImageSlot(null);
    setIsDraggingGallery(false);
  };

  const change = (key, value) => setForm(current => ({ ...current, [key]: value }));

  const toggleCategory = (catId) => {
    setForm(current => {
      const currentIds = current.categoryIds || [];
      const nextIds = currentIds.includes(catId)
        ? currentIds.filter(id => id !== catId)
        : [...currentIds, catId];
      const primary = nextIds.includes(current.categoryId)
        ? current.categoryId
        : nextIds[0] || "";
      return { ...current, categoryIds: nextIds, categoryId: primary };
    });
  };

  const getFormProductImages = (currentForm) =>
    PRODUCT_IMAGE_FIELDS.map(field => currentForm?.[field]).filter(
      img => typeof img === "string" && img.trim()
    );

  const applyProductImagesList = (currentForm, list) => {
    const cleanList = list.filter(Boolean).slice(0, MAX_PRODUCT_IMAGES);
    return {
      ...currentForm,
      image: cleanList[0] || "",
      image2: cleanList[1] || "",
      image3: cleanList[2] || "",
      image4: cleanList[3] || "",
    };
  };

  const processProductFiles = async (fileList, targetSlotIndex = null) => {
    const files = Array.from(fileList || []).filter(Boolean);
    if (!files.length) return;

    for (const file of files) {
      if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
        setError("Choose a JPG, PNG or WebP image.");
        return;
      }
      if (file.size > 10 * 1024 * 1024) {
        setError("Choose an image smaller than 10 MB.");
        return;
      }
    }

    const currentImages = getFormProductImages(form);
    const isSingleSlotReplace =
      files.length === 1 &&
      targetSlotIndex !== null &&
      targetSlotIndex >= 0 &&
      targetSlotIndex < currentImages.length;

    if (!isSingleSlotReplace) {
      const remainingSlots = Math.max(0, MAX_PRODUCT_IMAGES - currentImages.length);
      if (remainingSlots === 0) {
        setError(`You can upload up to ${MAX_PRODUCT_IMAGES} product images. Remove an image to add a new one.`);
        return;
      }
      if (files.length > remainingSlots) {
        setError(`Only ${remainingSlots} more image(s) allowed (maximum ${MAX_PRODUCT_IMAGES} product images).`);
      } else {
        setError("");
      }
    } else {
      setError("");
    }

    const filesToProcess = isSingleSlotReplace
      ? files.slice(0, 1)
      : files.slice(0, Math.max(0, MAX_PRODUCT_IMAGES - currentImages.length));

    const version = ++imageVersion.current;
    setProcessing(true);
    try {
      const dataUrls = [];
      for (const file of filesToProcess) {
        const thumbnail = await imageCompression(file, { maxSizeMB: 0.8, maxWidthOrHeight: 1200, useWebWorker: true });
        const dataUrl = await imageCompression.getDataUrlFromFile(thumbnail);
        dataUrls.push(dataUrl);
      }
      if (version === imageVersion.current) {
        setForm(current => {
          if (!current) return null;
          const existing = getFormProductImages(current);
          if (isSingleSlotReplace && targetSlotIndex < existing.length) {
            const next = [...existing];
            next[targetSlotIndex] = dataUrls[0];
            return applyProductImagesList(current, next);
          }
          return applyProductImagesList(current, [...existing, ...dataUrls]);
        });
      }
    } catch {
      if (version === imageVersion.current) setError("This image could not be processed. Please try another.");
    } finally {
      if (version === imageVersion.current) setProcessing(false);
    }
  };

  const uploadProductImages = (event, targetSlotIndex = null) => {
    const files = event.target.files ? Array.from(event.target.files) : [];
    event.target.value = "";
    processProductFiles(files, targetSlotIndex);
  };

  const removeProductImage = (slotIndex) => {
    setForm(current => {
      if (!current) return null;
      const next = getFormProductImages(current).filter((_, idx) => idx !== slotIndex);
      return applyProductImagesList(current, next);
    });
  };

  const makePrimaryProductImage = (slotIndex) => {
    if (slotIndex <= 0) return;
    setForm(current => {
      if (!current) return null;
      const existing = getFormProductImages(current);
      if (slotIndex >= existing.length) return current;
      const chosen = existing[slotIndex];
      const next = [chosen, ...existing.filter((_, idx) => idx !== slotIndex)];
      return applyProductImagesList(current, next);
    });
  };

  const save = async event => {
    event.preventDefault();
    if (!form.categoryIds?.length && !form.categoryId) {
      setError("Please select at least one category for this product.");
      return;
    }
    setSaving(true);
    setError("");
    try {
      const mergedKeywords = [...(form.searchKeywords || [])];
      if (keywordDraft.trim()) {
        for (const kw of keywordDraft.split(",").map(s => s.trim()).filter(Boolean)) {
          if (mergedKeywords.some(item => item.toLowerCase() === kw.toLowerCase())) continue;
          if (mergedKeywords.length >= MAX_SEARCH_KEYWORDS) {
            throw new Error(`You can add up to ${MAX_SEARCH_KEYWORDS} search keywords per product.`);
          }
          mergedKeywords.push(kw.slice(0, 80));
        }
      }
      const payload = {
        ...form,
        searchKeywords: mergedKeywords,
        categoryId: form.categoryId || form.categoryIds[0],
        categoryIds: form.categoryIds,
      };
      const response = await fetch("/api/products", {
        method: form.id ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Unable to save product.");
      setProducts(current => form.id ? current.map(p => p.id === form.id ? data.product : p) : [...current, data.product]);
      setNotice(form.id ? "Product updated." : "Product added.");
      close();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const duplicateProduct = async product => {
    setSaving(true);
    setError("");
    try {
      const suffix = " (Copy)";
      const baseTitle = String(product.title || "Product").trim().slice(0, 120 - suffix.length).trim();
      const duplicateTitle = `${baseTitle}${suffix}`;

      let catIds = Array.isArray(product.categoryIds) ? [...product.categoryIds] : [];
      if (!catIds.length && product.categoryId) catIds = [product.categoryId];

      let sizes = [];
      if (Array.isArray(product.sizes) && product.sizes.length > 0) {
        sizes = product.sizes.map((item, idx) => ({
          id: String(idx + 1),
          size: item.size || "",
          price: String(item.price ?? product.price ?? "0"),
          inStock: item.inStock !== false,
        }));
      } else if (product.adeniumOptions && typeof product.adeniumOptions === "object") {
        sizes = Object.entries(product.adeniumOptions).map(([size, val], idx) => ({
          id: String(idx + 1),
          size,
          price: typeof val === "object" && val !== null ? String(val.price) : String(val),
          inStock: typeof val === "object" && val !== null ? val.inStock !== false : true,
        }));
      }

      const colors = Array.isArray(product.colors)
        ? product.colors.map((c, idx) => {
            const imgs = collectColorImages(c);
            return {
              id: String(c.id || idx + 1),
              name: c.name || "",
              hex: c.hex || "#10B981",
              image: imgs[0] || "",
              images: imgs,
              inStock: c.inStock !== false,
            };
          })
        : [];

      const payload = {
        title: duplicateTitle,
        brandName: product.brandName || "",
        searchKeywords: parseSearchKeywords(product.searchKeywords),
        categoryId: product.categoryId || catIds[0] || "",
        categoryIds: catIds,
        price: String(product.price ?? "0"),
        oldPrice:
          product.oldPrice != null &&
          product.oldPrice !== "" &&
          Number(product.oldPrice) > Number(product.price)
            ? String(product.oldPrice)
            : "",
        gstPercent: product.gstPercent != null ? String(product.gstPercent) : "0",
        rewardCoins: product.rewardCoins != null ? String(product.rewardCoins) : "0",
        size: product.size || "",
        sizes,
        colors,
        productReviews: parseProductReviews(product.productReviews),
        description: product.description || "",
        image: product.image || "",
        image2: product.image2 || "",
        image3: product.image3 || "",
        image4: product.image4 || "",
        inStock: product.inStock !== false,
        isPublished: product.isPublished !== false,
        shippingScope: product.shippingScope || "all_india",
        deliveryStates: product.deliveryStates || "",
        deliveryPincodes: product.deliveryPincodes || "",
        deliveryCharge: product.deliveryCharge != null ? String(product.deliveryCharge) : "",
        stateDeliveryCharges: parseChargeMap(product.stateDeliveryCharges),
        pincodeDeliveryCharges: parseChargeMap(product.pincodeDeliveryCharges),
        plantCare: product.plantCare || "",
        deliveryReturns: product.deliveryReturns || "",
        deliveryNote: product.deliveryNote || "",
        replacementInfo: product.replacementInfo || "",
        deliveryInfo: product.deliveryInfo || "",
        supportInfo: product.supportInfo || "",
        packagingInfo: product.packagingInfo || "",
        soldLast24Hours: product.soldLast24Hours != null ? Number(product.soldLast24Hours) : "",
        demoMetrics: product.demoMetrics !== false,
      };

      const response = await fetch("/api/products", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Unable to duplicate product.");
      setProducts(current => [...current, data.product]);
      setNotice(`Duplicated "${product.title}" as "${data.product.title}". You can edit its details anytime.`);
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const removeProduct = async product => {
    if (!window.confirm(`Delete "${product.title}" from your catalog?`)) return;
    setSaving(true);
    setError("");
    try {
      const response = await fetch(`/api/products?id=${encodeURIComponent(product.id)}`, { method: "DELETE" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Unable to delete product.");
      setProducts(current => current.filter(p => p.id !== product.id));
      setNotice("Product deleted.");
      close();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const toggleStockQuick = async (product) => {
    setUpdatingStockId(product.id);
    setError("");
    try {
      const payload = {
        ...product,
        inStock: !product.inStock,
      };
      const response = await fetch("/api/products", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Unable to update stock status.");
      setProducts(current => current.map(p => p.id === product.id ? data.product : p));
      setNotice(`"${product.title}" marked as ${!product.inStock ? "in stock" : "sold out"}.`);
    } catch (err) {
      setError(err.message);
    } finally {
      setUpdatingStockId(null);
    }
  };

  const formatRupee = val => {
    const num = Number(val);
    if (!Number.isFinite(num)) return val;
    return num.toLocaleString("en-IN");
  };

  const getDiscountPercent = (price, oldPrice) => {
    const numPrice = Number(price);
    const numOld = Number(oldPrice);
    if (!numPrice || !numOld || numOld <= numPrice) return null;
    return Math.round(((numOld - numPrice) / numOld) * 100);
  };

  const persistProductOrder = async (orderedList) => {
    setReordering(true);
    try {
      const response = await fetch("/api/products/reorder", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ productIds: orderedList.map(p => p.id) }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Unable to save product order.");
      setNotice("Product positions updated successfully.");
      setTimeout(() => setNotice(""), 3500);
    } catch (err) {
      setError(err.message || "Failed to save product order.");
    } finally {
      setReordering(false);
    }
  };

  const reorderProducts = (sourceId, targetId, position = "before") => {
    if (!sourceId || !targetId || sourceId === targetId) return;
    setProducts(current => {
      const fromIdx = current.findIndex(p => p.id === sourceId);
      const toIdx = current.findIndex(p => p.id === targetId);
      if (fromIdx === -1 || toIdx === -1) return current;

      const updated = [...current];
      const [moved] = updated.splice(fromIdx, 1);
      const targetAfterSplice = updated.findIndex(c => c.id === targetId);
      const insertIdx = position === "after" ? targetAfterSplice + 1 : targetAfterSplice;
      updated.splice(Math.max(0, Math.min(insertIdx, updated.length)), 0, moved);

      const withNewOrders = updated.map((prod, idx) => ({ ...prod, order: idx }));
      persistProductOrder(withNewOrders);
      return withNewOrders;
    });
  };

  const moveProductByArrow = (product, direction) => {
    const idx = products.findIndex(p => p.id === product.id);
    const targetIdx = idx + direction;
    if (targetIdx < 0 || targetIdx >= products.length) return;
    const targetProd = products[targetIdx];
    reorderProducts(product.id, targetProd.id, direction === -1 ? "before" : "after");
  };

  const handleDragStart = (e, prodId) => {
    if (searchQuery.trim()) return;
    setDraggedProdId(prodId);
    e.dataTransfer.effectAllowed = "move";
    e.dataTransfer.setData("text/plain", prodId);
  };

  const handleDragOver = (e, prodId) => {
    if (searchQuery.trim() || !draggedProdId || draggedProdId === prodId) return;
    e.preventDefault();
    e.dataTransfer.dropEffect = "move";

    const rect = e.currentTarget.getBoundingClientRect();
    const isAfter = viewMode === "grid"
      ? (e.clientX - rect.left) > rect.width / 2
      : (e.clientY - rect.top) > rect.height / 2;
    const pos = isAfter ? "after" : "before";

    if (dragOverProdId !== prodId || dropPosition !== pos) {
      setDragOverProdId(prodId);
      setDropPosition(pos);
    }
  };

  const handleDragLeave = (e, prodId) => {
    if (dragOverProdId === prodId && !e.currentTarget.contains(e.relatedTarget)) {
      setDragOverProdId(null);
      setDropPosition(null);
    }
  };

  const handleDrop = (e, targetProdId) => {
    e.preventDefault();
    if (!draggedProdId || draggedProdId === targetProdId) {
      setDraggedProdId(null);
      setDragOverProdId(null);
      setDropPosition(null);
      return;
    }
    reorderProducts(draggedProdId, targetProdId, dropPosition || "before");
    setDraggedProdId(null);
    setDragOverProdId(null);
    setDropPosition(null);
  };

  const handleDragEnd = () => {
    setDraggedProdId(null);
    setDragOverProdId(null);
    setDropPosition(null);
  };

  const flattenedCategories = flattenCategoryTree(buildCategoryTree(categories));

  // Filtered product set
  const filteredProducts = products.filter(p => {
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      const titleMatch = productMatchesSearch(p, q);
      const catIds = Array.isArray(p.categoryIds) ? p.categoryIds : [p.categoryId].filter(Boolean);
      const catMatch = categories.some(c => catIds.includes(c.id) && c.name.toLowerCase().includes(q));
      if (!titleMatch && !catMatch) return false;
    }
    if (selectedCatFilter) {
      const catIds = Array.isArray(p.categoryIds) ? p.categoryIds : [p.categoryId].filter(Boolean);
      if (!catIds.includes(selectedCatFilter)) return false;
    }
    if (stockFilter === "in_stock" && !p.inStock) return false;
    if (stockFilter === "sold_out" && p.inStock) return false;
    return true;
  });

  const totalCount = products.length;
  const inStockCount = products.filter(p => p.inStock).length;
  const soldOutCount = products.filter(p => !p.inStock).length;

  return (
    <div className={styles.workspace}>
      <div className={styles.toolbar}>
        <p>Manage the products and inventory displayed in your store.</p>
        <button
          type="button"
          className={styles.primary}
          onClick={() => openForm()}
          disabled={saving || processing || loading || !!loadError || !categories.length}
        >
          <FiPlus aria-hidden="true" />
          <span>Add product</span>
        </button>
      </div>

      {!categories.length && (
        <p className={styles.hint}>Create a category in the Categories tab before adding products.</p>
      )}
      {notice && (
        <p role="status" className={styles.success}>
          <FiCheck aria-hidden="true" />
          {notice}
        </p>
      )}

      {form && (
        <form className={styles.editor} onSubmit={save} aria-label={form.id ? "Edit product" : "Add product"}>
          <div className={styles.editorHeading}>
            <h2>{form.id ? "Edit product" : "Add product"}</h2>
            <button type="button" className={styles.iconButton} aria-label="Close product form" onClick={close} disabled={saving}><FiX /></button>
          </div>

          <fieldset className={styles.fields} disabled={saving}>
            <label className={styles.label} htmlFor="product-title">Product name</label>
            <input
              className={styles.nameInput}
              id="product-title"
              ref={nameRef}
              value={form.title}
              maxLength={120}
              required
              placeholder="e.g. Wireless Noise Cancelling Headphones, Casual Cotton Shirt"
              onChange={event => change("title", event.target.value)}
            />

            <div>
              <label className={styles.label} htmlFor="product-brand-name">Brand Name</label>
              <select
                className={styles.nameInput}
                id="product-brand-name"
                value={form.brandName || ""}
                onChange={event => change("brandName", event.target.value)}
              >
                <option value="">-- Select Brand (optional) --</option>
                {form.brandName && !brandOptions.includes(form.brandName) && (
                  <option value={form.brandName}>{form.brandName} (Saved)</option>
                )}
                {brandOptions.map(brand => (
                  <option key={brand} value={brand}>
                    {brand}
                  </option>
                ))}
              </select>
              <p className={styles.hint}>
                Manage brand names under Store Settings → Brand Names. Selected brand is highlighted beside the product name.
              </p>
            </div>

            {/* Search Keywords (up to 10) */}
            <div className={invStyles.keywordsSection}>
              <div className={invStyles.keywordsHeader}>
                <div>
                  <label className={styles.label} htmlFor="product-search-keywords" style={{ marginBottom: 2 }}>
                    Search Keywords (similar names customers might search)
                  </label>
                  <p className={styles.hint} style={{ margin: 0 }}>
                    Add up to {MAX_SEARCH_KEYWORDS} alternative names, synonyms, or common spellings so users find this product easily.
                  </p>
                </div>
                <span className={invStyles.sizeSectionBadge}>
                  {(form.searchKeywords || []).length} / {MAX_SEARCH_KEYWORDS}
                </span>
              </div>

              {(form.searchKeywords || []).length > 0 && (
                <div className={invStyles.keywordsChipsWrap}>
                  {form.searchKeywords.map((kw, idx) => (
                    <span key={`${kw}-${idx}`} className={invStyles.keywordChip}>
                      <span>{kw}</span>
                      <button
                        type="button"
                        className={invStyles.keywordChipRemove}
                        aria-label={`Remove keyword ${kw}`}
                        onClick={() => handleRemoveKeyword(idx)}
                      >
                        <FiX aria-hidden="true" />
                      </button>
                    </span>
                  ))}
                </div>
              )}

              <div className={invStyles.keywordInputRow}>
                <input
                  id="product-search-keywords"
                  type="text"
                  className={invStyles.keywordInput}
                  value={keywordDraft}
                  maxLength={80}
                  disabled={(form.searchKeywords || []).length >= MAX_SEARCH_KEYWORDS}
                  placeholder={
                    (form.searchKeywords || []).length >= MAX_SEARCH_KEYWORDS
                      ? "Maximum 10 keywords reached"
                      : "e.g. earbuds, tws, wireless earphone, bluetooth (press Enter or Add)"
                  }
                  onChange={event => setKeywordDraft(event.target.value)}
                  onKeyDown={event => {
                    if (event.key === "Enter" || event.key === ",") {
                      event.preventDefault();
                      handleAddKeywords();
                    }
                  }}
                />
                <button
                  type="button"
                  className={invStyles.btnAddSizeSecondary}
                  disabled={!keywordDraft.trim() || (form.searchKeywords || []).length >= MAX_SEARCH_KEYWORDS}
                  onClick={() => handleAddKeywords()}
                >
                  <FiPlus aria-hidden="true" />
                  <span>Add Keyword</span>
                </button>
              </div>
            </div>

            {/* Hierarchical Multi-Category Selector */}
            <label className={styles.label}>Category Assignment</label>
            <p className={styles.hint} style={{ marginTop: -4, marginBottom: 10 }}>
              Select one or multiple categories (parent, subcategory, or both).
            </p>
            <div className={invStyles.categoryTreeBox}>
              {flattenedCategories.map(cat => {
                const isChecked = (form.categoryIds || []).includes(cat.id);
                const isPrimary = form.categoryId === cat.id;
                return (
                  <div
                    key={cat.id}
                    className={`${invStyles.categoryOptionRow} ${isChecked ? invStyles.categoryOptionRowSelected : ""}`}
                    style={{ paddingLeft: `${14 + cat.depth * 22}px` }}
                  >
                    <label className={invStyles.categoryCheckboxLabel}>
                      <input
                        type="checkbox"
                        checked={isChecked}
                        onChange={() => toggleCategory(cat.id)}
                      />
                      <span className={cat.depth === 0 ? invStyles.parentCatName : invStyles.subCatName}>
                        {cat.depth > 0 && <span className={invStyles.treeIndicator}>└─ </span>}
                        {cat.name}
                      </span>
                      {cat.isVisible === false && <small className={invStyles.hiddenNotice}>(hidden)</small>}
                    </label>
                    {isChecked && (
                      <button
                        type="button"
                        className={`${invStyles.primaryBadgeBtn} ${isPrimary ? invStyles.isPrimaryActive : ""}`}
                        onClick={() => change("categoryId", cat.id)}
                        title="Set as primary category"
                      >
                        {isPrimary ? "★ Primary" : "Set Primary"}
                      </button>
                    )}
                  </div>
                );
              })}
            </div>

            <div className={styles.formColumns}>
              <div>
                <label className={styles.label} htmlFor="product-price">Selling price (₹)</label>
                <input className={styles.nameInput} id="product-price" type="number" min="0" max="10000000" step="0.01" required value={form.price} onChange={event => change("price", event.target.value)} placeholder="0.00" />
              </div>
              <div>
                <label className={styles.label} htmlFor="product-old-price">Original price (₹, optional)</label>
                <input className={styles.nameInput} id="product-old-price" type="number" min="0" max="10000000" step="0.01" value={form.oldPrice} onChange={event => change("oldPrice", event.target.value)} placeholder="Before discount" />
              </div>
            </div>

            <div>
              <label className={styles.label} htmlFor="product-gst-percent">GST (%)</label>
              <input
                className={styles.nameInput}
                id="product-gst-percent"
                type="number"
                min="0"
                max="100"
                step="0.01"
                value={form.gstPercent ?? "0"}
                onChange={event => change("gstPercent", event.target.value)}
                placeholder="e.g. 0, 5, 12, 18, 28"
              />
              <p className={styles.hint}>
                GST percentage charged on this product&apos;s price (enter 0 if GST-exempt). Applied per item in cart, checkout, and invoice PDF.
              </p>
            </div>

            <div>
              <label className={styles.label} htmlFor="product-reward-coins">Reward Coins Earned Per Purchase</label>
              <input
                className={styles.nameInput}
                id="product-reward-coins"
                type="number"
                min="0"
                max="1000000"
                step="1"
                value={form.rewardCoins ?? "0"}
                onChange={event => change("rewardCoins", event.target.value)}
                placeholder="e.g. 10, 25, 50 (0 for none)"
              />
              <p className={styles.hint}>
                Coins credited to the customer&apos;s account per unit bought (configure 1 Coin value in Store Settings → Coins &amp; Rewards).
              </p>
            </div>

            {/* Product Sizes & Multiple Variant Pricing */}
            <div className={invStyles.sizeSectionContainer}>
              <div className={invStyles.sizeSectionHeader}>
                <div>
                  <h4 className={invStyles.sizeSectionTitle}>
                    <span>Product Sizes &amp; Pricing</span>
                    <span className={invStyles.sizeSectionBadge}>Optional</span>
                  </h4>
                  <p className={invStyles.sizeSectionDesc}>
                    Define multiple sizes (e.g. S, M, XL, 6 inch, 10 inch, 500g) with individual selling price and stock status.
                  </p>
                </div>
                <button
                  type="button"
                  className={invStyles.btnAddSize}
                  onClick={handleAddSizeRow}
                  title="Add a new size with custom price and stock"
                >
                  <FiPlus />
                  <span>Add Size</span>
                </button>
              </div>

              {form.sizes && form.sizes.length > 0 ? (
                <>
                  <div className={invStyles.sizesList}>
                    {form.sizes.map((s, index) => (
                      <div key={s.id || index} className={invStyles.sizeRow}>
                        <div>
                          <label className={invStyles.miniLabel}>Size / Dimension</label>
                          <input
                            type="text"
                            className={invStyles.sizeInput}
                            placeholder="e.g. XL, 10 inch, 500g"
                            maxLength={100}
                            value={s.size}
                            onChange={(e) => handleSizeChange(index, 'size', e.target.value)}
                            required
                          />
                        </div>

                        <div>
                          <label className={invStyles.miniLabel}>Price (₹)</label>
                          <input
                            type="number"
                            className={invStyles.sizeInput}
                            placeholder={form.price || "0.00"}
                            min="0"
                            max="10000000"
                            step="0.01"
                            value={s.price}
                            onChange={(e) => handleSizeChange(index, 'price', e.target.value)}
                            required
                          />
                        </div>

                        <div>
                          <label className={invStyles.miniLabel}>Stock Status</label>
                          <select
                            className={`${invStyles.sizeSelect} ${s.inStock ? invStyles.sizeSelectInStock : invStyles.sizeSelectSoldOut}`}
                            value={s.inStock ? "in_stock" : "sold_out"}
                            onChange={(e) => handleSizeChange(index, 'inStock', e.target.value === "in_stock")}
                          >
                            <option value="in_stock">● In Stock</option>
                            <option value="sold_out">✕ Sold Out</option>
                          </select>
                        </div>

                        <div>
                          <button
                            type="button"
                            className={invStyles.btnRemoveSize}
                            onClick={() => handleRemoveSizeRow(index)}
                            title="Remove this size"
                            aria-label="Remove size"
                          >
                            <FiTrash2 />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>

                  <div className={invStyles.sizesListFooter}>
                    <span className={invStyles.sizesCountText}>
                      {form.sizes.length} {form.sizes.length === 1 ? "size variant" : "size variants"} configured
                    </span>
                    <button
                      type="button"
                      className={invStyles.btnAddSizeSecondary}
                      onClick={handleAddSizeRow}
                      style={{ padding: "6px 12px", fontSize: "12px" }}
                    >
                      <FiPlus />
                      <span>Add Another Size</span>
                    </button>
                  </div>
                </>
              ) : (
                <div className={invStyles.singleSizeBox}>
                  <label className={invStyles.miniLabel} htmlFor="product-size">Single Size / Free Size (Optional)</label>
                  <div className={invStyles.singleSizeRow}>
                    <input
                      className={invStyles.singleSizeInput}
                      id="product-size"
                      type="text"
                      maxLength={100}
                      value={form.size || ""}
                      onChange={event => change("size", event.target.value)}
                      placeholder="e.g. Free Size, 10, 500g, 12 inch"
                    />
                    <button
                      type="button"
                      className={invStyles.btnAddSizeSecondary}
                      onClick={handleAddSizeRow}
                      title="Add multiple sizes with individual prices & stock"
                    >
                      <FiPlus />
                      <span>+ Add Multiple Sizes</span>
                    </button>
                  </div>
                  <p className={styles.hint} style={{ marginTop: 6, marginBottom: 0 }}>
                    If this product is available in multiple sizes (e.g. Small, Medium, Large) with individual prices or stock, click <strong>&quot;+ Add Multiple Sizes&quot;</strong>.
                  </p>
                </div>
              )}
            </div>

            {/* Colors & Catalog Photos Section */}
            <div className={invStyles.colorSectionContainer}>
              <div className={invStyles.colorSectionHeader}>
                <div>
                  <h4 className={invStyles.colorSectionTitle}>
                    <span>Product Colors &amp; Catalog Photos</span>
                    <span className={invStyles.colorSectionBadge}>Optional</span>
                  </h4>
                  <p className={invStyles.colorSectionDesc}>
                    Define available colors and upload multiple catalog photos per color. Selecting a color on the product page shows its assigned photos.
                  </p>
                </div>
                <button
                  type="button"
                  className={invStyles.btnAddColor}
                  onClick={() => handleAddColorRow()}
                  title="Add a color variant"
                >
                  <FiPlus />
                  <span>Add Color</span>
                </button>
              </div>

              {/* Quick Preset Buttons */}
              <div className={invStyles.colorPresetsRow}>
                <span className={invStyles.colorPresetsLabel}>Quick Add:</span>
                {COLOR_PRESETS.map((p) => (
                  <button
                    key={p.name}
                    type="button"
                    className={invStyles.presetPill}
                    onClick={() => handleAddColorRow(p)}
                    title={`Add ${p.name}`}
                  >
                    <span className={invStyles.presetDot} style={{ backgroundColor: p.hex }} />
                    <span>{p.name}</span>
                  </button>
                ))}
              </div>

              {form.colors && form.colors.length > 0 ? (
                <>
                  <div className={invStyles.colorsList}>
                    {form.colors.map((c, index) => (
                      <div key={c.id || index} className={invStyles.colorRow}>
                        {/* Swatch & native picker */}
                        <div className={invStyles.colorPickerWrap}>
                          <label className={invStyles.miniLabel}>Swatch</label>
                          <div
                            className={invStyles.colorSwatchInput}
                            style={{ backgroundColor: c.hex || "#2563EB" }}
                            title="Click to pick swatch color"
                          >
                            <input
                              type="color"
                              className={invStyles.nativeColorInput}
                              value={c.hex || "#2563EB"}
                              onChange={(e) => handleColorChange(index, "hex", e.target.value)}
                              aria-label={`Color swatch for ${c.name || 'item'}`}
                            />
                          </div>
                        </div>

                        {/* Color Name */}
                        <div>
                          <label className={invStyles.miniLabel}>Color Name</label>
                          <input
                            type="text"
                            className={invStyles.sizeInput}
                            placeholder="e.g. Red, Variegated, Rose Gold"
                            value={c.name}
                            onChange={(e) => handleColorChange(index, "name", e.target.value)}
                            required
                          />
                        </div>

                        {/* Catalog Photos (Multiple per color) */}
                        <div>
                          <label className={invStyles.miniLabel}>Catalog Photos (Per Color)</label>
                          {(() => {
                            const colorImgs = collectColorImages(c);
                            return (
                              <div className={invStyles.colorMultiPhotoBox}>
                                <div className={invStyles.colorPhotosGrid}>
                                  {colorImgs.length > 0 ? (
                                    colorImgs.map((imgSrc, imgIdx) => (
                                      <div key={`${c.id || index}-img-${imgIdx}`} className={invStyles.colorPhotoCard}>
                                        <img
                                          src={imgSrc}
                                          alt={`${c.name || "Color"} photo ${imgIdx + 1}`}
                                          className={invStyles.colorPhotoThumb}
                                          onClick={() => handleSetPrimaryColorImage(index, imgIdx)}
                                          title={imgIdx === 0 ? "Primary color photo" : "Click to set as primary photo"}
                                        />
                                        {imgIdx === 0 && (
                                          <span className={invStyles.colorPhotoPrimaryBadge}>#1</span>
                                        )}
                                        <button
                                          type="button"
                                          className={invStyles.btnRemoveSingleColorImg}
                                          onClick={() => handleRemoveColorImage(index, imgIdx)}
                                          title="Remove this photo"
                                          aria-label={`Remove photo ${imgIdx + 1} for ${c.name || "color"}`}
                                        >
                                          <FiX aria-hidden="true" />
                                        </button>
                                      </div>
                                    ))
                                  ) : (
                                    <div className={invStyles.colorPhotoPlaceholder} title="No photos assigned yet">
                                      <FiImage aria-hidden="true" />
                                    </div>
                                  )}
                                </div>
                                <div className={invStyles.colorPhotoMetaRow}>
                                  <label htmlFor={`color-file-${c.id || index}`} className={invStyles.btnUploadColorImg}>
                                    <FiUpload aria-hidden="true" />
                                    <span>{colorImgs.length > 0 ? "Add Photo(s)" : "Upload Photos"}</span>
                                  </label>
                                  <input
                                    id={`color-file-${c.id || index}`}
                                    type="file"
                                    multiple
                                    accept="image/jpeg,image/png,image/webp"
                                    style={{ display: "none" }}
                                    onChange={(e) => {
                                      handleColorImagesUpload(index, e.target.files);
                                      e.target.value = "";
                                    }}
                                  />
                                  <span className={invStyles.colorPhotoCount}>
                                    {colorImgs.length}/{MAX_COLOR_IMAGES}
                                  </span>
                                  {colorImgs.length > 0 && (
                                    <button
                                      type="button"
                                      className={invStyles.btnRemoveColorImg}
                                      onClick={() => handleClearColorImages(index)}
                                    >
                                      Clear all
                                    </button>
                                  )}
                                </div>
                              </div>
                            );
                          })()}
                        </div>

                        {/* Stock Status */}
                        <div>
                          <label className={invStyles.miniLabel}>Stock</label>
                          <select
                            className={`${invStyles.sizeSelect} ${c.inStock ? invStyles.sizeSelectInStock : invStyles.sizeSelectSoldOut}`}
                            value={c.inStock ? "in_stock" : "sold_out"}
                            onChange={(e) => handleColorChange(index, "inStock", e.target.value === "in_stock")}
                          >
                            <option value="in_stock">In Stock</option>
                            <option value="sold_out">Sold Out</option>
                          </select>
                        </div>

                        {/* Remove Row */}
                        <div>
                          <button
                            type="button"
                            className={invStyles.btnRemoveColor}
                            onClick={() => handleRemoveColorRow(index)}
                            title="Remove this color"
                            aria-label={`Remove color ${c.name || index + 1}`}
                          >
                            <FiTrash2 />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>

                  <div className={invStyles.colorsListFooter}>
                    <span className={invStyles.colorsCountText}>
                      {form.colors.length} {form.colors.length === 1 ? "color configured" : "colors configured"}
                    </span>
                    <button
                      type="button"
                      className={invStyles.btnAddSizeSecondary}
                      onClick={() => handleAddColorRow()}
                    >
                      <FiPlus />
                      <span>Add Another Color</span>
                    </button>
                  </div>
                </>
              ) : (
                <div className={invStyles.singleColorBox}>
                  <p className={styles.hint} style={{ margin: "0 0 10px 0" }}>
                    No color variants configured for this product. Click <strong>&quot;Add Color&quot;</strong> or one of the <strong>quick buttons above</strong> if this product has multiple colors or color-specific catalog photos.
                  </p>
                  <button
                    type="button"
                    className={invStyles.btnAddSizeSecondary}
                    onClick={() => handleAddColorRow()}
                  >
                    <FiPlus />
                    <span>+ Configure Product Colors</span>
                  </button>
                </div>
              )}
            </div>

            {/* Images (up to 4) */}
            {(() => {
              const productImages = getFormProductImages(form);
              return (
                <div
                  className={`${invStyles.productImagesSection} ${isDraggingGallery ? invStyles.productImagesSectionDragging : ""}`}
                  onDragOver={(e) => { e.preventDefault(); setIsDraggingGallery(true); }}
                  onDragEnter={(e) => { e.preventDefault(); setIsDraggingGallery(true); }}
                  onDragLeave={(e) => {
                    if (!e.currentTarget.contains(e.relatedTarget)) {
                      setIsDraggingGallery(false);
                    }
                  }}
                  onDrop={(e) => {
                    e.preventDefault();
                    setIsDraggingGallery(false);
                    setDraggingImageSlot(null);
                    const files = e.dataTransfer.files;
                    if (files?.length) processProductFiles(files, null);
                  }}
                >
                  <div className={invStyles.sizeSectionHeader}>
                    <div>
                      <h4 className={invStyles.sizeSectionTitle}>
                        <span>Product Images (up to {MAX_PRODUCT_IMAGES})</span>
                        <span className={invStyles.sizeSectionBadge}>
                          {productImages.length}/{MAX_PRODUCT_IMAGES} uploaded
                        </span>
                      </h4>
                      <p className={invStyles.sizeSectionDesc}>
                        Upload up to {MAX_PRODUCT_IMAGES} product photos (JPG, PNG, or WebP). Image #1 is the primary catalog photo. Drag &amp; drop multiple files at once or upload slot by slot.
                      </p>
                    </div>
                    <div>
                      <input
                        ref={multiImageRef}
                        className={styles.fileInput}
                        type="file"
                        multiple
                        accept="image/jpeg,image/png,image/webp"
                        aria-label={`Upload up to ${MAX_PRODUCT_IMAGES} product images`}
                        disabled={processing || productImages.length >= MAX_PRODUCT_IMAGES}
                        onChange={(e) => uploadProductImages(e, null)}
                      />
                      <button
                        type="button"
                        className={invStyles.btnAddSize}
                        disabled={processing || productImages.length >= MAX_PRODUCT_IMAGES}
                        onClick={() => multiImageRef.current?.click()}
                      >
                        <FiUpload aria-hidden="true" />
                        <span>{processing ? "Preparing…" : productImages.length >= MAX_PRODUCT_IMAGES ? "Max 4 Reached" : "Select Images"}</span>
                      </button>
                    </div>
                  </div>

                  <div className={invStyles.productImagesGrid}>
                    {PRODUCT_IMAGE_FIELDS.map((field, idx) => {
                      const imgSrc = productImages[idx] || "";
                      const isDraggingSlot = draggingImageSlot === idx;
                      const slotTitle = idx === 0 ? "Primary image (#1)" : `Image ${idx + 1} (optional)`;

                      return (
                        <div
                          key={field}
                          className={`${invStyles.productImageSlotCard} ${isDraggingSlot ? invStyles.productImageSlotDragging : ""}`}
                          onDragOver={(e) => { e.preventDefault(); e.stopPropagation(); setDraggingImageSlot(idx); }}
                          onDragEnter={(e) => { e.preventDefault(); e.stopPropagation(); setDraggingImageSlot(idx); }}
                          onDragLeave={(e) => { e.stopPropagation(); setDraggingImageSlot(null); }}
                          onDrop={(e) => {
                            e.preventDefault();
                            e.stopPropagation();
                            setDraggingImageSlot(null);
                            setIsDraggingGallery(false);
                            const files = e.dataTransfer.files;
                            if (files?.length) processProductFiles(files, idx);
                          }}
                        >
                          <div className={invStyles.productImageSlotHeader}>
                            <span className={invStyles.productImageSlotTitle}>{slotTitle}</span>
                            {idx === 0 && imgSrc && (
                              <span className={invStyles.primarySlotPill}>Primary</span>
                            )}
                          </div>

                          <div className={invStyles.productImageSlotBody}>
                            <div
                              className={`${styles.preview} ${isDraggingSlot ? styles.previewDragging : ""}`}
                              onClick={() => imageSlotRefs.current[idx]?.click()}
                              title="Click or drag and drop image here"
                            >
                              {imgSrc ? (
                                <img src={imgSrc} alt={`${slotTitle} preview`} />
                              ) : isDraggingSlot ? (
                                <FiUpload aria-hidden="true" />
                              ) : (
                                <FiImage aria-hidden="true" />
                              )}
                            </div>

                            <div className={invStyles.productImageSlotActions}>
                              <input
                                ref={(el) => { imageSlotRefs.current[idx] = el; }}
                                className={styles.fileInput}
                                type="file"
                                multiple={!imgSrc}
                                accept="image/jpeg,image/png,image/webp"
                                aria-label={`Upload ${slotTitle}`}
                                disabled={processing}
                                onChange={(e) => uploadProductImages(e, imgSrc ? idx : null)}
                              />
                              <button
                                type="button"
                                className={styles.secondary}
                                disabled={processing}
                                onClick={() => imageSlotRefs.current[idx]?.click()}
                              >
                                <FiUpload aria-hidden="true" />
                                <span>{processing ? "Preparing…" : imgSrc ? "Change image" : "Upload image"}</span>
                              </button>
                              <p className={invStyles.slotDropHint}>Drag &amp; drop image here</p>
                              {imgSrc && (
                                <div className={invStyles.slotTextActions}>
                                  {idx > 0 && (
                                    <button
                                      type="button"
                                      className={invStyles.slotPrimaryBtn}
                                      disabled={processing}
                                      onClick={() => makePrimaryProductImage(idx)}
                                    >
                                      Set as primary
                                    </button>
                                  )}
                                  <button
                                    type="button"
                                    className={styles.textButton}
                                    disabled={processing}
                                    onClick={() => removeProductImage(idx)}
                                  >
                                    Remove image
                                  </button>
                                </div>
                              )}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })()}

            {/* Product Review Verification Images & Text */}
            <div className={invStyles.reviewSectionContainer}>
              <div className={invStyles.sizeSectionHeader}>
                <div>
                  <h4 className={invStyles.sizeSectionTitle}>
                    <span>Product Review (Real Image &amp; Verification Text)</span>
                    <span className={invStyles.sizeSectionBadge}>Customer Verification</span>
                  </h4>
                  <p className={invStyles.sizeSectionDesc}>
                    Upload real photos and review text for this product. Customers can view these by clicking the &quot;Product Review&quot; button on the product details page.
                  </p>
                </div>
                <button
                  type="button"
                  className={invStyles.btnAddSize}
                  onClick={handleAddReviewRow}
                  disabled={processing}
                >
                  <FiPlus aria-hidden="true" />
                  <span>Add Review</span>
                </button>
              </div>

              <div className={invStyles.reviewsList}>
                {(form.productReviews || []).map((rev, index) => (
                  <div key={rev.id || index} className={invStyles.reviewRow}>
                    <div className={invStyles.reviewRowHead}>
                      <strong>Review #{index + 1}</strong>
                      {(rev.image || rev.text || (form.productReviews || []).length > 1) && (
                        <button
                          type="button"
                          className={invStyles.btnRemoveSize}
                          style={{ width: "auto", padding: "0 10px", fontSize: 12, gap: 5 }}
                          onClick={() => handleRemoveReviewRow(index)}
                          aria-label={`Remove product review ${index + 1}`}
                        >
                          <FiTrash2 aria-hidden="true" />
                          <span>Remove</span>
                        </button>
                      )}
                    </div>

                    <div className={invStyles.reviewRowGrid}>
                      <div
                        className={invStyles.reviewImageBox}
                        onDragOver={(e) => e.preventDefault()}
                        onDrop={(e) => {
                          e.preventDefault();
                          const file = e.dataTransfer.files?.[0];
                          if (file) handleReviewImageUpload(index, file);
                        }}
                      >
                        <div className={invStyles.reviewPreview}>
                          {rev.image ? (
                            <img src={rev.image} alt={`Product review preview ${index + 1}`} />
                          ) : (
                            <FiImage aria-hidden="true" />
                          )}
                        </div>
                        <div className={invStyles.reviewUploadActions}>
                          <label htmlFor={`review-image-${rev.id || index}`} className={invStyles.btnUploadColorImg}>
                            <FiUpload aria-hidden="true" />
                            <span>{rev.image ? "Change Review Photo" : "Upload Review Photo"}</span>
                          </label>
                          <input
                            id={`review-image-${rev.id || index}`}
                            type="file"
                            accept="image/jpeg,image/png,image/webp"
                            style={{ display: "none" }}
                            disabled={processing}
                            onChange={(e) => {
                              handleReviewImageUpload(index, e.target.files?.[0]);
                              e.target.value = "";
                            }}
                          />
                          <span className={invStyles.reviewUploadHint}>Drag &amp; drop or choose JPG/PNG/WebP</span>
                          {rev.image && (
                            <button
                              type="button"
                              className={invStyles.btnRemoveColorImg}
                              onClick={() => handleReviewChange(index, "image", "")}
                            >
                              Remove photo
                            </button>
                          )}
                        </div>
                      </div>

                      <div>
                        <label className={invStyles.miniLabel} htmlFor={`review-text-${rev.id || index}`}>
                          Product Review Text
                        </label>
                        <textarea
                          id={`review-text-${rev.id || index}`}
                          className={invStyles.reviewTextarea}
                          rows={4}
                          maxLength={2000}
                          placeholder="Write genuine review details or verification notes about this real product photo..."
                          value={rev.text || ""}
                          onChange={(e) => handleReviewChange(index, "text", e.target.value)}
                        />
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Regional Visibility & Delivery Charges */}
            <h3 className={styles.fieldHeading}>Regional Visibility &amp; Delivery Scope</h3>
            <div className={invStyles.shippingScopeSelector}>
              <label className={`${invStyles.scopeOption} ${form.shippingScope === "all_india" ? invStyles.scopeOptionActive : ""}`}>
                <input
                  type="radio"
                  name="shippingScope"
                  value="all_india"
                  checked={form.shippingScope === "all_india"}
                  onChange={() => change("shippingScope", "all_india")}
                />
                <div>
                  <strong>All India Visibility</strong>
                  <p>Visible and deliverable across all serviceable Indian pincodes.</p>
                </div>
              </label>

              <label className={`${invStyles.scopeOption} ${form.shippingScope === "states" ? invStyles.scopeOptionActive : ""}`}>
                <input
                  type="radio"
                  name="shippingScope"
                  value="states"
                  checked={form.shippingScope === "states"}
                  onChange={() => change("shippingScope", "states")}
                />
                <div>
                  <strong>Selected State-wise Visibility</strong>
                  <p>Only visible &amp; deliverable in selected states/UTs. Others see out of region.</p>
                </div>
              </label>

              <label className={`${invStyles.scopeOption} ${form.shippingScope === "pincodes" ? invStyles.scopeOptionActive : ""}`}>
                <input
                  type="radio"
                  name="shippingScope"
                  value="pincodes"
                  checked={form.shippingScope === "pincodes"}
                  onChange={() => change("shippingScope", "pincodes")}
                />
                <div>
                  <strong>Pin code-wise Visibility</strong>
                  <p>Only visible &amp; deliverable for specified 6-digit pincodes.</p>
                </div>
              </label>
            </div>

            {form.shippingScope === "states" && (
              <div className={invStyles.statesPickerBox}>
                <span className={styles.label} style={{ marginBottom: 4 }}>Select Allowed States / Territories &amp; State Delivery Fees</span>
                <p className={styles.hint} style={{ margin: "0 0 10px" }}>
                  Users outside selected states cannot see this product or get &quot;Out of your delivery region&quot; when adding to cart. Set a delivery charge (₹) per state below.
                </p>
                <div className={invStyles.bulkFeeRow}>
                  <input
                    type="number"
                    min="0"
                    max="100000"
                    step="0.01"
                    className={invStyles.feeSmallInput}
                    placeholder="Bulk fee ₹"
                    value={bulkStateFee}
                    onChange={e => setBulkStateFee(e.target.value)}
                  />
                  <button
                    type="button"
                    className={invStyles.btnAddSizeSecondary}
                    disabled={bulkStateFee === ""}
                    onClick={() => {
                      const val = Number(bulkStateFee);
                      if (!Number.isFinite(val) || val < 0) return;
                      const selected = (form.deliveryStates || "").split(",").map(s => s.trim()).filter(Boolean);
                      const nextMap = { ...(form.stateDeliveryCharges || {}) };
                      for (const st of selected) nextMap[st] = val;
                      change("stateDeliveryCharges", nextMap);
                    }}
                  >
                    Apply to all selected states
                  </button>
                </div>
                <div className={invStyles.statesGrid}>
                  {INDIAN_STATES.map(stateName => {
                    const currentSelected = (form.deliveryStates || "").split(",").map(s => s.trim()).filter(Boolean);
                    const isChecked = currentSelected.includes(stateName);
                    const stateFee = form.stateDeliveryCharges?.[stateName];
                    return (
                      <div key={stateName} className={invStyles.stateChipRow}>
                        <label className={invStyles.stateChip}>
                          <input
                            type="checkbox"
                            checked={isChecked}
                            onChange={() => {
                              const next = isChecked
                                ? currentSelected.filter(s => s !== stateName)
                                : [...currentSelected, stateName];
                              change("deliveryStates", next.join(", "));
                            }}
                          />
                          <span>{stateName}</span>
                        </label>
                        {isChecked && (
                          <div className={invStyles.inlineFeeWrap}>
                            <span>₹</span>
                            <input
                              type="number"
                              min="0"
                              max="100000"
                              step="0.01"
                              placeholder="Fee"
                              aria-label={`Delivery charge in rupees for ${stateName}`}
                              value={stateFee !== undefined ? stateFee : ""}
                              onChange={e => {
                                const raw = e.target.value;
                                const nextMap = { ...(form.stateDeliveryCharges || {}) };
                                if (raw === "") delete nextMap[stateName];
                                else nextMap[stateName] = Number(raw);
                                change("stateDeliveryCharges", nextMap);
                              }}
                            />
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {form.shippingScope === "pincodes" && (
              <div className={invStyles.pincodesBox}>
                <label className={styles.label} htmlFor="delivery-pincodes">Allowed 6-digit Pincodes (comma-separated)</label>
                <textarea
                  className={styles.nameInput}
                  id="delivery-pincodes"
                  rows={3}
                  value={form.deliveryPincodes || ""}
                  placeholder="e.g. 700001, 721253, 700091"
                  onChange={event => change("deliveryPincodes", event.target.value)}
                />
                <p className={styles.hint}>Separate multiple pincodes with commas. Users outside these pincodes cannot see this product or order it.</p>
              </div>
            )}

            {/* Regional Delivery Charges Card (All India / State-wise / Pincode-wise) */}
            <div className={invStyles.deliveryChargesBox}>
              <h4 className={invStyles.sizeSectionTitle} style={{ marginBottom: 4 }}>
                <span>Regional Delivery Charges (₹)</span>
                <span className={invStyles.sizeSectionBadge}>Charged once per checkout</span>
              </h4>
              <p className={invStyles.sizeSectionDesc} style={{ marginBottom: 14 }}>
                Set All India, state-wise, or pincode-wise delivery fees for this product. Even if a customer buys 10 products, delivery is charged once per order.
              </p>

              <div>
                <label className={styles.label} htmlFor="product-all-india-delivery-charge">
                  All India / Default Product Delivery Charge (₹, optional)
                </label>
                <input
                  id="product-all-india-delivery-charge"
                  type="number"
                  min="0"
                  max="100000"
                  step="0.01"
                  className={styles.nameInput}
                  placeholder="Leave blank for Store Settings default, or enter e.g. 0, 50, 80"
                  value={form.deliveryCharge ?? ""}
                  onChange={event => change("deliveryCharge", event.target.value)}
                />
              </div>

              {form.shippingScope !== "states" && (
                <div className={invStyles.subChargeBlock}>
                  <span className={styles.label}>State-wise Delivery Charges (₹, optional overrides)</span>
                  {Object.keys(form.stateDeliveryCharges || {}).length > 0 && (
                    <div className={invStyles.chargeTagsList}>
                      {Object.entries(form.stateDeliveryCharges).map(([st, amt]) => (
                        <span key={st} className={invStyles.chargeTagChip}>
                          <span>{st}: <strong>₹{amt}</strong></span>
                          <button
                            type="button"
                            aria-label={`Remove delivery charge for ${st}`}
                            onClick={() => {
                              const nextMap = { ...(form.stateDeliveryCharges || {}) };
                              delete nextMap[st];
                              change("stateDeliveryCharges", nextMap);
                            }}
                          >
                            <FiX aria-hidden="true" />
                          </button>
                        </span>
                      ))}
                    </div>
                  )}
                  <div className={invStyles.chargeAddRow}>
                    <select
                      className={invStyles.chargeSelect}
                      value={newStateChargeName}
                      onChange={e => setNewStateChargeName(e.target.value)}
                      aria-label="Choose state for delivery charge"
                    >
                      <option value="">-- Select State --</option>
                      {INDIAN_STATES.map(st => (
                        <option key={st} value={st}>{st}</option>
                      ))}
                    </select>
                    <input
                      type="number"
                      min="0"
                      max="100000"
                      step="0.01"
                      className={invStyles.feeSmallInput}
                      placeholder="Fee ₹"
                      value={newStateChargeFee}
                      onChange={e => setNewStateChargeFee(e.target.value)}
                    />
                    <button
                      type="button"
                      className={invStyles.btnAddSizeSecondary}
                      disabled={!newStateChargeName || newStateChargeFee === ""}
                      onClick={() => {
                        const val = Number(newStateChargeFee);
                        if (!newStateChargeName || !Number.isFinite(val) || val < 0) return;
                        change("stateDeliveryCharges", {
                          ...(form.stateDeliveryCharges || {}),
                          [newStateChargeName]: val,
                        });
                        setNewStateChargeName("");
                        setNewStateChargeFee("");
                      }}
                    >
                      <FiPlus aria-hidden="true" />
                      <span>Set State Fee</span>
                    </button>
                  </div>
                </div>
              )}

              <div className={invStyles.subChargeBlock}>
                <span className={styles.label}>Pin code-wise Delivery Charges (₹, optional)</span>
                {Object.keys(form.pincodeDeliveryCharges || {}).length > 0 && (
                  <div className={invStyles.chargeTagsList}>
                    {Object.entries(form.pincodeDeliveryCharges).map(([pin, amt]) => (
                      <span key={pin} className={invStyles.chargeTagChip}>
                        <span>PIN {pin}: <strong>₹{amt}</strong></span>
                        <button
                          type="button"
                          aria-label={`Remove delivery charge for pincode ${pin}`}
                          onClick={() => {
                            const nextMap = { ...(form.pincodeDeliveryCharges || {}) };
                            delete nextMap[pin];
                            change("pincodeDeliveryCharges", nextMap);
                          }}
                        >
                          <FiX aria-hidden="true" />
                        </button>
                      </span>
                    ))}
                  </div>
                )}
                <div className={invStyles.chargeAddRow}>
                  <input
                    type="text"
                    inputMode="numeric"
                    maxLength={6}
                    className={invStyles.feeSmallInput}
                    style={{ width: 140 }}
                    placeholder="6-digit Pincode"
                    value={newPinCode}
                    onChange={e => setNewPinCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
                  />
                  <input
                    type="number"
                    min="0"
                    max="100000"
                    step="0.01"
                    className={invStyles.feeSmallInput}
                    placeholder="Fee ₹"
                    value={newPinFee}
                    onChange={e => setNewPinFee(e.target.value)}
                  />
                  <button
                    type="button"
                    className={invStyles.btnAddSizeSecondary}
                    disabled={!/^[1-9]\d{5}$/.test(newPinCode) || newPinFee === ""}
                    onClick={() => {
                      const val = Number(newPinFee);
                      if (!/^[1-9]\d{5}$/.test(newPinCode) || !Number.isFinite(val) || val < 0) return;
                      change("pincodeDeliveryCharges", {
                        ...(form.pincodeDeliveryCharges || {}),
                        [newPinCode]: val,
                      });
                      if (form.shippingScope === "pincodes") {
                        const existingPins = (form.deliveryPincodes || "").split(",").map(s => s.trim()).filter(Boolean);
                        if (!existingPins.includes(newPinCode)) {
                          change("deliveryPincodes", [...existingPins, newPinCode].join(", "));
                        }
                      }
                      setNewPinCode("");
                      setNewPinFee("");
                    }}
                  >
                    <FiPlus aria-hidden="true" />
                    <span>Set Pincode Fee</span>
                  </button>
                </div>
              </div>
            </div>

            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8, flexWrap: "wrap", marginTop: 8 }}>
              <label className={styles.label} htmlFor="product-description" style={{ margin: 0 }}>Description (optional, supports &lt;h1&gt;–&lt;h6&gt; &amp; formatting)</label>
              <button
                type="button"
                className={styles.secondary}
                style={{ padding: "4px 10px", fontSize: 12 }}
                onClick={() => setDescPreviewMode(prev => !prev)}
              >
                {descPreviewMode ? "Back to Edit" : "Preview Formatting"}
              </button>
            </div>
            <div
              role="toolbar"
              aria-label="Description formatting"
              style={{
                display: "flex",
                flexWrap: "wrap",
                gap: 6,
                padding: "8px 10px",
                background: "#F8FAFC",
                border: "1px solid #E2E8F0",
                borderRadius: 10,
                margin: "6px 0 8px",
              }}
            >
              {["h1", "h2", "h3", "h4", "h5", "h6"].map(tag => (
                <button
                  key={tag}
                  type="button"
                  onClick={() => applyDescriptionTag(`<${tag}>`, `</${tag}>`, "Heading")}
                  style={{
                    padding: "4px 8px",
                    fontSize: 12,
                    fontWeight: 700,
                    borderRadius: 6,
                    border: "1px solid #CBD5E1",
                    background: "#FFFFFF",
                    color: "#0F172A",
                    cursor: "pointer",
                  }}
                  title={`Wrap selection or insert <${tag}> heading`}
                >
                  {tag.toUpperCase()}
                </button>
              ))}
              <button
                type="button"
                onClick={() => applyDescriptionTag("<strong>", "</strong>", "Bold text")}
                style={{ padding: "4px 9px", fontSize: 12, fontWeight: 800, borderRadius: 6, border: "1px solid #CBD5E1", background: "#FFFFFF", color: "#0F172A", cursor: "pointer" }}
                title="Bold"
              >
                B
              </button>
              <button
                type="button"
                onClick={() => applyDescriptionTag("<em>", "</em>", "Italic text")}
                style={{ padding: "4px 9px", fontSize: 12, fontStyle: "italic", fontWeight: 700, borderRadius: 6, border: "1px solid #CBD5E1", background: "#FFFFFF", color: "#0F172A", cursor: "pointer" }}
                title="Italic"
              >
                I
              </button>
              <button
                type="button"
                onClick={() => applyDescriptionTag("<u>", "</u>", "Underlined text")}
                style={{ padding: "4px 9px", fontSize: 12, textDecoration: "underline", fontWeight: 700, borderRadius: 6, border: "1px solid #CBD5E1", background: "#FFFFFF", color: "#0F172A", cursor: "pointer" }}
                title="Underline"
              >
                U
              </button>
              <button
                type="button"
                onClick={() => applyDescriptionTag("<mark>", "</mark>", "Highlighted text")}
                style={{ padding: "4px 8px", fontSize: 12, fontWeight: 700, borderRadius: 6, border: "1px solid #F59E0B", background: "#FEF3C7", color: "#78350F", cursor: "pointer" }}
                title="Highlight text"
              >
                Highlight
              </button>
              <button
                type="button"
                onClick={() => applyDescriptionTag("<ul>\n  <li>", "</li>\n</ul>", "Bullet point")}
                style={{ padding: "4px 8px", fontSize: 12, fontWeight: 600, borderRadius: 6, border: "1px solid #CBD5E1", background: "#FFFFFF", color: "#0F172A", cursor: "pointer" }}
                title="Insert bullet list"
              >
                • List
              </button>
              <button
                type="button"
                onClick={() => applyDescriptionTag("<br>\n", "", "")}
                style={{ padding: "4px 8px", fontSize: 12, fontWeight: 600, borderRadius: 6, border: "1px solid #CBD5E1", background: "#FFFFFF", color: "#0F172A", cursor: "pointer" }}
                title="Line break"
              >
                Line Break
              </button>
            </div>
            {descPreviewMode ? (
              <div
                style={{
                  padding: 14,
                  border: "1px solid #CBD5E1",
                  borderRadius: 10,
                  background: "#FFFFFF",
                  minHeight: 110,
                  marginBottom: 14,
                }}
              >
                <RichDescription content={form.description || ""} emptyText="Nothing entered yet. Switch back to Edit to add formatted text." />
              </div>
            ) : (
              <textarea
                ref={descRef}
                className={styles.nameInput}
                id="product-description"
                rows={5}
                maxLength={10000}
                value={form.description || ""}
                onChange={event => change("description", event.target.value)}
                placeholder="Tell customers about this product. Highlight text and click H1–H6, B, I, Highlight, or • List above!"
              />
            )}

            <h3 className={styles.fieldHeading}>Product information</h3>
            {[
              ["plantCare", "Specifications & Details", "Dimensions, material, technical specifications and care instructions"],
              ["deliveryReturns", "Delivery & Returns", "Delivery times and the return policy for this product"],
            ].map(([key, label, placeholder]) => (
              <div key={key}>
                <label className={styles.label} htmlFor={`product-${key}`}>{label}</label>
                <textarea className={styles.nameInput} id={`product-${key}`} rows={4} maxLength={10000} value={form[key] || ""} placeholder={placeholder} onChange={event => change(key, event.target.value)} />
              </div>
            ))}

            <h3 className={styles.fieldHeading}>Highlights below purchase buttons</h3>
            <div className={styles.formColumns}>
              {HIGHLIGHT_FIELD_META.map(({ key, label }) => {
                const configured = Array.isArray(highlightOptions?.[key]) ? highlightOptions[key] : [];
                const currentValue = typeof form[key] === "string" ? form[key] : "";
                const hasLegacyValue = currentValue && !configured.includes(currentValue);

                return (
                  <div key={key}>
                    <label className={styles.label} htmlFor={`product-${key}`}>{label}</label>
                    <select
                      className={styles.nameInput}
                      id={`product-${key}`}
                      value={currentValue}
                      onChange={event => change(key, event.target.value)}
                    >
                      <option value="">-- Select {label} (optional) --</option>
                      {hasLegacyValue && (
                        <option value={currentValue}>{currentValue} (Saved)</option>
                      )}
                      {configured.map(optionText => (
                        <option key={optionText} value={optionText}>
                          {optionText}
                        </option>
                      ))}
                    </select>
                  </div>
                );
              })}
            </div>
            <p className={styles.hint} style={{ marginTop: -8 }}>
              Manage dropdown options under Store Settings → Product Highlights.
            </p>

            <label className={styles.label} htmlFor="product-sold-count">Sold in last 24 hours (optional)</label>
            <input className={styles.nameInput} id="product-sold-count" type="number" min="0" max="1000000" step="1" value={form.soldLast24Hours ?? ""} onChange={event => change("soldLast24Hours", event.target.value)} placeholder="Enter count or leave blank" />

            <div className={styles.visibility}>
              <div><label htmlFor="product-demo-metrics">Sample reviews & viewer count</label><p>Shows clearly labelled demo statistics on the product page.</p></div>
              <button id="product-demo-metrics" type="button" role="switch" aria-label="Sample reviews and viewer count" aria-checked={form.demoMetrics} className={styles.switch} onClick={() => change("demoMetrics", !form.demoMetrics)}><span /></button>
            </div>

            <div className={styles.visibility}>
              <div><label htmlFor="product-stock">In stock</label><p>Turn off to display this product as sold out.</p></div>
              <button id="product-stock" type="button" role="switch" aria-label="In stock" aria-checked={form.inStock} className={styles.switch} onClick={() => change("inStock", !form.inStock)}><span /></button>
            </div>

            {error && <p className={styles.error} role="alert">{error}</p>}

            <div className={styles.actions}>
              {form.id && (
                <button type="button" className={styles.dangerButton} onClick={() => removeProduct(form)} disabled={saving || processing}>
                  <FiTrash2 aria-hidden="true" />Delete product
                </button>
              )}
              <button type="button" className={styles.secondary} onClick={close}>Cancel</button>
              <button className={styles.primary} type="submit" disabled={processing}>{saving ? "Saving…" : form.id ? "Save changes" : "Add product"}</button>
            </div>
          </fieldset>
        </form>
      )}

      {loading ? (
        <div className={styles.empty} role="status">Loading inventory…</div>
      ) : loadError ? (
        <div className={styles.empty}><p role="alert">{loadError}</p><button type="button" className={styles.secondary} onClick={load}>Try again</button></div>
      ) : !products.length ? (
        !form && <div className={styles.empty}><span className={styles.emptyIcon}><FiBox aria-hidden="true" /></span><h2>No products yet</h2><p>Add your first product and assign it to a category.</p></div>
      ) : (
        <>
          {/* STATS OVERVIEW */}
          <div className={invStyles.statsBar}>
            <div className={invStyles.statCard}>
              <span>All Products:</span>
              <strong>{totalCount}</strong>
            </div>
            <div className={invStyles.statCard}>
              <span className={invStyles.statDotInStock} aria-hidden="true" />
              <span>In Stock:</span>
              <strong style={{ color: "#2563EB" }}>{inStockCount}</strong>
            </div>
            <div className={invStyles.statCard}>
              <span className={invStyles.statDotSoldOut} aria-hidden="true" />
              <span>Sold Out:</span>
              <strong style={{ color: "#dc2626" }}>{soldOutCount}</strong>
            </div>
          </div>

          {/* TOOLBAR CONTROLS: SEARCH, FILTERS & VIEW MODE */}
          <div className={invStyles.toolbarWrap}>
            <div className={invStyles.filterControls}>
              {/* Search Box */}
              <div className={invStyles.searchBox}>
                <FiSearch aria-hidden="true" />
                <input
                  type="search"
                  placeholder="Search products or categories…"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  aria-label="Search products"
                />
                {searchQuery && (
                  <button
                    type="button"
                    className={invStyles.clearSearchBtn}
                    onClick={() => setSearchQuery("")}
                    aria-label="Clear search"
                  >
                    <FiX />
                  </button>
                )}
              </div>

              {/* Category Filter */}
              <select
                className={invStyles.filterSelect}
                value={selectedCatFilter}
                onChange={(e) => setSelectedCatFilter(e.target.value)}
                aria-label="Filter by category"
              >
                <option value="">All Categories ({categories.length})</option>
                {flattenedCategories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.depth > 0 ? "— ".repeat(c.depth) : ""}{c.name}
                  </option>
                ))}
              </select>

              {/* Stock Status Filter */}
              <select
                className={invStyles.filterSelect}
                value={stockFilter}
                onChange={(e) => setStockFilter(e.target.value)}
                aria-label="Filter by stock status"
              >
                <option value="all">All Stock Status</option>
                <option value="in_stock">In Stock ({inStockCount})</option>
                <option value="sold_out">Sold Out ({soldOutCount})</option>
              </select>

              <span className={invStyles.reorderHint}>
                ✨ Drag &amp; drop to reorder
              </span>
            </div>

            {/* View Mode Toggle: Grid vs List */}
            <div className={invStyles.viewToggleGroup} role="group" aria-label="View layout switcher">
              <button
                type="button"
                className={`${invStyles.viewToggleBtn} ${viewMode === "grid" ? invStyles.viewToggleBtnActive : ""}`}
                onClick={() => setViewMode("grid")}
                title="Grid view"
                aria-label="Grid view"
              >
                <FiGrid />
              </button>
              <button
                type="button"
                className={`${invStyles.viewToggleBtn} ${viewMode === "list" ? invStyles.viewToggleBtnActive : ""}`}
                onClick={() => setViewMode("list")}
                title="List view"
                aria-label="List view"
              >
                <FiList />
              </button>
            </div>
          </div>

          {/* EMPTY FILTER STATE */}
          {filteredProducts.length === 0 ? (
            <div className={invStyles.emptyFilterState}>
              <span className={invStyles.emptyFilterIcon} aria-hidden="true">
                <FiSearch />
              </span>
              <h3>No products found</h3>
              <p>
                No products match your search criteria. Try modifying your search or clearing the active filters.
              </p>
              <button
                type="button"
                className={styles.secondary}
                onClick={() => {
                  setSearchQuery("");
                  setSelectedCatFilter("");
                  setStockFilter("all");
                }}
              >
                Reset filters
              </button>
            </div>
          ) : viewMode === "grid" ? (
            /* =========================================================
               BEAUTIFUL GRID VIEW
               ========================================================= */
            <div className={invStyles.productGrid} role="list" aria-label="Products catalog">
              {filteredProducts.map((product) => {
                const assignedCatIds = Array.isArray(product.categoryIds) ? product.categoryIds : [product.categoryId].filter(Boolean);
                const assignedCats = categories.filter((c) => assignedCatIds.includes(c.id));
                const scopeLabel =
                  product.shippingScope === "states"
                    ? "📍 Specific States"
                    : product.shippingScope === "pincodes"
                    ? "📮 Pincodes"
                    : "🇮🇳 All India";

                const discountPercent = getDiscountPercent(product.price, product.oldPrice);
                const isDraggingThis = draggedProdId === product.id;
                const isDropTarget = dragOverProdId === product.id;

                return (
                  <article
                    className={`${invStyles.productCard} ${
                      isDraggingThis ? invStyles.productCardDragging : ""
                    } ${
                      isDropTarget && dropPosition === "before" ? invStyles.productCardDropBefore : ""
                    } ${
                      isDropTarget && dropPosition === "after" ? invStyles.productCardDropAfter : ""
                    }`}
                    key={product.id}
                    role="listitem"
                    draggable={!searchQuery.trim() && !saving && !processing}
                    onDragStart={(e) => handleDragStart(e, product.id)}
                    onDragOver={(e) => handleDragOver(e, product.id)}
                    onDragLeave={(e) => handleDragLeave(e, product.id)}
                    onDrop={(e) => handleDrop(e, product.id)}
                    onDragEnd={handleDragEnd}
                  >
                    {/* Card Photo Container */}
                    <div className={invStyles.cardImageWrap}>
                      <div
                        className={invStyles.cardDragHandle}
                        title="Drag to reorder product position"
                        aria-label="Drag to reorder product position"
                      >
                        <MdDragIndicator />
                      </div>

                      {product.image ? (
                        <img src={product.image} alt={product.title} className={invStyles.cardImg} loading="lazy" />
                      ) : (
                        <div className={invStyles.cardImgPlaceholder}>
                          <FiImage aria-hidden="true" />
                        </div>
                      )}

                      {/* Stock Status Badge */}
                      <span
                        className={`${invStyles.badgeTopLeft} ${
                          product.inStock ? invStyles.badgeInStock : invStyles.badgeSoldOut
                        }`}
                      >
                        {product.inStock ? "● In Stock" : "✕ Sold Out"}
                      </span>

                      {/* Discount Badge */}
                      {discountPercent !== null && (
                        <span className={invStyles.badgeDiscount}>
                          {discountPercent}% OFF
                        </span>
                      )}
                    </div>

                    {/* Card Content */}
                    <div className={invStyles.cardBody}>
                      <h3 className={invStyles.cardTitle} title={product.title}>
                        {product.title}
                      </h3>

                      {/* Pricing Row */}
                      <div className={invStyles.cardPriceRow}>
                        <span className={invStyles.sellingPrice}>₹{formatRupee(product.price)}</span>
                        {product.oldPrice && Number(product.oldPrice) > Number(product.price) && (
                          <span className={invStyles.originalPrice}>₹{formatRupee(product.oldPrice)}</span>
                        )}
                        {discountPercent !== null && (
                          <span className={invStyles.savingsTag}>Save ₹{formatRupee(Number(product.oldPrice) - Number(product.price))}</span>
                        )}
                      </div>

                      {/* Meta Pills */}
                      <div className={invStyles.cardMetaTags}>
                        {assignedCats.map((c) => (
                          <span key={c.id} className={invStyles.categoryPill}>
                            {c.name}
                          </span>
                        ))}
                        <span className={invStyles.shippingPill}>{scopeLabel}</span>
                        {product.size && (
                          <span className={invStyles.categoryPill} style={{ background: '#f8fafc', color: '#1e293b', borderColor: '#cbd5e1', fontWeight: 600 }}>
                            Size: {product.size}
                          </span>
                        )}
                        {Array.isArray(product.colors) && product.colors.length > 0 && (
                          <div className={invStyles.productColorsPills} title={`${product.colors.length} color variant(s)`}>
                            {product.colors.map((c, i) => (
                              <span
                                key={c.id || i}
                                className={invStyles.colorDot}
                                style={{ backgroundColor: c.hex || "#e2e8f0" }}
                                title={`${c.name || "Color"} ${c.image ? "• has photo" : ""}`}
                              />
                            ))}
                            <span className={invStyles.colorCountLabel}>
                              {product.colors.length} {product.colors.length === 1 ? "color" : "colors"}
                            </span>
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Card Actions Footer */}
                    <div className={invStyles.cardFooterActions}>
                      <button
                        type="button"
                        className={invStyles.quickStockBtn}
                        onClick={() => toggleStockQuick(product)}
                        disabled={saving || processing || updatingStockId === product.id}
                        title={`Click to mark as ${product.inStock ? "Sold Out" : "In Stock"}`}
                        aria-label={`Toggle stock for ${product.title}`}
                      >
                        {updatingStockId === product.id
                          ? "Updating…"
                          : product.inStock
                          ? "Mark Sold Out"
                          : "Mark In Stock"}
                      </button>

                      <div className={invStyles.actionBtns}>
                        <button
                          type="button"
                          className={invStyles.btnActionMove}
                          onClick={() => moveProductByArrow(product, -1)}
                          disabled={products.findIndex(p => p.id === product.id) === 0 || saving || processing}
                          title="Move product up/earlier"
                          aria-label={`Move ${product.title} up`}
                        >
                          <FiArrowUp />
                        </button>
                        <button
                          type="button"
                          className={invStyles.btnActionMove}
                          onClick={() => moveProductByArrow(product, 1)}
                          disabled={products.findIndex(p => p.id === product.id) === products.length - 1 || saving || processing}
                          title="Move product down/later"
                          aria-label={`Move ${product.title} down`}
                        >
                          <FiArrowDown />
                        </button>
                        <button
                          type="button"
                          className={invStyles.btnActionDuplicate}
                          aria-label={`Duplicate ${product.title}`}
                          title="Duplicate product"
                          disabled={saving || processing}
                          onClick={() => duplicateProduct(product)}
                        >
                          <FiCopy aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          className={invStyles.btnActionEdit}
                          aria-label={`Edit ${product.title}`}
                          disabled={saving || processing}
                          onClick={() => openForm(product)}
                        >
                          <FiEdit2 aria-hidden="true" />
                          <span>Edit</span>
                        </button>
                        <button
                          type="button"
                          className={invStyles.btnActionDelete}
                          aria-label={`Delete ${product.title}`}
                          disabled={saving || processing}
                          onClick={() => removeProduct(product)}
                        >
                          <FiTrash2 aria-hidden="true" />
                        </button>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          ) : (
            /* =========================================================
               CLEAN TABULAR LIST VIEW
               ========================================================= */
            <div className={invStyles.listTableWrap}>
              <table className={invStyles.listTable}>
                <thead>
                  <tr>
                    <th style={{ width: 36, textAlign: "center" }}></th>
                    <th>Product</th>
                    <th>Categories</th>
                    <th>Price</th>
                    <th>Stock Status</th>
                    <th>Shipping Scope</th>
                    <th style={{ textAlign: "right" }}>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredProducts.map((product) => {
                    const assignedCatIds = Array.isArray(product.categoryIds) ? product.categoryIds : [product.categoryId].filter(Boolean);
                    const assignedCats = categories.filter((c) => assignedCatIds.includes(c.id));
                    const scopeLabel =
                      product.shippingScope === "states"
                        ? "📍 States"
                        : product.shippingScope === "pincodes"
                        ? "📮 Pincodes"
                        : "🇮🇳 All India";

                    const isDraggingThis = draggedProdId === product.id;
                    const isDropTarget = dragOverProdId === product.id;

                    return (
                      <tr
                        key={product.id}
                        draggable={!searchQuery.trim() && !saving && !processing}
                        onDragStart={(e) => handleDragStart(e, product.id)}
                        onDragOver={(e) => handleDragOver(e, product.id)}
                        onDragLeave={(e) => handleDragLeave(e, product.id)}
                        onDrop={(e) => handleDrop(e, product.id)}
                        onDragEnd={handleDragEnd}
                        className={`${
                          isDraggingThis ? invStyles.tableRowDragging : ""
                        } ${
                          isDropTarget && dropPosition === "before" ? invStyles.tableRowDropBefore : ""
                        } ${
                          isDropTarget && dropPosition === "after" ? invStyles.tableRowDropAfter : ""
                        }`}
                      >
                        <td style={{ width: 36, textAlign: "center" }}>
                          <div
                            className={invStyles.tableDragHandle}
                            title="Drag to reorder product position"
                            aria-label="Drag to reorder product position"
                          >
                            <MdDragIndicator />
                          </div>
                        </td>
                        <td>
                          <div className={invStyles.tableTitleCol}>
                            <div className={invStyles.tableThumb}>
                              {product.image ? (
                                <img src={product.image} alt={product.title} />
                              ) : (
                                <FiImage aria-hidden="true" />
                              )}
                            </div>
                            <div className={invStyles.tableTitleText}>
                              <strong>{product.title}</strong>
                              {product.size && (
                                <span style={{ display: "block", fontSize: 11, color: "#64748b", marginTop: 2 }}>
                                  Size: {product.size}
                                </span>
                              )}
                              {Array.isArray(product.colors) && product.colors.length > 0 && (
                                <div className={invStyles.productColorsPills} title={`${product.colors.length} color variant(s)`}>
                                  {product.colors.map((c, i) => (
                                    <span
                                      key={c.id || i}
                                      className={invStyles.colorDot}
                                      style={{ backgroundColor: c.hex || "#e2e8f0" }}
                                      title={`${c.name || "Color"} ${c.image ? "• has photo" : ""}`}
                                    />
                                  ))}
                                  <span className={invStyles.colorCountLabel}>
                                    {product.colors.length} {product.colors.length === 1 ? "color" : "colors"}
                                  </span>
                                </div>
                              )}
                            </div>
                          </div>
                        </td>
                        <td>
                          <div style={{ display: "flex", flexWrap: "wrap", gap: 4 }}>
                            {assignedCats.map((c) => (
                              <span key={c.id} className={invStyles.categoryPill}>
                                {c.name}
                              </span>
                            ))}
                          </div>
                        </td>
                        <td>
                          <div>
                            <strong style={{ color: "#0f172a", fontSize: 14 }}>
                              ₹{formatRupee(product.price)}
                            </strong>
                            {product.oldPrice && (
                              <div style={{ fontSize: 11, color: "#8a968f", textDecoration: "line-through" }}>
                                ₹{formatRupee(product.oldPrice)}
                              </div>
                            )}
                          </div>
                        </td>
                        <td>
                          <button
                            type="button"
                            className={invStyles.quickStockBtn}
                            onClick={() => toggleStockQuick(product)}
                            disabled={saving || processing || updatingStockId === product.id}
                            style={{ fontWeight: 600 }}
                          >
                            <span
                              style={{
                                display: "inline-block",
                                width: 8,
                                height: 8,
                                borderRadius: "50%",
                                background: product.inStock ? "#2563EB" : "#dc2626",
                                marginRight: 4,
                              }}
                            />
                            {product.inStock ? "In Stock" : "Sold Out"}
                          </button>
                        </td>
                        <td>
                          <span className={invStyles.shippingPill}>{scopeLabel}</span>
                        </td>
                        <td style={{ textAlign: "right" }}>
                          <div style={{ display: "inline-flex", gap: 6, alignItems: "center" }}>
                            <button
                              type="button"
                              className={invStyles.btnActionMove}
                              onClick={() => moveProductByArrow(product, -1)}
                              disabled={products.findIndex(p => p.id === product.id) === 0 || saving || processing}
                              title="Move product up/earlier"
                              aria-label={`Move ${product.title} up`}
                            >
                              <FiArrowUp />
                            </button>
                            <button
                              type="button"
                              className={invStyles.btnActionMove}
                              onClick={() => moveProductByArrow(product, 1)}
                              disabled={products.findIndex(p => p.id === product.id) === products.length - 1 || saving || processing}
                              title="Move product down/later"
                              aria-label={`Move ${product.title} down`}
                            >
                              <FiArrowDown />
                            </button>
                            <button
                              type="button"
                              className={invStyles.btnActionDuplicate}
                              onClick={() => duplicateProduct(product)}
                              disabled={saving || processing}
                              title="Duplicate product"
                              aria-label={`Duplicate ${product.title}`}
                            >
                              <FiCopy aria-hidden="true" />
                            </button>
                            <button
                              type="button"
                              className={invStyles.btnActionEdit}
                              onClick={() => openForm(product)}
                              disabled={saving || processing}
                              aria-label={`Edit ${product.title}`}
                            >
                              <FiEdit2 aria-hidden="true" />
                              <span>Edit</span>
                            </button>
                            <button
                              type="button"
                              className={invStyles.btnActionDelete}
                              onClick={() => removeProduct(product)}
                              disabled={saving || processing}
                              aria-label={`Delete ${product.title}`}
                            >
                              <FiTrash2 aria-hidden="true" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}
    </div>
  );
}
