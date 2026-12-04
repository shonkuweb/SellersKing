"use client";

import { useEffect, useState } from "react";
import {
  FiArrowDown,
  FiArrowUp,
  FiCheck,
  FiMessageCircle,
  FiPackage,
  FiPlus,
  FiRefreshCw,
  FiSave,
  FiTrash2,
  FiTruck,
} from "react-icons/fi";
import {
  DEFAULT_PRODUCT_HIGHLIGHTS,
  HIGHLIGHT_FIELD_META,
} from "../../../lib/product-highlights.mjs";
import styles from "./ProductHighlightsEditor.module.css";

const FIELD_ICONS = {
  replacementInfo: FiRefreshCw,
  deliveryInfo: FiTruck,
  supportInfo: FiMessageCircle,
  packagingInfo: FiPackage,
};

export default function ProductHighlightsEditor({ onSavingChange }) {
  const [settings, setSettings] = useState(DEFAULT_PRODUCT_HIGHLIGHTS);
  const [drafts, setDrafts] = useState({
    replacementInfo: "",
    deliveryInfo: "",
    supportInfo: "",
    packagingInfo: "",
  });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");

  const load = async () => {
    setLoading(true);
    setError("");
    try {
      const response = await fetch("/api/store-settings/product-highlights", {
        cache: "no-store",
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || "Unable to load product highlight options.");
      }
      setSettings(data);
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

  const addOption = (key) => {
    const value = (drafts[key] || "").trim();
    if (!value) return;
    setError("");
    setNotice("");

    setSettings((prev) => {
      const existing = prev[key] || [];
      if (existing.includes(value)) {
        return prev;
      }
      return {
        ...prev,
        [key]: [...existing, value],
      };
    });
    setDrafts((prev) => ({ ...prev, [key]: "" }));
  };

  const updateOption = (key, index, value) => {
    setNotice("");
    setSettings((prev) => ({
      ...prev,
      [key]: (prev[key] || []).map((item, i) => (i === index ? value : item)),
    }));
  };

  const moveOption = (key, index, direction) => {
    setNotice("");
    setSettings((prev) => {
      const list = [...(prev[key] || [])];
      const targetIndex = index + direction;
      if (targetIndex < 0 || targetIndex >= list.length) return prev;
      [list[index], list[targetIndex]] = [list[targetIndex], list[index]];
      return { ...prev, [key]: list };
    });
  };

  const removeOption = (key, index) => {
    setNotice("");
    setSettings((prev) => ({
      ...prev,
      [key]: (prev[key] || []).filter((_, i) => i !== index),
    }));
  };

  const handleSave = async (event) => {
    event.preventDefault();
    setSaving(true);
    setError("");
    setNotice("");

    // Include any un-submitted text typed in draft inputs so users never lose edits
    const mergedPayload = {};
    for (const { key } of HIGHLIGHT_FIELD_META) {
      const list = [...(settings[key] || [])];
      const pendingDraft = (drafts[key] || "").trim();
      if (pendingDraft && !list.includes(pendingDraft)) {
        list.push(pendingDraft);
      }
      mergedPayload[key] = list.map((item) => item.trim()).filter(Boolean);
    }

    try {
      const response = await fetch("/api/store-settings/product-highlights", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(mergedPayload),
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || "Unable to save product highlight options.");
      }

      setSettings(data);
      setDrafts({
        replacementInfo: "",
        deliveryInfo: "",
        supportInfo: "",
        packagingInfo: "",
      });
      setNotice("Product highlight dropdown options saved successfully.");

      if (typeof BroadcastChannel !== "undefined") {
        const channel = new BroadcastChannel("store-settings");
        channel.postMessage("product-highlights-updated");
        channel.close();
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return <div className={styles.loading}>Loading product highlight options…</div>;
  }

  return (
    <form className={styles.form} onSubmit={handleSave} aria-label="Product highlight dropdown options">
      <p className={styles.introHint}>
        Configure the dropdown choices available in the Add &amp; Edit Product inventory form for Replacement, Delivery, Support, and Packaging.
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

      {HIGHLIGHT_FIELD_META.map(({ key, label, description, placeholder }) => {
        const Icon = FIELD_ICONS[key] || FiPackage;
        const options = settings[key] || [];
        const draftValue = drafts[key] || "";

        return (
          <section key={key} className={styles.section} aria-label={`${label} options`}>
            <div className={styles.sectionHeader}>
              <div className={styles.sectionTitleGroup}>
                <span className={styles.sectionIcon}>
                  <Icon aria-hidden="true" />
                </span>
                <div>
                  <h3>{label}</h3>
                  <p>{description}</p>
                </div>
              </div>
              <span className={styles.countBadge}>
                {options.length} {options.length === 1 ? "option" : "options"}
              </span>
            </div>

            {options.length > 0 ? (
              <div className={styles.optionsList}>
                {options.map((optionText, index) => (
                  <div key={`${key}-${index}`} className={styles.optionRow}>
                    <input
                      type="text"
                      className={styles.optionInput}
                      value={optionText}
                      maxLength={300}
                      aria-label={`${label} option ${index + 1}`}
                      onChange={(e) => updateOption(key, index, e.target.value)}
                    />
                    <div className={styles.optionActions}>
                      <button
                        type="button"
                        className={styles.iconBtn}
                        aria-label={`Move ${label} option ${index + 1} up`}
                        disabled={index === 0 || saving}
                        onClick={() => moveOption(key, index, -1)}
                      >
                        <FiArrowUp aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        className={styles.iconBtn}
                        aria-label={`Move ${label} option ${index + 1} down`}
                        disabled={index === options.length - 1 || saving}
                        onClick={() => moveOption(key, index, 1)}
                      >
                        <FiArrowDown aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        className={`${styles.iconBtn} ${styles.deleteBtn}`}
                        aria-label={`Remove ${label} option ${index + 1}`}
                        disabled={saving}
                        onClick={() => removeOption(key, index)}
                      >
                        <FiTrash2 aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className={styles.emptyOptions}>
                No {label.toLowerCase()} options yet. Add one below.
              </p>
            )}

            <div className={styles.addRow}>
              <input
                type="text"
                className={styles.addInput}
                placeholder={placeholder}
                maxLength={300}
                value={draftValue}
                aria-label={`Add new ${label} option`}
                onChange={(e) =>
                  setDrafts((prev) => ({ ...prev, [key]: e.target.value }))
                }
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    addOption(key);
                  }
                }}
              />
              <button
                type="button"
                className={styles.addBtn}
                disabled={!draftValue.trim() || saving || options.length >= 100}
                onClick={() => addOption(key)}
              >
                <FiPlus aria-hidden="true" />
                <span>Add option</span>
              </button>
            </div>
          </section>
        );
      })}

      <div className={styles.actions}>
        <button type="submit" className={styles.saveBtn} disabled={saving}>
          <FiSave aria-hidden="true" />
          <span>{saving ? "Saving…" : "Save Dropdown Options"}</span>
        </button>
      </div>
    </form>
  );
}
