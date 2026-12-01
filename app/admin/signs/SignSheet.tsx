"use client";

import Image from "next/image";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { saveSignScaleAction } from "./actions";

export type SignVendor = { id: string; name: string; dates: string[]; artist: boolean }; // dates that get a sign
type MarketDate = { id: string; label: string; short: string };
type Sign = { key: string; name: string; group: "vendors" | "marqueta"; artist?: boolean; scaleKey: string };

const STEP = 0.05;
const MIN_SCALE = 0.5;
const MAX_SCALE = 1.5;

const ordinal = (n: number) => `${n}${[11, 12, 13].includes(n % 100) ? "th" : (["th", "st", "nd", "rd"][n % 10] ?? "th")}`;
const withOrdinal = (s: string) => s.replace(/(\d+)$/, (d) => ordinal(Number(d)));

// What to print: everything ticked, one group, or a single sign.
type Scope = { kind: "all" } | { kind: "group"; group: Sign["group"] } | { kind: "one"; key: string };

export function SignSheet({
  vendors,
  marqueta,
  dates,
  initialScales,
  canSaveScales,
}: {
  vendors: SignVendor[];
  marqueta: Record<string, string[]>;
  dates: MarketDate[];
  initialScales: Record<string, number>; // per-sign name size adjustments (1 = automatic)
  canSaveScales: boolean;
}) {
  const [date, setDate] = useState(dates[0]?.id ?? "");
  const [skipped, setSkipped] = useState<Set<string>>(new Set());
  const [scope, setScope] = useState<Scope>({ kind: "all" });
  const [printing, setPrinting] = useState(false);
  // Name sizes worked out on the on-screen previews, reused for the printed copies (same proportions).
  const [sizes, setSizes] = useState<Record<string, number>>({});
  const [scales, setScales] = useState<Record<string, number>>(initialScales);
  const [scaleError, setScaleError] = useState("");
  const scaleOf = (s: Sign) => scales[s.scaleKey] ?? 1;
  const setScale = (s: Sign, next: number) => {
    const value = Math.min(MAX_SCALE, Math.max(MIN_SCALE, Math.round(next * 100) / 100));
    setScales((m) => ({ ...m, [s.scaleKey]: value }));
    if (!canSaveScales) return;
    saveSignScaleAction(s.scaleKey, value).then(
      (r) => setScaleError(r.ok ? "" : "Couldn't save the size. It applies until you reload."),
      () => setScaleError("Couldn't save the size. It applies until you reload."),
    );
  };
  // The standard name size: "Coquito Lady" as big as it fits on one line. Every sign uses this size
  // (breaking onto two lines if needed) and only goes smaller when a name can't fit at it.
  const [standard, setStandard] = useState<number | undefined>(undefined);

  // Print once the chosen signs are on the page, then go back to normal.
  useEffect(() => {
    if (!printing) return;
    const t = setTimeout(() => {
      window.print();
      setPrinting(false);
      setScope({ kind: "all" });
    }, 50);
    return () => clearTimeout(t);
  }, [printing]);

  const vendorSigns: Sign[] = vendors
    .filter((v) => v.dates.includes(date))
    .sort((a, b) => a.name.localeCompare(b.name, "en", { sensitivity: "base" }))
    .map((v) => ({ key: `v:${v.id}`, name: v.name, group: "vendors", artist: v.artist, scaleKey: `v:${v.id}` }));
  const marquetaSigns: Sign[] = (marqueta[date] ?? []).map((name, i) => ({
    key: `m:${i}:${name}`,
    name,
    group: "marqueta",
    scaleKey: `m:${name.trim().toLowerCase().slice(0, 118)}`,
  }));

  const printable = (s: Sign) =>
    !skipped.has(s.key) &&
    (scope.kind === "all" || (scope.kind === "group" && scope.group === s.group) || (scope.kind === "one" && scope.key === s.key));

  const print = (next: Scope) => {
    setScope(next);
    setPrinting(true);
  };
  const toggle = (key: string) =>
    setSkipped((s) => {
      const next = new Set(s);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });

  const ticked = (list: Sign[]) => list.filter((s) => !skipped.has(s.key)).length;
  // Tick or untick a whole list of signs at once.
  const setAll = (list: Sign[], on: boolean) =>
    setSkipped((s) => {
      const next = new Set(s);
      for (const x of list) {
        if (on) next.delete(x.key);
        else next.add(x.key);
      }
      return next;
    });
  const selectButtons = (list: Sign[]) => (
    <span className="flex items-center gap-3 text-sm">
      <button type="button" onClick={() => setAll(list, true)} disabled={ticked(list) === list.length} className="text-teal underline disabled:text-muted disabled:no-underline">
        Select all
      </button>
      <button type="button" onClick={() => setAll(list, false)} disabled={ticked(list) === 0} className="text-teal underline disabled:text-muted disabled:no-underline">
        Deselect all
      </button>
    </span>
  );
  const current = dates.find((d) => d.id === date);

  const section = (title: string, note: string, list: Sign[], group: Sign["group"], empty: string) => (
    <section className="mt-8 print:hidden">
      <div className="flex flex-wrap items-end justify-between gap-3 print:hidden">
        <div>
          <h2 className="display text-3xl text-cream">
            {title} <span className="font-sans text-base font-semibold normal-case tracking-normal text-muted">· {ticked(list)} of {list.length} ticked</span>
          </h2>
          <p className="text-sm text-muted">{note}</p>
        </div>
        {list.length > 0 && (
          <div className="flex flex-wrap items-center gap-4">
            {selectButtons(list)}
            <button type="button" onClick={() => print({ kind: "group", group })} disabled={ticked(list) === 0} className="btn-secondary">
              Print these {ticked(list)}
            </button>
          </div>
        )}
      </div>
      {list.length === 0 ? (
        <p className="mt-4 rounded-lg border border-dashed border-line p-6 text-center text-sm text-muted print:hidden">{empty}</p>
      ) : (
        <ul className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3 print:block">
          {list.map((s) => (
            <li key={s.key}>
              <div className={`mb-2 flex items-center gap-3 text-sm print:hidden ${skipped.has(s.key) ? "opacity-50" : ""}`}>
                <label className="flex min-w-0 flex-1 items-center gap-2 text-cream">
                  <input type="checkbox" checked={!skipped.has(s.key)} onChange={() => toggle(s.key)} className="h-4 w-4 accent-orange" />
                  <span className="truncate font-semibold">{s.name}</span>
                  {s.artist && <span className="shrink-0 rounded-full bg-sky-300/20 px-2 py-0.5 text-[10px] font-bold uppercase text-sky-300">Artist</span>}
                  {standard !== undefined && sizes[s.key] !== undefined && sizes[s.key] < standard * scaleOf(s) - 0.05 && (
                    <span className="shrink-0 rounded-full bg-gold/20 px-2 py-0.5 text-[10px] font-bold uppercase text-gold" title="This name is too long for the standard size, so it's a little smaller.">
                      Smaller text
                    </span>
                  )}
                </label>
                <button type="button" onClick={() => print({ kind: "one", key: s.key })} className="shrink-0 text-xs text-teal underline">
                  Print just this
                </button>
              </div>
              <div className="mb-2 flex items-center gap-2 text-xs text-muted print:hidden">
                <span>Name size</span>
                <button
                  type="button"
                  onClick={() => setScale(s, scaleOf(s) - STEP)}
                  disabled={scaleOf(s) <= MIN_SCALE}
                  aria-label={`Smaller name for ${s.name}`}
                  className="flex h-7 w-7 items-center justify-center rounded-md border border-line text-base font-bold text-cream hover:border-teal disabled:opacity-40"
                >
                  −
                </button>
                <span className="w-10 text-center font-semibold text-cream">{Math.round(scaleOf(s) * 100)}%</span>
                <button
                  type="button"
                  onClick={() => setScale(s, scaleOf(s) + STEP)}
                  // Stop when the name already fills the space: bigger would run off the sign.
                  disabled={
                    scaleOf(s) >= MAX_SCALE ||
                    (standard !== undefined && sizes[s.key] !== undefined && sizes[s.key] < standard * scaleOf(s) - 0.05)
                  }
                  aria-label={`Larger name for ${s.name}`}
                  className="flex h-7 w-7 items-center justify-center rounded-md border border-line text-base font-bold text-cream hover:border-teal disabled:opacity-40"
                >
                  +
                </button>
                {scaleOf(s) !== 1 && (
                  <button type="button" onClick={() => setScale(s, 1)} className="text-teal underline">
                    Reset
                  </button>
                )}
              </div>
              <div className={skipped.has(s.key) ? "opacity-40" : ""}>
                {standard !== undefined && (
                  <SignPage name={s.name} cap={standard * scaleOf(s)} onFit={(n) => setSizes((m) => (m[s.key] === n ? m : { ...m, [s.key]: n }))} />
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );

  const toPrint = [...vendorSigns, ...marquetaSigns].filter(printable);

  return (
    <div className="mt-6 print:mt-0">
      {/* Off-screen reference sign that sets the standard name size. */}
      <div aria-hidden className="pointer-events-none fixed -left-[3000px] top-0 w-[1056px] opacity-0 print:hidden">
        <SignPage
          name="Coquito Lady"
          lines={1}
          // A little under the exact fit, so it stays on one line at any preview or print size.
          onFit={(n) => setStandard((v) => (v === Math.floor(n * 0.96 * 100) / 100 ? v : Math.floor(n * 0.96 * 100) / 100))}
        />
      </div>
      {/* What actually prints: one page per chosen sign, nothing else. */}
      <div className="hidden print:block">
        {toPrint.map((s, i) => (
          <SignPage key={s.key} name={s.name} size={sizes[s.key]} last={i === toPrint.length - 1} />
        ))}
      </div>
      <div className="flex flex-wrap items-center gap-2 print:hidden">
        {dates.map((d) => (
          <button
            key={d.id}
            type="button"
            onClick={() => {
              setDate(d.id);
              setSkipped(new Set());
            }}
            className={`rounded-lg px-4 py-2 font-display text-xl uppercase tracking-wide ${
              d.id === date ? "bg-orange text-navy-deep" : "border border-line text-cream hover:border-teal"
            }`}
          >
            Sat {withOrdinal(d.short)}
          </button>
        ))}
        <span className="ml-auto">{selectButtons([...vendorSigns, ...marquetaSigns])}</span>
        <button
          type="button"
          onClick={() => print({ kind: "all" })}
          disabled={ticked(vendorSigns) + ticked(marquetaSigns) === 0}
          className="btn-primary text-lg"
        >
          Print all {ticked(vendorSigns) + ticked(marquetaSigns)} signs
        </button>
      </div>
      {scaleError && <p className="mt-2 text-sm text-danger print:hidden">{scaleError}</p>}
      <p className="mt-2 text-xs text-muted print:hidden">
        In the print window, choose Landscape and &ldquo;Save as PDF&rdquo; (or your printer). Turn off headers and footers, and set
        margins to None if they show.
      </p>

      {section(
        "Night market vendors",
        `Vendors paid for ${current ? `Sat ${withOrdinal(current.short)}` : "this date"}, plus every accepted artist booked that day (paid or not), A to Z.`,
        vendorSigns,
        "vendors",
        "No vendors have paid for this date yet.",
      )}
      {section(
        "La Marqueta year-round vendors",
        "From this date's La Marqueta (115th) list on the Maps page.",
        marquetaSigns,
        "marqueta",
        "No La Marqueta names for this date yet. Add them on the Maps page.",
      )}
    </div>
  );
}

// One 11 x 8.5 landscape sign. On screen it's a scaled preview; printed, it fills the page.
// Placeholder design until the final artwork arrives: logo on top, the name as big as it fits.
function SignPage({
  name,
  size,
  onFit,
  last,
  cap,
  lines,
}: {
  name: string;
  size?: number;
  onFit?: (size: number) => void;
  last?: boolean;
  cap?: number;
  lines?: number;
}) {
  return (
    <div
      className={`relative flex aspect-[11/8.5] w-full flex-col items-center overflow-hidden rounded-md bg-white text-[#171775] shadow-lg [print-color-adjust:exact] ring-1 ring-line [container-type:inline-size] print:aspect-auto print:h-[8.5in] print:w-[11in] print:rounded-none print:shadow-none print:ring-0 ${
        onFit ? "" : `sign-page ${last ? "" : "break-after-page"}`
      }`}
    >
      <div className="flex h-[30%] w-full items-center justify-center pt-[3.5cqw]">
        <Image src="/logos/harlem-night-market.png" alt="Harlem Night Market" width={1400} height={620} className="h-full w-auto object-contain" />
      </div>
      {onFit ? <FitName name={name} onFit={onFit} cap={cap} lines={lines} /> : <NameBox name={name} size={size ?? 10} />}
      <div className="flex h-[2.2cqw] w-full [print-color-adjust:exact]">
        <span className="flex-1 bg-orange" />
        <span className="flex-1 bg-pink" />
        <span className="flex-1 bg-teal" />
      </div>
    </div>
  );
}

// How many lines a block of text is wrapped onto (from the rendered line boxes).
function lineCount(el: HTMLElement): number {
  const range = document.createRange();
  range.selectNodeContents(el);
  const tops = new Set([...range.getClientRects()].map((r) => Math.round(r.top)));
  return Math.max(1, tops.size);
}

// The vendor name in Anton, as big as it fits: on one or two lines (more only if a single word is too long).
function FitName({ name, onFit, cap, lines = 3 }: { name: string; onFit: (size: number) => void; cap?: number; lines?: number }) {
  const box = useRef<HTMLDivElement>(null);
  const text = useRef<HTMLParagraphElement>(null);
  const [size, setSize] = useState(10); // in cqw (percent of the sign's width)

  useLayoutEffect(() => {
    const search = (maxLines: number) => {
      const b = box.current!;
      const t = text.current!;
      // Never bigger than the standard size, so names match from sign to sign whenever they can.
      const fits = () => t.scrollWidth <= b.clientWidth + 1 && t.scrollHeight <= b.clientHeight + 1 && lineCount(t) <= maxLines;
      if (cap !== undefined) {
        t.style.fontSize = `${cap}cqw`;
        if (fits()) return cap;
      }
      let lo = 0;
      let hi = cap ?? 18;
      for (let i = 0; i < 14; i++) {
        const mid = (lo + hi) / 2;
        t.style.fontSize = `${mid}cqw`;
        if (fits()) lo = mid;
        else hi = mid;
      }
      return lo;
    };
    const fit = () => {
      if (!box.current || !text.current || box.current.clientWidth === 0) return;
      let best = search(lines);
      if (best < 3) best = search(4); // a very long single word: allow more lines
      text.current.style.fontSize = `${best}cqw`;
      setSize(best);
      onFit(best);
    };
    fit();
    // Measure again once the Anton font has actually loaded (it changes the widths).
    document.fonts?.load('400 1em "Anton"').then(fit, () => {});
    document.fonts?.ready.then(fit);
    document.fonts?.addEventListener("loadingdone", fit);
    const ro = new ResizeObserver(fit);
    if (box.current) ro.observe(box.current);
    return () => {
      ro.disconnect();
      document.fonts?.removeEventListener("loadingdone", fit);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- onFit changes every render; refit when the name or standard size does
  }, [name, cap, lines]);

  return (
    <div ref={box} className="flex min-h-0 w-[88%] flex-1 items-center justify-center pb-[3cqw]">
      <p ref={text} className="display text-center leading-[1.02] [overflow-wrap:normal] [text-wrap:balance] [word-break:normal]" style={{ fontSize: `${size}cqw` }}>
        {name}
      </p>
    </div>
  );
}

// The printed copy: same layout, using the size worked out on screen.
function NameBox({ name, size }: { name: string; size: number }) {
  return (
    <div className="flex min-h-0 w-[88%] flex-1 items-center justify-center pb-[3cqw]">
      <p className="display text-center leading-[1.02] [text-wrap:balance]" style={{ fontSize: `${size}cqw` }}>
        {name}
      </p>
    </div>
  );
}
