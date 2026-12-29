"use client";

import Link from "next/link";
import { useState } from "react";
import {
  FiArrowLeft,
  FiArrowRight,
  FiCheckCircle,
  FiGift,
  FiLock,
  FiMail,
  FiShield,
  FiSmartphone,
  FiTruck,
  FiUser,
  FiZap,
  FiAlertCircle,
} from "react-icons/fi";
import { business } from "../../lib/business.mjs";
import styles from "./page.module.css";

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

const FEATURES = [
  {
    Icon: FiZap,
    title: "Faster One-Tap Checkout",
    desc: "Saved delivery addresses and seamless Razorpay payments built for speed.",
  },
  {
    Icon: FiTruck,
    title: "Real-Time Order Tracking",
    desc: "Instant updates from confirmation and packing straight to your doorstep.",
  },
  {
    Icon: FiGift,
    title: "Early-Bird Exclusive Access",
    desc: "Priority app download link plus special launch offers for early members.",
  },
];

export default function WaitlistPage() {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [submitted, setSubmitted] = useState(null);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");

    const cleanName = name.trim();
    const cleanEmail = email.trim().toLowerCase();

    if (cleanName.length < 2) {
      setError("Please enter your full name.");
      return;
    }

    if (!EMAIL_REGEX.test(cleanEmail)) {
      setError("Please enter a valid email address so we can send your download link.");
      return;
    }

    setBusy(true);
    try {
      const res = await fetch("/api/waitlist", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: cleanName, email: cleanEmail }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        setError(data.message || "Something went wrong. Please try again.");
        return;
      }
      setSubmitted({
        name: cleanName,
        email: cleanEmail,
        message:
          data.message ||
          "You will receive an email from the SellersKing team with the app download link to be an early user in a few hours.",
      });
    } catch {
      setError("Network error. Please check your connection and try again.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className={styles.page}>
      <div className={styles.bgGlowTop} aria-hidden="true" />
      <div className={styles.bgGlowBottom} aria-hidden="true" />

      <div className={styles.inner}>
        <div className={styles.topRow}>
          <Link href="/" className={styles.backLink}>
            <FiArrowLeft aria-hidden="true" />
            <span>Back to {business.name}</span>
          </Link>
        </div>

        <div className={styles.grid}>
          {/* Left column: Value proposition & trust */}
          <section className={styles.heroCol} aria-labelledby="waitlist-heading">
            <div className={styles.pillBadge}>
              <span className={styles.pulseDot} aria-hidden="true" />
              <span>EARLY ACCESS &bull; OFFICIAL APP</span>
            </div>

            <h1 id="waitlist-heading" className={styles.title}>
              Get Early Access to the{" "}
              <span className={styles.titleAccent}>SellersKing</span> App
            </h1>

            <p className={styles.subtitle}>
              Join our priority waitlist to receive your personal download link directly in your
              inbox before the public release. Faster shopping, live order updates, and exclusive
              perks — straight from {business.name}.
            </p>

            <div className={styles.featureList}>
              {FEATURES.map(({ Icon, title, desc }) => (
                <div key={title} className={styles.featureItem}>
                  <div className={styles.featureIcon}>
                    <Icon aria-hidden="true" />
                  </div>
                  <div>
                    <h2 className={styles.featureTitle}>{title}</h2>
                    <p className={styles.featureDesc}>{desc}</p>
                  </div>
                </div>
              ))}
            </div>

            <div className={styles.trustBar} aria-label="Security and trust assurances">
              <div className={styles.trustItem}>
                <FiShield aria-hidden="true" />
                <span>100% Official App</span>
              </div>
              <div className={styles.trustItem}>
                <FiLock aria-hidden="true" />
                <span>Encrypted &amp; Secure</span>
              </div>
              <div className={styles.trustItem}>
                <FiSmartphone aria-hidden="true" />
                <span>Early-User Priority</span>
              </div>
            </div>
          </section>

          {/* Right column: Elevated signup card */}
          <section className={styles.cardCol} aria-label="Join the waitlist">
            <div className={styles.card}>
              {submitted ? (
                <div className={styles.successState} role="status" aria-live="polite">
                  <div className={styles.successIconWrap}>
                    <FiCheckCircle aria-hidden="true" />
                  </div>
                  <h2 className={styles.successTitle}>You&apos;re on the Early Access List!</h2>
                  <p className={styles.successMessage}>
                    You will receive an email from the <strong>SellersKing team</strong> with the
                    app download link to be an early user in a few hours.
                  </p>

                  <div className={styles.summaryBox}>
                    <div className={styles.summaryRow}>
                      <span>Name</span>
                      <strong>{submitted.name}</strong>
                    </div>
                    <div className={styles.summaryRow}>
                      <span>Email</span>
                      <strong>{submitted.email}</strong>
                    </div>
                  </div>

                  <p className={styles.spamTip}>
                    Please check your Inbox (and Spam/Promotions folder just in case) over the next
                    few hours.
                  </p>

                  <div className={styles.successActions}>
                    <Link href="/" className={styles.primaryBtn}>
                      <span>Continue Shopping</span>
                      <FiArrowRight aria-hidden="true" />
                    </Link>
                    <button
                      type="button"
                      className={styles.secondaryBtn}
                      onClick={() => {
                        setSubmitted(null);
                        setName("");
                        setEmail("");
                        setError("");
                      }}
                    >
                      Add another email
                    </button>
                  </div>
                </div>
              ) : (
                <>
                  <div className={styles.cardHeader}>
                    <div className={styles.appIconTile}>
                      <FiSmartphone aria-hidden="true" />
                    </div>
                    <div>
                      <h2 className={styles.cardTitle}>Reserve Your Spot</h2>
                      <p className={styles.cardSubtitle}>
                        We&apos;ll email your official download link directly.
                      </p>
                    </div>
                  </div>

                  {error && (
                    <div className={styles.errorAlert} role="alert">
                      <FiAlertCircle aria-hidden="true" />
                      <span>{error}</span>
                    </div>
                  )}

                  <form onSubmit={handleSubmit} className={styles.form} noValidate>
                    <label htmlFor="waitlist-name" className={styles.field}>
                      <span className={styles.label}>Full Name</span>
                      <div className={styles.inputWrap}>
                        <FiUser className={styles.inputIcon} aria-hidden="true" />
                        <input
                          id="waitlist-name"
                          type="text"
                          autoComplete="name"
                          placeholder="Enter your full name"
                          value={name}
                          onChange={(e) => {
                            setName(e.target.value);
                            if (error) setError("");
                          }}
                          maxLength={100}
                          required
                          disabled={busy}
                        />
                      </div>
                    </label>

                    <label htmlFor="waitlist-email" className={styles.field}>
                      <span className={styles.label}>Email Address</span>
                      <div className={styles.inputWrap}>
                        <FiMail className={styles.inputIcon} aria-hidden="true" />
                        <input
                          id="waitlist-email"
                          type="email"
                          autoComplete="email"
                          placeholder="you@example.com"
                          value={email}
                          onChange={(e) => {
                            setEmail(e.target.value);
                            if (error) setError("");
                          }}
                          maxLength={254}
                          required
                          disabled={busy}
                        />
                      </div>
                    </label>

                    <button type="submit" className={styles.primaryBtn} disabled={busy}>
                      {busy ? (
                        <span>Joining Waitlist&hellip;</span>
                      ) : (
                        <>
                          <span>Send Me the App Link</span>
                          <FiArrowRight aria-hidden="true" />
                        </>
                      )}
                    </button>
                  </form>

                  <div className={styles.cardFooter}>
                    <FiLock aria-hidden="true" />
                    <span>
                      Zero spam guarantee. Used strictly by {business.name} to deliver your early
                      access link.
                    </span>
                  </div>
                </>
              )}
            </div>

            <p className={styles.verifiedNote}>
              Verified official page of <strong>{business.name}</strong> &bull; Support:{" "}
              <a href={`mailto:${business.email}`}>{business.email}</a>
            </p>
          </section>
        </div>
      </div>
    </main>
  );
}
