"use client";

import Image from "next/image";
import { useEffect, useLayoutEffect, useRef, useState } from "react";

export type SignVendor = { id: string; name: string; paidDates: string[] };
type MarketDate = { id: string; label: string; short: string };
type Sign = { key: string; name: string; group: "vendors" | "marqueta" };

const ordinal = (n: number) => `${n}${[11, 12, 13].includes(n % 100) ? "th" : (["th", "st", "nd", "rd"][n % 10] ?? "th")}`;
const withOrdinal = (s: string) => s.replace(/(\d+)$/, (d) => ordinal(Number(d)));

// What to print: everything ticked, one group, or a single sign.
type Scope = { kind: "all" } | { kind: "group"; group: Sign["group"] } | { kind: "one"; key: string };

export function SignSheet({
  vendors,
  marqueta,
  dates,
}: {
  vendors: SignVendor[];
  marqueta: Record<string, string[]>;
  dates: MarketDate[];
}) {
  const [date, setDate] = useState(dates[0]?.id ?? "");
  const [skipped, setSkipped] = useState<Set<string>>(new Set());
  const [scope, setScope] = useState<Scope>({ kind: "all" });
  const [printing, setPrinting] = useState(false);
  // Name sizes worked out on the on-screen previews, reused for the printed copies (same proportions).
  const [sizes, setSizes] = useState<Record<string, number>>({});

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
    .filter((v) => v.paidDates.includes(date))
    .sort((a, b) => a.name.localeCompare(b.name, "en", { sensitivity: "base" }))
    .map((v) => ({ key: `v:${v.id}`, name: v.name, group: "vendors" }));
  const marquetaSigns: Sign[] = (marqueta[date] ?? []).map((name, i) => ({ key: `m:${i}:${name}`, name, group: "marqueta" }));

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
          <button type="button" onClick={() => print({ kind: "group", group })} className="btn-secondary">
            Print these {ticked(list)}
          </button>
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
                </label>
                <button type="button" onClick={() => print({ kind: "one", key: s.key })} className="shrink-0 text-xs text-teal underline">
                  Print just this
                </button>
              </div>
              <div className={skipped.has(s.key) ? "opacity-40" : ""}>
                <SignPage name={s.name} onFit={(n) => setSizes((m) => (m[s.key] === n ? m : { ...m, [s.key]: n }))} />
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
        <button
          type="button"
          onClick={() => print({ kind: "all" })}
          disabled={ticked(vendorSigns) + ticked(marquetaSigns) === 0}
          className="btn-primary ml-auto text-lg"
        >
          Print all {ticked(vendorSigns) + ticked(marquetaSigns)} signs
        </button>
      </div>
      <p className="mt-2 text-xs text-muted print:hidden">
        In the print window, choose Landscape and &ldquo;Save as PDF&rdquo; (or your printer). Turn off headers and footers, and set
        margins to None if they show.
      </p>

      {section(
        "Night market vendors",
        `Accepted vendors paid for ${current ? `Sat ${withOrdinal(current.short)}` : "this date"}, A to Z.`,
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
function SignPage({ name, size, onFit, last }: { name: string; size?: number; onFit?: (size: number) => void; last?: boolean }) {
  return (
    <div
      className={`relative flex aspect-[11/8.5] w-full flex-col items-center overflow-hidden rounded-md bg-white text-navy-deep shadow-lg ring-1 ring-line [container-type:inline-size] print:aspect-auto print:h-[8.5in] print:w-[11in] print:rounded-none print:shadow-none print:ring-0 ${
        onFit ? "" : `sign-page ${last ? "" : "break-after-page"}`
      }`}
    >
      <div className="flex h-[30%] w-full items-center justify-center pt-[3.5cqw]">
        <Image src="/logos/harlem-night-market.png" alt="Harlem Night Market" width={1400} height={620} className="h-full w-auto object-contain" />
      </div>
      {onFit ? <FitName name={name} onFit={onFit} /> : <NameBox name={name} size={size ?? 10} />}
      <div className="flex h-[2.2cqw] w-full [print-color-adjust:exact]">
        <span className="flex-1 bg-orange" />
        <span className="flex-1 bg-pink" />
        <span className="flex-1 bg-teal" />
      </div>
    </div>
  );
}

// The vendor name in Anton, as big as it fits: on one or two lines (more only if a single word is too long).
function FitName({ name, onFit }: { name: string; onFit: (size: number) => void }) {
  const box = useRef<HTMLDivElement>(null);
  const text = useRef<HTMLParagraphElement>(null);
  const [size, setSize] = useState(10); // in cqw (percent of the sign's width)

  useLayoutEffect(() => {
    const search = (maxLines: number) => {
      const b = box.current!;
      const t = text.current!;
      let lo = 0;
      let hi = 18;
      for (let i = 0; i < 14; i++) {
        const mid = (lo + hi) / 2;
        t.style.fontSize = `${mid}cqw`;
        const lineHeight = parseFloat(getComputedStyle(t).lineHeight) || 1;
        const fits =
          t.scrollWidth <= b.clientWidth + 1 &&
          t.scrollHeight <= b.clientHeight + 1 &&
          t.scrollHeight <= lineHeight * maxLines + 2;
        if (fits) lo = mid;
        else hi = mid;
      }
      return lo;
    };
    const fit = () => {
      if (!box.current || !text.current || box.current.clientWidth === 0) return;
      let best = search(2);
      if (best < 3) best = search(4); // a very long single word: allow more lines
      text.current.style.fontSize = `${best}cqw`;
      setSize(best);
      onFit(best);
    };
    fit();
    document.fonts?.ready.then(fit);
    const ro = new ResizeObserver(fit);
    if (box.current) ro.observe(box.current);
    return () => ro.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- onFit changes every render; refit only when the name does
  }, [name]);

  return (
    <div ref={box} className="flex min-h-0 w-[88%] flex-1 items-center justify-center pb-[3cqw]">
      <p ref={text} className="display text-center leading-[1.02] [overflow-wrap:normal] [word-break:normal]" style={{ fontSize: `${size}cqw` }}>
        {name}
      </p>
    </div>
  );
}

// The printed copy: same layout, using the size worked out on screen.
function NameBox({ name, size }: { name: string; size: number }) {
  return (
    <div className="flex min-h-0 w-[88%] flex-1 items-center justify-center pb-[3cqw]">
      <p className="display text-center leading-[1.02]" style={{ fontSize: `${size}cqw` }}>
        {name}
      </p>
    </div>
  );
}
