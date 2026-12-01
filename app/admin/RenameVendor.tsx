"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

// "Edit name" for a vendor's business name. Saves straight away; the new name shows everywhere
// (admin, market board, map, the public Vendors page, emails). The old name goes in the change log.
export function RenameVendor({
  id,
  name,
  onRenamed,
  className = "",
}: {
  id: string;
  name: string;
  onRenamed?: (name: string) => void; // when given, the page isn't refreshed (e.g. the market board)
  className?: string;
}) {
  const router = useRouter();
  const [editing, setEditing] = useState(false);
  const [value, setValue] = useState(name);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const save = async () => {
    const next = value.replace(/\s+/g, " ").trim();
    if (!next) return setError("Enter a name.");
    if (next === name) return setEditing(false);
    setSaving(true);
    setError("");
    try {
      const res = await fetch("/api/admin/vendor-name", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, name: next }),
        cache: "no-store",
      });
      const body = await res.json().catch(() => null);
      if (!res.ok) throw new Error(body?.error ?? "Couldn't save the name.");
      setEditing(false);
      if (onRenamed) onRenamed(body.name);
      else router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Couldn't save the name.");
    } finally {
      setSaving(false);
    }
  };

  if (!editing) {
    return (
      <button
        type="button"
        onClick={() => {
          setValue(name);
          setEditing(true);
        }}
        className={`text-xs font-semibold text-teal underline-offset-2 hover:underline ${className}`}
      >
        Edit name
      </button>
    );
  }
  return (
    <div className={`flex w-full flex-col gap-1 ${className}`}>
      <div className="flex flex-wrap items-center gap-2">
        <input
          value={value}
          onChange={(e) => setValue(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              void save();
            }
            if (e.key === "Escape") setEditing(false);
          }}
          maxLength={120}
          autoFocus
          aria-label="Business name"
          className="field-input min-w-0 flex-1 py-1.5 text-sm"
        />
        <button type="button" onClick={save} disabled={saving} className="btn-secondary py-1.5">
          {saving ? "Saving..." : "Save"}
        </button>
        <button type="button" onClick={() => setEditing(false)} className="text-xs text-muted underline">
          Cancel
        </button>
      </div>
      {error && <p className="text-xs text-danger">{error}</p>}
    </div>
  );
}
