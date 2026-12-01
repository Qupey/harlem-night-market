// The market map: where each numbered space on the market board physically is.
// Used by /admin/maps (drawing) and /admin/board (location labels). No server-only imports.
//
// Coordinates are on a 1000 x 1400 canvas (portrait, like the printed vendor map) and are
// turned into percentages when drawn. A container holds two numbered spaces; with one vendor
// in it the vendor fills the whole container.

export const MAP_W = 1000;
export const MAP_H = 1400;

export type Box = { x: number; y: number; w: number; h: number };

export type MapUnit = Box & {
  kind: "container" | "tent" | "truck";
  spaces: number[]; // 2 for a container, 1 otherwise
  area: string; // shown on the board, e.g. "Lot 2 container"
};

export type MapLabel = Box & { text: string; kind: "fixture" | "heading" | "entrance" | "round"; fixedText?: boolean };

export type MapArea = Box & { title?: string; subtitle?: string };

const container = (x: number, y: number, spaces: number[], w = 150, h = 130): MapUnit => ({
  kind: "container",
  x,
  y,
  w,
  h,
  spaces,
  area: "Lot 2 container",
});

// --- Lot 2, 112th & Park Ave (counted up the right side, then down the left) ---
const LOT2: MapUnit[] = [
  container(410, 395, [1, 2]),
  container(410, 255, [3, 4]),
  { kind: "tent", x: 410, y: 150, w: 150, h: 90, spaces: [5], area: "Lot 2 tent" },
  container(40, 150, [6, 7]),
  container(40, 290, [8, 9]),
  container(40, 430, [10, 11]),
  container(40, 570, [12, 13]),
];

// --- 112th Street tents and the food truck ---
const STREET_112: MapUnit[] = [
  ...[0, 1, 2, 3].map((i) => ({ kind: "tent" as const, x: 150 + i * 105, y: 850, w: 98, h: 80, spaces: [14 + i], area: "112th St tent" })),
  ...[0, 1, 2, 3].map((i) => ({ kind: "tent" as const, x: 30 + i * 105, y: 965, w: 98, h: 80, spaces: [18 + i], area: "112th St tent" })),
  { kind: "truck", x: 465, y: 950, w: 115, h: 120, spaces: [22], area: "112th St food truck" },
];

// --- Urban Garden Center (inside), 8 spaces ---
const UGC: MapUnit[] = Array.from({ length: 8 }, (_, i) => ({
  kind: "tent" as const,
  x: 640 + (i % 2) * 170,
  y: 745 + Math.floor(i / 2) * 120,
  w: 160,
  h: 110,
  spaces: [23 + i],
  area: "Urban Garden Center",
}));

// --- 111th Street artist tents, 10 spaces ---
const STREET_111: MapUnit[] = Array.from({ length: 10 }, (_, i) => ({
  kind: "tent" as const,
  x: 20 + i * 96,
  y: 1295,
  w: 90,
  h: 85,
  spaces: [31 + i],
  area: "111th St artist tent",
}));

export const MAP_UNITS: MapUnit[] = [...LOT2, ...STREET_112, ...UGC, ...STREET_111];

export const MAP_AREAS: MapArea[] = [
  { x: 20, y: 20, w: 560, h: 780 }, // Lot 2 fence
  { x: 20, y: 1100, w: 560, h: 140, title: "Urban Garden Center" }, // the building on 111th
  { x: 620, y: 70, w: 360, h: 360, title: "La Marqueta", subtitle: "Year-round vendors" },
  { x: 620, y: 660, w: 360, h: 600, title: "Urban Garden Center" },
];

export const MAP_LABELS: MapLabel[] = [
  { kind: "fixture", text: "Stage", x: 180, y: 40, w: 240, h: 85 },
  { kind: "fixture", text: "Restroom", x: 410, y: 540, w: 150, h: 170 },
  { kind: "round", text: "360 Photo Booth", x: 40, y: 712, w: 95, h: 80 },
  { kind: "entrance", text: "Entrance", x: 150, y: 785, w: 150, h: 30 },
  { kind: "heading", text: "Lot 2", x: 200, y: 140, w: 200, h: 30 },
  { kind: "heading", text: "112th Street", x: 20, y: 815, w: 300, h: 34 },
  { kind: "entrance", text: "Entrance · Giving Tree", x: 330, y: 1085, w: 240, h: 30 },
  { kind: "heading", text: "115th & Park Ave", x: 620, y: 20, w: 360, h: 45 },
  { kind: "heading", text: "112th & Park Ave", x: 620, y: 618, w: 360, h: 40 },
  { kind: "heading", text: "111th Street · Artist tents", x: 20, y: 1255, w: 500, h: 34 },
];

// Where the logo and "December 5 Vendor Map" title go.
export const MAP_TITLE_BOX: Box = { x: 620, y: 440, w: 360, h: 160 };

// The La Marqueta (115th) names list, drawn inside its area.
export const MAP_LIST_BOX: Box = { x: 640, y: 160, w: 320, h: 260 };

export const MAP_SPACE_COUNT = Math.max(...MAP_UNITS.flatMap((u) => u.spaces));

const UNIT_BY_SPACE = new Map(MAP_UNITS.flatMap((u) => u.spaces.map((s) => [s, u] as const)));

// "Lot 2 container", "112th St tent"... or null for a number that isn't on the map.
export const spaceArea = (space: number): string | null => UNIT_BY_SPACE.get(space)?.area ?? null;
