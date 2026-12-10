// The market map: where each numbered space on the market board physically is.
// Used by /admin/maps (drawing) and /admin/board (location labels). No server-only imports.
//
// Coordinates are on a 1000 x 1400 canvas (portrait, like the printed vendor map) and are
// turned into percentages when drawn. A container holds two numbered spaces; with one vendor
// in it the vendor fills the whole container.

export const MAP_W = 1000;
export const MAP_H = 1786;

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
  // Two single-vendor booths along the bottom of the lot, by the entrance.
  { kind: "tent", x: 300, y: 705, w: 95, h: 75, spaces: [14], area: "Lot 2 booth" },
  { kind: "tent", x: 405, y: 705, w: 95, h: 75, spaces: [15], area: "Lot 2 booth" },
];

// --- 112th Street tents and the food truck ---
const STREET_112: MapUnit[] = [
  ...[0, 1, 2, 3].map((i) => ({ kind: "tent" as const, x: 150 + i * 105, y: 905, w: 98, h: 80, spaces: [16 + i], area: "112th St tent" })),
  ...[0, 1, 2, 3].map((i) => ({ kind: "tent" as const, x: 30 + i * 105, y: 1020, w: 98, h: 80, spaces: [20 + i], area: "112th St tent" })),
  { kind: "truck", x: 465, y: 1005, w: 115, h: 120, spaces: [24], area: "Food truck only" },
];

// --- Urban Garden Center (inside, below 112th Street), 12 spaces in three rows of four ---
// #25-#32 first; #43-#46 were added later (Dec 2026) as a third row, numbered after the rest
// of the map so vendors already placed keep their spaces.
const UGC_SPACES = [25, 26, 27, 28, 29, 30, 31, 32, 43, 44, 45, 46];
const UGC: MapUnit[] = UGC_SPACES.map((space, i) => ({
  kind: "tent" as const,
  x: 40 + (i % 4) * 133,
  y: 1254 + Math.floor(i / 4) * 66,
  w: 125,
  h: 60,
  spaces: [space],
  area: "Urban Garden Center",
}));

// --- 111th Street artist tents, 10 spaces ---
const STREET_111: MapUnit[] = Array.from({ length: 10 }, (_, i) => ({
  kind: "tent" as const,
  x: 20 + (i % 5) * 112,
  y: 1541 + Math.floor(i / 5) * 140, // two rows of five, with a wide gap between them
  w: 104,
  h: 80,
  spaces: [33 + i],
  area: "111th St artist tent",
}));

export const MAP_UNITS: MapUnit[] = [...LOT2, ...STREET_112, ...UGC, ...STREET_111];

export const MAP_AREAS: MapArea[] = [
  { x: 20, y: 20, w: 560, h: 780 }, // Lot 2 fence
  { x: 20, y: 1185, w: 560, h: 271, title: "Urban Garden Center" }, // 111th St, inside
  { x: 620, y: 300, w: 360, h: 520, title: "La Marqueta", subtitle: "Year-round vendors" },
];

export const MAP_LABELS: MapLabel[] = [
  { kind: "fixture", text: "Stage", x: 180, y: 40, w: 240, h: 85 },
  { kind: "fixture", text: "Restroom", x: 410, y: 535, w: 150, h: 155 },
  { kind: "round", text: "360 Photo Booth", x: 40, y: 712, w: 95, h: 80 },
  { kind: "entrance", text: "Entrance", x: 150, y: 785, w: 150, h: 30 },
  { kind: "heading", text: "Lot 2", x: 200, y: 140, w: 200, h: 30 },
  { kind: "heading", text: "112th Street", x: 20, y: 835, w: 300, h: 34 },
  { kind: "entrance", text: "Entrance · Giving Tree", x: 330, y: 1171, w: 240, h: 28 },
  { kind: "heading", text: "115th & Park Ave", x: 620, y: 250, w: 360, h: 45 },
  { kind: "heading", text: "111th Street · Artist tents", x: 20, y: 1491, w: 500, h: 30 },
];

// Where the logo and "December 5 Vendor Map" title go.
export const MAP_TITLE_BOX: Box = { x: 620, y: 20, w: 360, h: 210 };

// The La Marqueta (115th) names list, drawn inside its area.
export const MAP_LIST_BOX: Box = { x: 640, y: 390, w: 320, h: 410 };

export const MAP_SPACE_COUNT = Math.max(...MAP_UNITS.flatMap((u) => u.spaces));

const UNIT_BY_SPACE = new Map(MAP_UNITS.flatMap((u) => u.spaces.map((s) => [s, u] as const)));

// "Lot 2 container", "112th St tent"... or null for a number that isn't on the map.
export const spaceArea = (space: number): string | null => UNIT_BY_SPACE.get(space)?.area ?? null;

// Spaces only some vendors can use (by market category):
// - #24 is for food trucks.
// - Lot 2 containers are for food, sweets and drinks vendors (no makers or artists).
export const FOOD_TRUCK_SPACES = [24];
export const CONTAINER_CATEGORIES = ["Hot Food", "Packaged Foods", "Sweets", "Drinks"];

// A message saying why this vendor can't go in this space, or null when they can.
export function spaceRuleError(space: number, category: string | undefined, name = "This vendor"): string | null {
  const cat = category || "no category";
  if (FOOD_TRUCK_SPACES.includes(space) && category !== "Food Truck") {
    return `Space #${space} is for food trucks only. ${name} is ${cat === "no category" ? "not set as a Food Truck" : `in ${cat}`}.`;
  }
  if (UNIT_BY_SPACE.get(space)?.kind === "container" && !CONTAINER_CATEGORIES.includes(category ?? "")) {
    return `Lot 2 containers are for food, sweets and drinks vendors. ${name} is ${cat === "no category" ? "missing a market category" : `in ${cat}`}.`;
  }
  return null;
}
