"use client";

import { FiBriefcase, FiHome, FiMapPin } from "react-icons/fi";
import { ADDRESS_TYPES } from "../../lib/address.mjs";
import { INDIAN_STATES, getStateFromPincode } from "../../lib/indian-regions.mjs";
import styles from "./AddressFields.module.css";

const TYPE_ICONS = {
  Home: FiHome,
  Work: FiBriefcase,
  Other: FiMapPin,
};

export default function AddressFields({
  value,
  onChange,
  idPrefix = "addr",
  disabled = false,
  required = true,
  compact = false,
}) {
  const fields = value || {};

  const update = (key, val) => {
    const next = { ...fields, [key]: val };
    onChange(next);
  };

  const handlePincodeChange = (e) => {
    const clean = e.target.value.replace(/\D/g, "").slice(0, 6);
    const next = { ...fields, pincode: clean };
    if (clean.length === 6) {
      const detected = getStateFromPincode(clean);
      if (detected) next.state = detected;
    }
    onChange(next);
  };

  return (
    <div className={`${styles.wrapper} ${compact ? styles.compact : ""}`}>
      <div className={styles.grid}>
        <label htmlFor={`${idPrefix}-houseNo`} className={`${styles.field} ${styles.fullWidth}`}>
          <span className={styles.label}>
            House / Flat / Building No. &amp; Name {required && <span className={styles.req}>*</span>}
          </span>
          <input
            id={`${idPrefix}-houseNo`}
            type="text"
            autoComplete="address-line1"
            placeholder="e.g. Flat 3B, Sunrise Residency, House No. 12"
            value={fields.houseNo || ""}
            onChange={(e) => update("houseNo", e.target.value)}
            maxLength={140}
            required={required}
            disabled={disabled}
          />
        </label>

        <label htmlFor={`${idPrefix}-street`} className={`${styles.field} ${styles.fullWidth}`}>
          <span className={styles.label}>
            Street / Road / Colony / Village {required && <span className={styles.req}>*</span>}
          </span>
          <input
            id={`${idPrefix}-street`}
            type="text"
            autoComplete="address-line2"
            placeholder="e.g. MG Road, Ward 5, Shanti Colony"
            value={fields.street || ""}
            onChange={(e) => update("street", e.target.value)}
            maxLength={180}
            required={required}
            disabled={disabled}
          />
        </label>

        <label htmlFor={`${idPrefix}-locality`} className={styles.field}>
          <span className={styles.label}>
            Area / Locality / Post Office {required && <span className={styles.req}>*</span>}
          </span>
          <input
            id={`${idPrefix}-locality`}
            type="text"
            placeholder="e.g. Nayabasat, Salt Lake Sector V"
            value={fields.locality || ""}
            onChange={(e) => update("locality", e.target.value)}
            maxLength={120}
            required={required}
            disabled={disabled}
          />
        </label>

        <label htmlFor={`${idPrefix}-landmark`} className={styles.field}>
          <span className={styles.label}>Landmark (optional)</span>
          <input
            id={`${idPrefix}-landmark`}
            type="text"
            placeholder="e.g. Near State Bank / Shiv Temple"
            value={fields.landmark || ""}
            onChange={(e) => update("landmark", e.target.value)}
            maxLength={120}
            disabled={disabled}
          />
        </label>

        <label htmlFor={`${idPrefix}-city`} className={styles.field}>
          <span className={styles.label}>
            City / Town / District {required && <span className={styles.req}>*</span>}
          </span>
          <input
            id={`${idPrefix}-city`}
            type="text"
            autoComplete="address-level2"
            placeholder="e.g. Kolkata / Medinipur"
            value={fields.city || ""}
            onChange={(e) => update("city", e.target.value)}
            maxLength={100}
            required={required}
            disabled={disabled}
          />
        </label>

        <label htmlFor={`${idPrefix}-pincode`} className={styles.field}>
          <span className={styles.label}>
            Pincode {required && <span className={styles.req}>*</span>}
          </span>
          <input
            id={`${idPrefix}-pincode`}
            type="text"
            inputMode="numeric"
            autoComplete="postal-code"
            pattern="[1-9][0-9]{5}"
            maxLength={6}
            placeholder="6-digit PIN (e.g. 721253)"
            value={fields.pincode || ""}
            onChange={handlePincodeChange}
            required={required}
            disabled={disabled}
          />
        </label>

        <label htmlFor={`${idPrefix}-state`} className={`${styles.field} ${styles.fullWidth}`}>
          <span className={styles.label}>
            State / Union Territory {required && <span className={styles.req}>*</span>}
          </span>
          <select
            id={`${idPrefix}-state`}
            autoComplete="address-level1"
            value={fields.state || ""}
            onChange={(e) => update("state", e.target.value)}
            required={required}
            disabled={disabled}
          >
            <option value="">-- Select State / UT --</option>
            {INDIAN_STATES.map((st) => (
              <option key={st} value={st}>
                {st}
              </option>
            ))}
          </select>
        </label>

        <label htmlFor={`${idPrefix}-altPhone`} className={`${styles.field} ${styles.fullWidth}`}>
          <span className={styles.label}>Alternate Mobile Number (optional)</span>
          <input
            id={`${idPrefix}-altPhone`}
            type="tel"
            inputMode="tel"
            maxLength={16}
            pattern="(\+?91)?[6-9][0-9]{9}"
            placeholder="10-digit backup number for delivery"
            value={fields.altPhone || ""}
            onChange={(e) => update("altPhone", e.target.value)}
            disabled={disabled}
          />
        </label>

        <div className={`${styles.field} ${styles.fullWidth}`}>
          <span className={styles.label}>Address Type</span>
          <div className={styles.typeRow} role="radiogroup" aria-label="Address type">
            {ADDRESS_TYPES.map((type) => {
              const Icon = TYPE_ICONS[type] || FiMapPin;
              const active = (fields.addressType || "Home") === type;
              return (
                <button
                  key={type}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  disabled={disabled}
                  className={`${styles.typeBtn} ${active ? styles.typeBtnActive : ""}`}
                  onClick={() => update("addressType", type)}
                >
                  <Icon aria-hidden="true" />
                  <span>{type}</span>
                </button>
              );
            })}
          </div>
        </div>

        <label htmlFor={`${idPrefix}-instructions`} className={`${styles.field} ${styles.fullWidth}`}>
          <span className={styles.label}>Delivery Instructions (optional)</span>
          <textarea
            id={`${idPrefix}-instructions`}
            rows={2}
            maxLength={200}
            placeholder="e.g. Gate code, call before delivery, leave with security"
            value={fields.deliveryInstructions || ""}
            onChange={(e) => update("deliveryInstructions", e.target.value)}
            disabled={disabled}
          />
        </label>
      </div>
    </div>
  );
}
