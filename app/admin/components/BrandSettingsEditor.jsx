"use client";

import { useEffect, useState } from "react";
import {
  FiArrowDown,
  FiArrowUp,
  FiCheck,
  FiPlus,
  FiSave,
  FiTag,
  FiTrash2,
} from "react-icons/fi";
import styles from "./ProductHighlightsEditor.module.css";

export default function BrandSettingsEditor({ onSavingChange }) {
  const [brands, setBrands] = useState([]);
  const [draftBrand, setDraftBrand] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");

  const load = async () => {
    setLoading(true);
    setError("");
    try {
      const response = await fetch("/api/store-settings/brands", { cache: "no-store" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Unable to load brand settings.");
      setBrands(Array.isArray(data.brands) ? data.brands : []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  useEffect(() => {
    onSavingChange?.(saving);
  }, [saving, onSavingChange]);

  const addBrand = () => {
    const trimmed = draftBrand.trim();
    if (!trimmed) return;
    setError("");
    setNotice("");
    setBrands((prev) => {
      if (prev.some((b) => b.toLowerCase() === trimmed.toLowerCase())) {
        return prev;
      }
      return [...prev, trimmed];
    });
    setDraftBrand("");
  };

  const updateBrand = (index, value) => {
    setNotice("");
    setBrands((prev) => prev.map((b, i) => (i === index ? value : b)));
  };

  const moveBrand = (index, direction) => {
    setNotice("");
    setBrands((prev) => {
      const next = [...prev];
      const target = index + direction;
      if (target < 0 || target >= next.length) return prev;
      [next[index], next[target]] = [next[target], next[index]];
      return next;
    });
  };

  const removeBrand = (index) => {
    setNotice("");
    setBrands((prev) => prev.filter((_, i) => i !== index));
  };

  const handleSave = async (event) => {
    event.preventDefault();
    setSaving(true);
    setError("");
    setNotice("");

    const merged = [...brands];
    const pending = draftBrand.trim();
    if (pending && !merged.some((b) => b.toLowerCase() === pending.toLowerCase())) {
      merged.push(pending);
    }

    try {
      const response = await fetch("/api/store-settings/brands", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          brands: merged.map((b) => b.trim()).filter(Boolean),
        }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Unable to save brand names.");

      setBrands(Array.isArray(data.brands) ? data.brands : []);
      setDraftBrand("");
      setNotice("Brand names saved successfully.");

      if (typeof BroadcastChannel !== "undefined") {
        const channel = new BroadcastChannel("store-settings");
        channel.postMessage("brands-updated");
        channel.close();
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return <div className={styles.loading}>Loading brand names…</div>;
  }

  return (
    <form className={styles.form} onSubmit={handleSave} aria-label="Brand names settings">
      <p className={styles.introHint}>
        Pre-configure brand names here. These brands will appear as a dropdown inside the Add &amp; Edit Product form and will be highlighted beside the product name on product details pages.
      </p>

      {notice && (
        <div className={styles.notice} role="status">
          <FiCheck aria-hidden="true" />
          <span>{notice}</span>
        </div>
      )}
      {error && (
        <div className={styles.error} role="alert">
          <span>{error}</span>
        </div>
      )}

      <section className={styles.section} aria-label="Configured brand names">
        <div className={styles.sectionHeader}>
          <div className={styles.sectionTitleGroup}>
            <span className={styles.sectionIcon}>
              <FiTag aria-hidden="true" />
            </span>
            <div>
              <h3>Configured Brands</h3>
              <p>Add, edit, reorder, or remove brand names shown in the inventory brand dropdown.</p>
            </div>
          </div>
          <span className={styles.countBadge}>
            {brands.length} {brands.length === 1 ? "brand" : "brands"}
          </span>
        </div>

        {brands.length > 0 ? (
          <div className={styles.optionsList}>
            {brands.map((brand, index) => (
              <div key={`brand-${index}`} className={styles.optionRow}>
                <input
                  type="text"
                  className={styles.optionInput}
                  value={brand}
                  maxLength={100}
                  aria-label={`Brand name ${index + 1}`}
                  onChange={(e) => updateBrand(index, e.target.value)}
                />
                <div className={styles.optionActions}>
                  <button
                    type="button"
                    className={styles.iconBtn}
                    aria-label={`Move brand ${index + 1} up`}
                    disabled={index === 0 || saving}
                    onClick={() => moveBrand(index, -1)}
                  >
                    <FiArrowUp aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    className={styles.iconBtn}
                    aria-label={`Move brand ${index + 1} down`}
                    disabled={index === brands.length - 1 || saving}
                    onClick={() => moveBrand(index, 1)}
                  >
                    <FiArrowDown aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    className={`${styles.iconBtn} ${styles.deleteBtn}`}
                    aria-label={`Remove brand ${index + 1}`}
                    disabled={saving}
                    onClick={() => removeBrand(index)}
                  >
                    <FiTrash2 aria-hidden="true" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <p className={styles.emptyOptions}>
            No brand names configured yet. Add your first brand below.
          </p>
        )}

        <div className={styles.addRow}>
          <input
            type="text"
            className={styles.addInput}
            placeholder="e.g. SellersKing, Sony, Boat, Nike"
            maxLength={100}
            value={draftBrand}
            aria-label="Add new brand name"
            onChange={(e) => setDraftBrand(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                addBrand();
              }
            }}
          />
          <button
            type="button"
            className={styles.addBtn}
            disabled={!draftBrand.trim() || saving || brands.length >= 200}
            onClick={addBrand}
          >
            <FiPlus aria-hidden="true" />
            <span>Add brand</span>
          </button>
        </div>
      </section>

      <div className={styles.actions}>
        <button type="submit" className={styles.saveBtn} disabled={saving}>
          <FiSave aria-hidden="true" />
          <span>{saving ? "Saving…" : "Save Brand Names"}</span>
        </button>
      </div>
    </form>
  );
}
