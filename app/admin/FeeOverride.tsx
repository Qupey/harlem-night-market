"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

// "Fee per date" with Set custom fee / Reset to standard. Used on the vendor card in /admin and in
// the market board's vendor panel. The fee is checked and saved on the server.
const money = (cents: number) => `$${(cents / 100).toFixed(cents % 100 === 0 ? 0 : 2)}`;

export function FeeOverride({
  id,
  standardCents,
  overrideCents,
  dates,
  onChanged,
}: {
  id: string;
  standardCents: number;
  overrideCents: number | null;
  dates: number; // booked market dates, for the total
  onChanged?: (cents: number | null) => void; // when given, the page isn't refreshed (market board)
}) {
  const router = useRouter();
  const [editing, setEditing] = useState(false);
  const [value, setValue] = useState(((overrideCents ?? standardCents) / 100).toString());
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const custom = overrideCents !== null;
  const fee = overrideCents ?? standardCents;

  const save = async (cents: number | null) => {
    setSaving(true);
    setError("");
    try {
      const res = await fetch("/api/admin/vendor-fee", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, cents }),
        cache: "no-store",
      });
      const body = await res.json().catch(() => null);
      if (!res.ok) throw new Error(body?.error ?? "Couldn't save the fee.");
      setEditing(false);
      if (onChanged) onChanged(cents);
      else router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Couldn't save the fee.");
    } finally {
      setSaving(false);
    }
  };

  const submit = () => {
    const n = Number(value.replace(/[$,\s]/g, ""));
    if (!Number.isFinite(n) || n < 0 || n > 1000) {
      setError("Enter a fee from $0 to $1,000.");
      return;
    }
    void save(Math.round(n * 100));
  };

  return (
    <div className="space-y-1.5 text-sm">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <span className="text-cream">
          Fee per date: <strong className={custom ? "text-gold" : "text-cream"}>{money(fee)}</strong>{" "}
          <span className="text-muted">{custom ? `(custom · standard is ${money(standardCents)})` : "(standard)"}</span>
          {dates > 0 && (
            <span className="text-muted">
              {" "}
              · total {money(fee * dates)} for {dates} date{dates === 1 ? "" : "s"}
            </span>
          )}
        </span>
        {!editing && (
          <button type="button" onClick={() => setEditing(true)} className="text-xs font-semibold text-teal underline">
            Set custom fee
          </button>
        )}
        {!editing && custom && (
          <button type="button" onClick={() => save(null)} disabled={saving} className="text-xs font-semibold text-teal underline">
            Reset to standard
          </button>
        )}
      </div>
      {editing && (
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-cream">$</span>
          <input
            value={value}
            onChange={(e) => setValue(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                submit();
              }
              if (e.key === "Escape") setEditing(false);
            }}
            inputMode="decimal"
            autoFocus
            aria-label="Custom fee per date in dollars"
            className="field-input w-28 py-1.5"
          />
          <span className="text-xs text-muted">per date ($0 = no fee)</span>
          <button type="button" onClick={submit} disabled={saving} className="btn-secondary py-1.5">
            {saving ? "Saving..." : "Save"}
          </button>
          <button type="button" onClick={() => setEditing(false)} className="text-xs text-muted underline">
            Cancel
          </button>
        </div>
      )}
      {error && <p className="text-xs text-danger">{error}</p>}
    </div>
  );
}
