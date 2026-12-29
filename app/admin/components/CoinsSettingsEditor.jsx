"use client";

import { useEffect, useState } from "react";
import { FiAward, FiCheck } from "react-icons/fi";
import styles from "./CategoriesPanel.module.css";

export default function CoinsSettingsEditor({ onSavingChange }) {
  const [settings, setSettings] = useState(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [saving, setSaving] = useState(false);

  const load = async () => {
    setError("");
    try {
      const response = await fetch("/api/store-settings/coins", { cache: "no-store" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Unable to load coins settings.");
      setSettings(data);
    } catch (err) {
      setError(err.message);
    }
  };

  useEffect(() => {
    load();
  }, []);

  useEffect(() => {
    onSavingChange(saving);
  }, [saving, onSavingChange]);

  const save = async (event) => {
    event.preventDefault();
    setSaving(true);
    setError("");
    setNotice("");

    try {
      const response = await fetch("/api/store-settings/coins", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(settings),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Unable to save coins settings.");
      setSettings(data);
      setNotice("Coins & Rewards settings saved successfully.");

      if (typeof BroadcastChannel !== "undefined") {
        const channel = new BroadcastChannel("store-settings");
        channel.postMessage("coins-updated");
        channel.close();
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  if (!settings) {
    return (
      <div className={styles.empty}>
        {error ? (
          <>
            <p role="alert">{error}</p>
            <button className={styles.secondary} onClick={load}>
              Try again
            </button>
          </>
        ) : (
          <p role="status">Loading coins settings…</p>
        )}
      </div>
    );
  }

  const val = Number(settings.coinValueRupees) || 0;
  const enabled = settings.enabled !== false;

  return (
    <div className={styles.workspace}>
      <p className={styles.hint}>
        Configure how much real money <strong>1 Coin</strong> is worth. Each product in your Inventory can define how many coins customers earn when they purchase it.
      </p>

      <form className={styles.editor} onSubmit={save} aria-label="Coins settings">
        <fieldset className={styles.fields} disabled={saving}>
          <div className={styles.visibility}>
            <label style={{ display: "flex", alignItems: "center", gap: 10, cursor: "pointer" }}>
              <input
                type="checkbox"
                checked={enabled}
                onChange={(e) => setSettings({ ...settings, enabled: e.target.checked })}
              />
              <span>Enable Customer Coin Rewards on Purchases</span>
            </label>
          </div>

          <div style={{ marginTop: 12 }}>
            <label className={styles.label} htmlFor="coin-value-rupees">
              Value of 1 Coin in Rupees (₹)
            </label>
            <input
              id="coin-value-rupees"
              type="number"
              min="0"
              max="10000"
              step="0.01"
              required
              className={styles.nameInput}
              value={settings.coinValueRupees ?? 1}
              onChange={(e) =>
                setSettings({
                  ...settings,
                  coinValueRupees: e.target.value === "" ? "" : Number(e.target.value),
                })
              }
              placeholder="e.g. 1.00 or 0.50"
            />
            <p className={styles.hint} style={{ marginTop: -12, marginBottom: 16 }}>
              Example: Enter <strong>1</strong> so 1 Coin = ₹1.00, or <strong>0.5</strong> so 100 Coins = ₹50.00.
            </p>
          </div>

          <div className={styles.visibility} style={{ marginTop: 8 }}>
            <div>
              <label style={{ display: "flex", alignItems: "center", gap: 8 }}>
                <FiAward aria-hidden="true" style={{ color: "#D97706" }} /> Active Conversion Preview
              </label>
              <p style={{ marginTop: 4 }}>
                {enabled
                  ? `1 Coin = ₹${val.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} · 100 Coins = ₹${(val * 100).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
                  : "Coin earning is currently paused across new orders."}
              </p>
            </div>
          </div>

          {error && (
            <p className={styles.error} role="alert">
              {error}
            </p>
          )}
          {notice && (
            <p className={styles.success} role="status">
              <FiCheck aria-hidden="true" />
              {notice}
            </p>
          )}
        </fieldset>

        <div className={styles.actions}>
          <button type="submit" className={styles.primary} disabled={saving}>
            {saving ? "Saving…" : "Save Coins Settings"}
          </button>
        </div>
      </form>
    </div>
  );
}
