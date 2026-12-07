"use client";

import Image from "next/image";
import { useEffect, useState, useTransition } from "react";
import { matchesSearch } from "@/lib/name-search";
import {
  MAP_AREAS,
  MAP_H,
  MAP_LABELS,
  MAP_LIST_BOX,
  MAP_SPACE_COUNT,
  MAP_TITLE_BOX,
  MAP_UNITS,
  MAP_W,
  FOOD_TRUCK_SPACES,
  spaceRuleError,
  type Box,
  type MapUnit,
} from "@/lib/market-map";
import type { StoredApplication } from "@/lib/store";
import { saveMarquetaAction } from "./actions";

export type MapVendor = {
  id: string;
  name: string;
  category: string;
  status: StoredApplication["status"];
  paidDates: string[]; // dates this vendor's payment covers
  invited: boolean; // a payment invite has been sent
  assignedDates: string[];
};

type MarketDate = { id: string; label: string; short: string };
type Spaces = Record<string, Record<string, number>>; // date id -> vendor id -> space number
type SpaceChanges = Record<string, number | null>;

const DRAG_TYPE = "application/x-hnm-map-vendor";

// Same colors as the market board.
const CATEGORY_DOT: Record<string, string> = {
  "Hot Food": "bg-orange",
  "Food Truck": "bg-red-400",
  Sweets: "bg-pink",
  "Packaged Foods": "bg-teal",
  Makers: "bg-plum ring-1 ring-cream/40",
  Drinks: "bg-gold",
  Art: "bg-sky-300",
};

// Canvas units -> CSS percentages.
const pos = (b: Box): React.CSSProperties => ({
  left: `${(b.x / MAP_W) * 100}%`,
  top: `${(b.y / MAP_H) * 100}%`,
  width: `${(b.w / MAP_W) * 100}%`,
  height: `${(b.h / MAP_H) * 100}%`,
});
// Font size in canvas units (1000 units = the map's width).
const fs = (units: number): React.CSSProperties => ({ fontSize: `${units / 10}cqw` });

const applyChanges = (all: Spaces, date: string, changes: SpaceChanges): Spaces => {
  const day = { ...all[date] };
  for (const [id, space] of Object.entries(changes)) {
    if (space === null) delete day[id];
    else day[id] = space;
  }
  return { ...all, [date]: day };
};

// Payment indicator for one date (screen; print only when asked): green paid for this date,
// red invited but not paid, grey not invited yet or not accepted.
type PayState = "paid" | "unpaid" | "none";
const payState = (v: MapVendor, date: string): PayState =>
  v.paidDates.includes(date) ? "paid" : v.status === "accepted" && v.invited ? "unpaid" : "none";
const PAY_DOT: Record<PayState, string> = { paid: "bg-green-400", unpaid: "bg-red-500", none: "bg-muted/70" };
const PAY_EDGE: Record<PayState, string> = {
  paid: "shadow-[inset_0_-0.5cqw_0_0_var(--color-green-400)]",
  unpaid: "shadow-[inset_0_-0.5cqw_0_0_var(--color-red-500)]",
  none: "",
};
const PAY_LABEL: Record<PayState, string> = { paid: "Paid", unpaid: "Invited, not paid", none: "Not invited yet" };

const ordinal = (n: number) => `${n}${[11, 12, 13].includes(n % 100) ? "th" : (["th", "st", "nd", "rd"][n % 10] ?? "th")}`;
// "Saturday, December 5, 2026" -> "December 5th"
const fullDate = (label: string) =>
  label
    .replace(/^\w+,\s*/, "")
    .replace(/,\s*\d{4}$/, "")
    .replace(/(\d+)$/, (d) => ordinal(Number(d)));

