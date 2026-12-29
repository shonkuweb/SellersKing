"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  FiCheck,
  FiCopy,
  FiDownload,
  FiExternalLink,
  FiMail,
  FiRefreshCw,
  FiSearch,
  FiTrash2,
} from "react-icons/fi";
import styles from "./WaitlistPanel.module.css";

function formatDate(iso) {
  if (!iso) return "—";
  try {
    return new Date(iso).toLocaleString("en-IN", {
      day: "2-digit",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return iso;
  }
}

function escapeCsvCell(val) {
  const str = String(val ?? "");
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export default function WaitlistPanel({ active }) {
  const [entries, setEntries] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [copiedId, setCopiedId] = useState(null);
  const [deletingId, setDeletingId] = useState(null);

  const loadWaitlist = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/waitlist", { cache: "no-store" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Unable to load waitlist signups.");
      setEntries(Array.isArray(data.entries) ? data.entries : []);
    } catch (err) {
      setError(err.message || "Unable to load waitlist signups.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (active) {
      loadWaitlist();
    }
  }, [active, loadWaitlist]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return entries;
    return entries.filter(
      (item) =>
        String(item.name || "").toLowerCase().includes(q) ||
        String(item.email || "").toLowerCase().includes(q)
    );
  }, [entries, search]);

  const copyEmail = async (entry) => {
    try {
      await navigator.clipboard.writeText(entry.email);
      setCopiedId(entry.id);
      setTimeout(() => setCopiedId((prev) => (prev === entry.id ? null : prev)), 1500);
    } catch {}
  };

  const exportCsv = () => {
    if (!entries.length) return;
    const header = ["Name", "Email", "Joined At"];
    const rows = entries.map((e) => [
      escapeCsvCell(e.name),
      escapeCsvCell(e.email),
      escapeCsvCell(e.createdAt),
    ]);
    const csv = [header.join(","), ...rows.map((r) => r.join(","))].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `sellersking-waitlist-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const removeEntry = async (entry) => {
    if (!window.confirm(`Remove ${entry.email} from the waitlist?`)) return;
    setDeletingId(entry.id);
    setError("");
    try {
      const res = await fetch(`/api/waitlist?id=${encodeURIComponent(entry.id)}`, {
        method: "DELETE",
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Unable to remove entry.");
      setEntries((prev) => prev.filter((item) => item.id !== entry.id));
    } catch (err) {
      setError(err.message || "Unable to remove entry.");
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className={styles.panel}>
      <div className={styles.topBar}>
        <div className={styles.statCard}>
          <div className={styles.statIcon}>
            <FiMail aria-hidden="true" />
          </div>
          <div>
            <span className={styles.statLabel}>Total Waitlist Signups</span>
            <strong className={styles.statValue}>{entries.length}</strong>
          </div>
        </div>

        <div className={styles.actions}>
          <Link href="/waitlist" target="_blank" className={styles.linkBtn}>
            <FiExternalLink aria-hidden="true" />
            <span>Open /waitlist</span>
          </Link>
          <button
            type="button"
            className={styles.secondaryBtn}
            onClick={loadWaitlist}
            disabled={loading}
          >
            <FiRefreshCw aria-hidden="true" />
            <span>Refresh</span>
          </button>
          <button
            type="button"
            className={styles.primaryBtn}
            onClick={exportCsv}
            disabled={!entries.length}
          >
            <FiDownload aria-hidden="true" />
            <span>Export CSV</span>
          </button>
        </div>
      </div>

      <div className={styles.searchBar}>
        <FiSearch className={styles.searchIcon} aria-hidden="true" />
        <input
          type="text"
          placeholder="Search waitlist by name or email..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          aria-label="Search waitlist"
        />
      </div>

      {error && (
        <div className={styles.errorBox} role="alert">
          {error}
        </div>
      )}

      {loading ? (
        <div className={styles.emptyState}>Loading waitlist signups&hellip;</div>
      ) : filtered.length === 0 ? (
        <div className={styles.emptyState}>
          <FiMail aria-hidden="true" />
          <p>{entries.length === 0 ? "No one has joined the waitlist yet." : "No matching signups found."}</p>
        </div>
      ) : (
        <div className={styles.tableWrap}>
          <table className={styles.table}>
            <thead>
              <tr>
                <th>#</th>
                <th>Name</th>
                <th>Email Address</th>
                <th>Signed Up</th>
                <th style={{ width: 120, textAlign: "right" }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((entry, idx) => (
                <tr key={entry.id || entry.email}>
                  <td className={styles.indexCell}>{idx + 1}</td>
                  <td className={styles.nameCell}>{entry.name || "—"}</td>
                  <td className={styles.emailCell}>
                    <a href={`mailto:${entry.email}`}>{entry.email}</a>
                  </td>
                  <td className={styles.dateCell}>{formatDate(entry.createdAt)}</td>
                  <td className={styles.actionCell}>
                    <button
                      type="button"
                      className={styles.iconBtn}
                      onClick={() => copyEmail(entry)}
                      title="Copy email"
                      aria-label={`Copy ${entry.email}`}
                    >
                      {copiedId === entry.id ? <FiCheck aria-hidden="true" /> : <FiCopy aria-hidden="true" />}
                    </button>
                    <button
                      type="button"
                      className={`${styles.iconBtn} ${styles.deleteBtn}`}
                      onClick={() => removeEntry(entry)}
                      disabled={deletingId === entry.id}
                      title="Remove entry"
                      aria-label={`Remove ${entry.email}`}
                    >
                      <FiTrash2 aria-hidden="true" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