export function MapBoard({
  vendors,
  initialSpaces,
  initialMarqueta,
  dates,
}: {
  vendors: MapVendor[];
  initialSpaces: Spaces | null; // null: market_spaces table missing
  initialMarqueta: Record<string, string[]> | null; // null: admin tables missing
  dates: MarketDate[];
}) {
  const [date, setDate] = useState(dates[0]?.id ?? "");
  const [spaces, setSpaces] = useState<Spaces>(initialSpaces ?? {});
  const [selected, setSelected] = useState<string | null>(null);
  const [over, setOver] = useState<string | null>(null);
  const [toast, setToast] = useState("");
  const [marqueta, setMarqueta] = useState<Record<string, string[]>>(initialMarqueta ?? {});
  const [showPayPrint, setShowPayPrint] = useState(false);
  const [find, setFind] = useState(""); // name search: highlights matches on the map, filters "Needs a spot"
  const searching = find.trim() !== ""; // vendor-facing flyers leave it off

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(""), 6000);
    return () => clearTimeout(t);
  }, [toast]);

  const current = dates.find((d) => d.id === date);
  const booked = vendors.filter((v) => v.assignedDates.includes(date)).sort((a, b) => a.name.localeCompare(b.name));
  const day = spaces[date] ?? {};
  const bySpace = new Map(booked.flatMap((v) => (day[v.id] !== undefined ? [[day[v.id], v] as const] : [])));
  const waiting = booked.filter((v) => day[v.id] === undefined);
  const waitingShown = searching ? waiting.filter((v) => matchesSearch([v.name], find)) : waiting;
  const offMap = booked.filter((v) => day[v.id] !== undefined && day[v.id] > MAP_SPACE_COUNT);
  const placedCount = booked.length - waiting.length - offMap.length;

  const save = async (changes: SpaceChanges) => {
    const undo = Object.fromEntries(Object.keys(changes).map((id) => [id, day[id] ?? null]));
    setSpaces((s) => applyChanges(s, date, changes));
    try {
      const res = await fetch("/api/admin/board/spaces", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ date, changes }),
        cache: "no-store",
      });
      const body = await res.json().catch(() => null);
      if (!res.ok) throw new Error(body?.error ?? "Saving failed.");
    } catch (err) {
      setSpaces((s) => applyChanges(s, date, undo));
      setToast(`Couldn't save: ${err instanceof Error ? err.message : "Saving failed."}`);
    }
  };

  // Put a vendor in a space; a taken space swaps (the other vendor gets this one's old spot, or waits).
  const place = (id: string, space: number) => {
    const currentSpace = day[id];
    if (currentSpace === space) return;
    const occupant = Object.keys(day).find((other) => day[other] === space && other !== id);
    const changes: SpaceChanges = { [id]: space };
    if (occupant) changes[occupant] = currentSpace ?? null;
    for (const [vid, n] of Object.entries(changes)) {
      const who = vendors.find((v) => v.id === vid);
      const err = n === null ? null : spaceRuleError(n, who?.category, who?.name);
      if (err) {
        setToast(err);
        return;
      }
    }
    void save(changes);
  };
  const unplace = (id: string) => {
    if (day[id] !== undefined) void save({ [id]: null });
  };

  const dropProps = (key: string, onDrop: (id: string) => void) => ({
    onDragOver: (e: React.DragEvent) => {
      if (!e.dataTransfer.types.includes(DRAG_TYPE)) return;
      e.preventDefault();
      e.stopPropagation();
      setOver(key);
    },
    onDragLeave: (e: React.DragEvent) => {
      if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setOver(null);
    },
    onDrop: (e: React.DragEvent) => {
      e.preventDefault();
      e.stopPropagation();
      setOver(null);
      const id = e.dataTransfer.getData(DRAG_TYPE);
      if (id) onDrop(id);
      setSelected(null);
    },
  });

  const dragProps = (v: MapVendor) => ({
    draggable: true,
    onDragStart: (e: React.DragEvent) => {
      e.dataTransfer.setData(DRAG_TYPE, v.id);
      e.dataTransfer.effectAllowed = "move";
    },
  });

  // Tap to pick a vendor, then tap a spot (works on tablets too).
  const clickSpot = (space: number) => {
    if (selected) {
      place(selected, space);
      setSelected(null);
    } else {
      const v = bySpace.get(space);
      if (v) setSelected(v.id);
    }
  };

  const spot = (space: number, opts: { fill?: boolean; compact?: boolean } = {}) => {
    const v = bySpace.get(space);
    const key = `s${space}`;
    const isOver = over === key;
    const isSel = v && selected === v.id;
    return (
      <button
        type="button"
        key={space}
        {...dropProps(key, (id) => place(id, space))}
        {...(v ? dragProps(v) : {})}
        onClick={() => clickSpot(space)}
        title={v ? `#${space} · ${v.name} · ${PAY_LABEL[payState(v, date)]}` : `#${space} · open`}
        className={`relative flex h-full w-full min-w-0 flex-col items-center justify-center overflow-hidden px-[0.4cqw] text-center leading-tight transition
          ${v ? `cursor-grab bg-panel text-cream print:bg-white print:text-black ${PAY_EDGE[payState(v, date)]} ${showPayPrint ? "" : "print:shadow-none"}` : "border border-dashed border-line/80 text-muted print:border-transparent print:text-transparent"}
          ${isOver ? "!bg-gold/30 outline-2 outline-gold" : ""} ${isSel ? "outline-2 outline-orange" : ""}
          ${selected && !isSel ? "hover:bg-gold/15" : v ? "hover:bg-line/60" : ""}
          ${searching && v ? (matchesSearch([v.name], find) ? "z-10 outline-3 outline-gold print:outline-0" : "opacity-30 print:opacity-100") : ""}`}
      >
        <span className="absolute left-[0.4cqw] top-[0.2cqw] font-bold text-gold print:text-black" style={fs(opts.compact ? 10 : 11)}>
          {space}
        </span>
        {v && (
          <span
            className={`absolute right-[0.5cqw] top-[0.5cqw] h-[1.2cqw] w-[1.2cqw] rounded-full ring-1 ring-navy-deep [print-color-adjust:exact] ${showPayPrint ? "" : "print:hidden"} ${PAY_DOT[payState(v, date)]}`}
            aria-label={PAY_LABEL[payState(v, date)]}
          />
        )}
        {v ? (
          <span className="font-semibold [overflow-wrap:anywhere]" style={fs(opts.fill ? 15 : opts.compact ? 11.5 : 13)}>
            {v.name}
          </span>
        ) : (
          <span className="print:hidden" style={fs(10)}>
            {FOOD_TRUCK_SPACES.includes(space) ? "food truck only" : "open"}
          </span>
        )}
      </button>
    );
  };

  const unit = (u: MapUnit) => {
    const base = "absolute flex border-2 border-cream/70 bg-navy-deep/40 print:border-black print:bg-white";
    if (u.kind !== "container") {
      return (
        <div key={u.spaces[0]} style={pos(u)} className={`${base} ${u.kind === "truck" ? "rounded-xl" : "rounded-sm"}`}>
          {spot(u.spaces[0], { compact: u.w < 120 })}
        </div>
      );
    }
    const [a, b] = u.spaces;
    const va = bySpace.get(a);
    const vb = bySpace.get(b);
    // One vendor: they fill the container; the empty half stays as a small drop strip (not printed).
    if ((va && !vb) || (!va && vb)) {
      const filled = va ? a : b;
      const empty = va ? b : a;
      return (
        <div key={a} style={pos(u)} className={`${base} flex-col`}>
          <div className="min-h-0 flex-1">{spot(filled, { fill: true })}</div>
          <div className="h-[24%] border-t border-dashed border-line/60 print:hidden">{spot(empty, { compact: true })}</div>
        </div>
      );
    }
    return (
      <div key={a} style={pos(u)} className={`${base} flex-col divide-y divide-cream/40 print:divide-black`}>
        <div className="min-h-0 flex-1">{spot(a)}</div>
        <div className="min-h-0 flex-1">{spot(b)}</div>
      </div>
    );
  };

  const names = marqueta[date] ?? [];

  return (
    <div className="mt-6 print:mt-0">
      <div className="flex flex-wrap items-center gap-2 print:hidden">
        {dates.map((d) => (
          <button
            key={d.id}
            type="button"
            onClick={() => {
              setDate(d.id);
              setSelected(null);
            }}
            className={`rounded-lg px-4 py-2 font-display text-xl uppercase tracking-wide ${
              d.id === date ? "bg-orange text-navy-deep" : "border border-line text-cream hover:border-teal"
            }`}
          >
            Sat {d.short.replace(/(\d+)$/, (n) => ordinal(Number(n)))}
          </button>
        ))}
        <label className="ml-auto flex items-center gap-2 text-sm text-muted">
          <input type="checkbox" checked={showPayPrint} onChange={(e) => setShowPayPrint(e.target.checked)} className="h-4 w-4 accent-orange" />
          Show paid status when printing
        </label>
        <button type="button" onClick={() => window.print()} className="btn-secondary">
          Print / Save as PDF
        </button>
      </div>
      {initialSpaces === null && (
        <p className="mt-4 rounded-lg border border-danger/60 bg-danger/10 p-3 text-sm text-danger print:hidden">
          Space numbers can&rsquo;t be saved until supabase/add-market-spaces.sql has been run in Supabase.
        </p>
      )}

      <div className="mt-4 grid gap-6 lg:grid-cols-[minmax(0,1fr)_18rem] print:mt-0 print:block">
        {/* The map */}
        <div className="mx-auto w-full max-w-[60rem] print:max-w-[5.95in]">
          <div
            className="relative w-full rounded-xl border border-line bg-navy-deep/30 [container-type:inline-size] print:rounded-none print:border-0 print:bg-white"
            style={{ aspectRatio: `${MAP_W} / ${MAP_H}` }}
          >
            {MAP_AREAS.map((a, i) => (
              <div key={i} style={pos(a)} className="absolute border-[0.5cqw] border-cream/80 print:border-black">
                {a.title && (
                  <p className="display mt-[0.8cqw] text-center text-cream print:text-black" style={fs(a.title.length > 12 ? 36 : 44)}>
                    {a.title}
                  </p>
                )}
                {a.subtitle && (
                  <p className="text-center font-semibold uppercase tracking-wider text-muted print:text-black" style={fs(13)}>
                    {a.subtitle}
                  </p>
                )}
              </div>
            ))}

            {MAP_LABELS.map((l) => (
              <div
                key={l.text}
                style={pos(l)}
                className={`absolute flex items-center justify-center text-center font-extrabold uppercase leading-tight ${
                  l.kind === "fixture"
                    ? "border-[0.4cqw] border-cream/80 text-cream print:border-black print:text-black"
                    : l.kind === "round"
                      ? "rounded-full border-[0.3cqw] border-cream/80 text-cream print:border-black print:text-black"
                      : l.kind === "entrance"
                        ? "bg-navy text-teal print:bg-white print:text-black"
                        : "justify-start text-left text-orange print:text-black"
                }`}
              >
                <span style={fs(l.kind === "fixture" ? (l.text === "Stage" ? 42 : 18) : l.kind === "heading" ? 26 : l.kind === "round" ? 12 : 16)}>
                  {l.text}
                </span>
              </div>
            ))}

            {/* Logo and title */}
            <div style={pos(MAP_TITLE_BOX)} className="absolute flex flex-col items-center justify-center gap-[1cqw] text-center">
              <Image src="/logos/harlem-night-market.png" alt="Harlem Night Market" width={700} height={310} className="h-auto w-[80%]" />
              <p className="display whitespace-nowrap text-cream print:text-black" style={fs(30)}>
                {current ? fullDate(current.label) : ""} Vendor Map
              </p>
            </div>

            {/* La Marqueta (115th) list */}
            <ul style={pos(MAP_LIST_BOX)} className="absolute space-y-[0.6cqw] overflow-hidden font-semibold text-cream print:text-black">
              {names.length === 0 ? (
                <li className="italic text-muted print:hidden" style={fs(14)}>
                  Add names in the list on the right
                </li>
              ) : (
                names.map((n, i) => (
                  <li key={`${n}-${i}`} style={fs(names.length > 10 ? 14 : 17)}>
                    {n}
                  </li>
                ))
              )}
            </ul>

            {MAP_UNITS.map(unit)}
          </div>
          <p className={`mt-2 flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-xs text-muted print:text-black ${showPayPrint ? "" : "print:hidden"}`}>
            {(["paid", "unpaid", "none"] as const).map((k) => (
              <span key={k} className="flex items-center gap-1.5">
                <span className={`h-2.5 w-2.5 rounded-full [print-color-adjust:exact] ${PAY_DOT[k]}`} aria-hidden />
                {PAY_LABEL[k]} · {booked.filter((v) => day[v.id] !== undefined && payState(v, date) === k).length}
              </span>
            ))}
          </p>
          <p className="mt-1 text-center text-xs text-muted print:hidden">
            {placedCount} of {booked.length} vendors booked for {current ? `Sat ${current.short}` : "this date"} are on the map.
          </p>
        </div>

        {/* Side panel */}
        <aside className="space-y-5 print:hidden">
          <label className="relative block">
            <span className="sr-only">Find a vendor by name</span>
            <input type="search" value={find} onChange={(e) => setFind(e.target.value)} placeholder="Find a vendor by name" className="field-input pr-9 text-sm" />
            {find && (
              <button type="button" onClick={() => setFind("")} aria-label="Clear search" className="absolute right-2 top-1/2 -translate-y-1/2 px-1 text-lg leading-none text-muted hover:text-cream">
                ×
              </button>
            )}
          </label>
          {searching && (
            <p className="-mt-3 text-xs text-muted">
              {booked.filter((v) => matchesSearch([v.name], find)).length} match(es) for this date, highlighted on the map.
            </p>
          )}
          <section
            {...dropProps("waiting", unplace)}
            className={`rounded-xl border-2 p-3 ${over === "waiting" ? "border-gold bg-gold/10" : "border-gold/50 bg-gold/5"}`}
          >
            <h2 className="text-xs font-bold uppercase tracking-wide text-gold">Needs a spot · {waiting.length}</h2>
            <p className="mt-1 text-xs text-muted">Booked for this date but not on the map yet.</p>
            <ul className="mt-2 flex flex-col gap-1.5">
              {waitingShown.map((v) => (
                <li key={v.id}>
                  <VendorChip v={v} pay={payState(v, date)} selected={selected === v.id} onClick={() => setSelected(selected === v.id ? null : v.id)} drag={dragProps(v)} />
                </li>
              ))}
              {waiting.length === 0 && <li className="py-2 text-center text-xs text-muted">Everyone has a spot.</li>}
            </ul>
            {selected && (
              <p className="mt-2 text-xs text-orange">
                Now tap a spot on the map.{" "}
                <button type="button" className="underline" onClick={() => setSelected(null)}>
                  Cancel
                </button>
              </p>
            )}
          </section>

          {offMap.length > 0 && (
            <section className="rounded-xl border border-line bg-panel p-3">
              <h2 className="text-xs font-bold uppercase tracking-wide text-muted">Space number not on the map</h2>
              <ul className="mt-2 flex flex-col gap-1.5">
                {offMap.map((v) => (
                  <li key={v.id} className="flex items-center gap-2">
                    <span className="display w-8 text-center text-lg text-gold">{day[v.id]}</span>
                    <VendorChip v={v} pay={payState(v, date)} selected={selected === v.id} onClick={() => setSelected(selected === v.id ? null : v.id)} drag={dragProps(v)} />
                  </li>
                ))}
              </ul>
            </section>
          )}

          <MarquetaEditor
            key={date}
            date={date}
            names={names}
            disabled={initialMarqueta === null}
            onSaved={(list) => setMarqueta((m) => ({ ...m, [date]: list }))}
            onError={setToast}
          />
        </aside>
      </div>

      {toast && (
        <p role="status" className="fixed bottom-4 left-1/2 z-50 -translate-x-1/2 rounded-lg bg-pink px-4 py-3 text-sm font-semibold text-cream shadow-xl print:hidden">
          {toast}
        </p>
      )}
    </div>
  );
}

function VendorChip({
  v,
  pay,
  selected,
  onClick,
  drag,
}: {
  v: MapVendor;
  pay: PayState;
  selected: boolean;
  onClick: () => void;
  drag: { draggable: boolean; onDragStart: (e: React.DragEvent) => void };
}) {
  return (
    <button
      type="button"
      {...drag}
      onClick={onClick}
      className={`flex w-full cursor-grab items-center gap-2 rounded-lg border bg-panel px-2.5 py-2 text-left text-sm text-cream ${
        selected ? "border-orange ring-2 ring-orange" : "border-line hover:border-teal"
      }`}
    >
      <span className={`h-2.5 w-2.5 shrink-0 rounded-full ${CATEGORY_DOT[v.category] ?? "bg-muted/60"}`} aria-hidden />
      <span className="min-w-0 flex-1 truncate font-semibold">{v.name}</span>
      <span className={`h-2.5 w-2.5 shrink-0 rounded-full ${PAY_DOT[pay]}`} title={PAY_LABEL[pay]} />
      <span className="shrink-0 text-[10px] uppercase text-muted">{v.status !== "accepted" ? v.status.replace("_", " ") : PAY_LABEL[pay]}</span>
    </button>
  );
}

function MarquetaEditor({
  date,
  names,
  disabled,
  onSaved,
  onError,
}: {
  date: string;
  names: string[];
  disabled: boolean;
  onSaved: (names: string[]) => void;
  onError: (msg: string) => void;
}) {
  const [text, setText] = useState(names.join("\n"));
  const [saved, setSaved] = useState(false);
  const [pending, start] = useTransition();
  return (
    <section className="rounded-xl border border-line bg-panel p-3">
      <h2 className="text-xs font-bold uppercase tracking-wide text-teal">La Marqueta · 115th St</h2>
      <p className="mt-1 text-xs text-muted">Year-round vendors inside the market. One name per line; shown as a list on the map.</p>
      {disabled ? (
        <p className="mt-2 text-xs text-danger">This list can be saved once admin logins are set up (supabase/add-admin-logins.sql).</p>
      ) : (
        <>
          <textarea
            value={text}
            onChange={(e) => {
              setText(e.target.value);
              setSaved(false);
            }}
            rows={8}
            className="field-input mt-2 text-sm"
            placeholder={"Cocotazo\nCarmen Ayala\nCafe Raíces"}
          />
          <div className="mt-2 flex items-center gap-3">
            <button
              type="button"
              disabled={pending}
              onClick={() =>
                start(async () => {
                  const r = await saveMarquetaAction(date, text);
                  if (r.ok) {
                    onSaved(r.names);
                    setText(r.names.join("\n"));
                    setSaved(true);
                  } else onError(r.error ?? "Couldn't save the list.");
                })
              }
              className="btn-secondary"
            >
              {pending ? "Saving..." : "Save list"}
            </button>
            {saved && <span className="text-xs text-teal">Saved</span>}
          </div>
        </>
      )}
    </section>
  );
}
