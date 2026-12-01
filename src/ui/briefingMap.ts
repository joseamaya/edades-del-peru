import type { BriefingMap, BriefingPlace, BriefingRoute, BriefingSide } from '../campaign/defs/briefingMaps';
import { t, type TranslationKey } from '../i18n';
import { escapeHtml } from '../util/escapeHtml';

/**
 * The parchment campaign map behind a mission briefing: a stylised Peru (coast, rivers, the Andes and
 * the Amazon), zooming from the whole country to the mission's region, then the place banners and the
 * documented routes drawing in. Plain SVG, no filters: the zoom re-renders it every frame. North is up.
 *
 * Geography is hand-simplified from the coastline and the main rivers (degrees, south and west
 * negative): enough for a chronicle map, not a survey. The modern border is drawn faint, as reference.
 */
type LatLon = readonly [lat: number, lon: number];

const WEST = -82;
const EAST = -67.5;
const NORTH = 1.5;
const SOUTH = -21;
/** Degrees of longitude are shorter than degrees of latitude at Peru's mean latitude (cos 10°). */
const LON_K = 0.985;
const U = 100;
export const MAP_W = (EAST - WEST) * LON_K * U;
export const MAP_H = (NORTH - SOUTH) * U;

export function project(lat: number, lon: number): [x: number, y: number] {
  return [(lon - WEST) * LON_K * U, (NORTH - lat) * U];
}

const COAST: LatLon[] = [
  [1.8, -78.95],
  [1.0, -79.65],
  [0.7, -80.05],
  [0.0, -80.1],
  [-0.4, -80.5],
  [-0.95, -80.72],
  [-1.3, -80.8],
  [-1.65, -80.82],
  [-2.2, -80.95],
  [-2.25, -80.6],
  [-2.55, -80.2],
  [-2.2, -79.9],
  [-2.6, -79.85],
  [-3.0, -79.9],
  [-3.3, -80.15],
  [-3.45, -80.35],
  [-3.65, -80.6],
  [-3.95, -80.95],
  [-4.25, -81.23],
  [-4.6, -81.28],
  [-4.68, -81.33],
  [-5.08, -81.13],
  [-5.5, -80.9],
  [-5.8, -81.1],
  [-5.95, -81.15],
  [-6.3, -80.85],
  [-6.85, -79.95],
  [-7.4, -79.57],
  [-8.1, -79.13],
  [-8.6, -78.8],
  [-9.1, -78.6],
  [-9.6, -78.35],
  [-10.1, -78.15],
  [-10.8, -77.8],
  [-11.1, -77.63],
  [-11.55, -77.28],
  [-12.05, -77.15],
  [-12.2, -77.02],
  [-12.5, -76.78],
  [-13.1, -76.4],
  [-13.7, -76.22],
  [-13.85, -76.33],
  [-14.2, -76.2],
  [-14.6, -75.95],
  [-15.2, -75.35],
  [-15.4, -75.1],
  [-15.85, -74.3],
  [-16.2, -73.65],
  [-16.6, -72.7],
  [-17.0, -72.05],
  [-17.3, -71.5],
  [-17.65, -71.35],
  [-18.0, -70.9],
  [-18.35, -70.38],
  [-18.5, -70.32],
  [-19.0, -70.3],
  [-19.6, -70.22],
  [-20.2, -70.15],
  [-20.8, -70.18],
  [-21.5, -70.12],
  [-22.5, -70.25],
];

/** The modern land border, from the Chilean coast round to the Ecuadorian one. */
const BORDER: LatLon[] = [
  [-18.35, -70.38],
  [-18.0, -69.85],
  [-17.5, -69.48],
  [-17.1, -69.3],
  [-16.75, -69.05],
  [-16.55, -69.0],
  [-16.25, -69.08],
  [-15.95, -69.25],
  [-15.3, -69.2],
  [-15.25, -69.35],
  [-14.75, -69.2],
  [-14.25, -68.85],
  [-13.6, -68.95],
  [-12.9, -68.85],
  [-12.5, -68.7],
  [-11.95, -68.95],
  [-11.0, -69.57],
  [-10.95, -70.62],
  [-9.45, -70.6],
  [-9.6, -71.2],
  [-9.4, -72.2],
  [-8.75, -72.9],
  [-8.3, -73.5],
  [-7.5, -73.95],
  [-7.0, -73.75],
  [-6.3, -73.2],
  [-5.2, -72.4],
  [-4.6, -71.0],
  [-4.25, -69.95],
  [-3.8, -70.35],
  [-2.5, -70.05],
  [-2.35, -70.9],
  [-2.0, -72.0],
  [-1.5, -73.4],
  [-0.95, -74.25],
  [-0.4, -74.9],
  [-0.05, -75.2],
  [-0.6, -75.25],
  [-0.97, -75.45],
  [-1.55, -75.95],
  [-2.4, -76.65],
  [-3.0, -77.8],
  [-3.4, -78.3],
  [-3.8, -78.4],
  [-4.5, -78.85],
  [-5.0, -79.05],
  [-4.45, -79.5],
  [-4.38, -79.95],
  [-4.05, -80.45],
  [-3.65, -80.25],
  [-3.45, -80.35],
];

const TITICACA: LatLon[] = [
  [-15.25, -69.65],
  [-15.45, -69.95],
  [-15.75, -70.0],
  [-15.95, -69.85],
  [-16.2, -69.4],
  [-16.35, -69.0],
  [-16.55, -68.75],
  [-16.3, -68.65],
  [-15.95, -68.95],
  [-15.6, -69.15],
  [-15.3, -69.4],
];

const RIVERS: LatLon[][] = [
  // Marañón and Amazon
  [
    [-10.25, -76.7],
    [-9.6, -76.85],
    [-8.8, -77.4],
    [-7.7, -77.9],
    [-6.8, -78.1],
    [-5.9, -78.3],
    [-5.2, -78.1],
    [-4.75, -77.6],
    [-4.55, -76.6],
    [-4.6, -75.6],
    [-4.5, -74.6],
    [-4.45, -73.6],
    [-3.75, -73.2],
    [-3.4, -72.4],
    [-3.9, -71.5],
    [-4.2, -70.4],
    [-4.3, -69.5],
    [-3.6, -68.0],
    [-3.3, -66.5],
  ],
  // Ucayali
  [
    [-10.7, -73.75],
    [-9.8, -74.0],
    [-8.4, -74.55],
    [-7.4, -75.0],
    [-6.3, -75.2],
    [-5.3, -74.4],
    [-4.45, -73.6],
  ],
  // Vilcanota–Urubamba
  [
    [-14.5, -70.98],
    [-14.2, -71.3],
    [-13.6, -71.85],
    [-13.33, -72.1],
    [-13.25, -72.3],
    [-13.15, -72.55],
    [-12.8, -72.85],
    [-12.2, -72.9],
    [-11.5, -73.2],
    [-10.7, -73.75],
  ],
  // Apurímac–Ene
  [
    [-15.4, -71.8],
    [-14.6, -72.2],
    [-13.9, -72.6],
    [-13.4, -73.1],
    [-12.9, -73.6],
    [-12.3, -73.9],
    [-11.4, -74.0],
    [-10.7, -73.75],
  ],
  // Mantaro
  [
    [-11.0, -76.2],
    [-11.8, -75.4],
    [-12.4, -75.0],
    [-12.6, -74.6],
    [-12.3, -73.9],
  ],
  // Huallaga
  [
    [-10.0, -76.25],
    [-9.3, -76.0],
    [-8.2, -76.4],
    [-7.0, -76.5],
    [-6.4, -76.3],
    [-5.9, -76.1],
    [-5.0, -75.6],
    [-4.6, -75.6],
  ],
  // Madre de Dios
  [
    [-12.9, -71.4],
    [-12.6, -70.5],
    [-12.6, -69.2],
    [-12.0, -68.6],
    [-11.0, -66.5],
  ],
  // Napo
  [
    [-0.9, -77.8],
    [-0.7, -76.6],
    [-1.0, -75.3],
    [-2.2, -73.9],
    [-3.35, -72.6],
  ],
  // Putumayo
  [
    [0.3, -76.8],
    [-0.3, -75.0],
    [-1.2, -73.8],
    [-2.1, -71.8],
    [-2.6, -70.0],
    [-3.0, -68.0],
  ],
  // Coastal valleys: Santa, Supe, Rímac, Moche, Majes
  [
    [-10.1, -77.3],
    [-9.5, -77.55],
    [-9.0, -77.8],
    [-8.85, -78.2],
    [-8.97, -78.63],
  ],
  [
    [-10.7, -77.3],
    [-10.85, -77.55],
    [-10.8, -77.75],
  ],
  [
    [-11.65, -76.2],
    [-11.95, -76.7],
    [-12.03, -77.13],
  ],
  [
    [-7.9, -78.5],
    [-8.05, -78.8],
    [-8.2, -79.0],
  ],
  [
    [-15.6, -71.9],
    [-15.9, -72.4],
    [-16.6, -72.7],
  ],
];

/** The Andes: the western cordillera, then the eastern one past the Cusco. */
const CORDILLERAS: LatLon[][] = [
  [
    [1.5, -77.8],
    [-1.0, -78.6],
    [-2.5, -78.9],
    [-4.0, -79.3],
    [-5.2, -79.4],
    [-6.4, -78.9],
    [-7.4, -78.4],
    [-8.6, -77.8],
    [-9.6, -77.35],
    [-10.6, -76.7],
    [-11.6, -76.1],
    [-12.6, -75.3],
    [-13.4, -74.2],
    [-14.4, -73.2],
    [-15.4, -72.2],
    [-16.4, -71.2],
    [-17.5, -69.9],
    [-18.6, -69.3],
    [-20.0, -68.9],
    [-21.5, -68.4],
  ],
  [
    [-12.4, -73.2],
    [-13.2, -71.6],
    [-13.9, -70.8],
    [-14.8, -69.6],
    [-15.8, -68.6],
    [-16.6, -68.0],
    [-17.6, -67.6],
  ],
];

/** The lowland forest, east of the cordillera. */
const AMAZONIA: LatLon[] = [
  [2, -76.5],
  [0.0, -77.4],
  [-2.0, -77.8],
  [-4.0, -78.2],
  [-5.8, -77.8],
  [-7.6, -76.9],
  [-9.4, -75.9],
  [-11.0, -74.9],
  [-12.0, -73.9],
  [-12.7, -72.6],
  [-13.3, -71.0],
  [-14.0, -69.8],
  [-15.0, -68.6],
  [-16.5, -67.2],
  [-22, -66],
  [-22, -60],
  [2, -60],
];

const SEA_LABELS: { text: TranslationKey; at: LatLon; size: number; rotate?: number }[] = [
  { text: 'hud.menu.briefing.map.pacific', at: [-13.5, -80.2], size: 46, rotate: -62 },
  { text: 'hud.menu.briefing.map.andes', at: [-9.0, -76.9], size: 26, rotate: -58 },
  { text: 'hud.menu.briefing.map.amazonia', at: [-6.5, -73.0], size: 40 },
  { text: 'hud.menu.briefing.map.titicaca', at: [-15.2, -70.45], size: 16 },
];

const SIDE_COLOR: Record<BriefingSide, { fill: string; edge: string }> = {
  player: { fill: '#2c5aa8', edge: '#0f1f3d' },
  enemy: { fill: '#a8302a', edge: '#3a0d0a' },
  neutral: { fill: '#6b5a3c', edge: '#2a2215' },
};

/** Deterministic pseudo-random in [0, 1) from an integer seed. */
function rand(seed: number): number {
  const s = Math.sin(seed * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
}

/**
 * Subdivide a line and nudge the new points perpendicular to it, so a hand-simplified coast reads as a
 * drawn shore instead of a polygon. Deterministic: the same line always gets the same wiggle.
 */
function roughen(points: LatLon[], amplitude: number, seed: number): [number, number][] {
  const xy = points.map(([lat, lon]) => project(lat, lon));
  const out: [number, number][] = [];
  for (let i = 0; i < xy.length - 1; i++) {
    const [ax, ay] = xy[i]!;
    const [bx, by] = xy[i + 1]!;
    const len = Math.hypot(bx - ax, by - ay);
    const steps = Math.max(1, Math.round(len / 14));
    const nx = -(by - ay) / (len || 1);
    const ny = (bx - ax) / (len || 1);
    for (let s = 0; s < steps; s++) {
      const t = s / steps;
      const k = s === 0 ? 0 : (rand(seed + i * 31 + s) - 0.5) * amplitude;
      out.push([ax + (bx - ax) * t + nx * k, ay + (by - ay) * t + ny * k]);
    }
  }
  out.push(xy[xy.length - 1]!);
  return out;
}

const fmt = (n: number) => n.toFixed(1);

function pathOf(points: [number, number][], close = false): string {
  return points.map(([x, y], i) => `${i ? 'L' : 'M'}${fmt(x)} ${fmt(y)}`).join('') + (close ? 'Z' : '');
}

/** A smooth path through the points (Catmull-Rom as cubic Béziers). */
function smoothPath(points: [number, number][]): string {
  if (points.length < 3) return pathOf(points);
  let d = `M${fmt(points[0]![0])} ${fmt(points[0]![1])}`;
  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[Math.max(0, i - 1)]!;
    const p1 = points[i]!;
    const p2 = points[i + 1]!;
    const p3 = points[Math.min(points.length - 1, i + 2)]!;
    const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
    const c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
    d += `C${fmt(c1[0]!)} ${fmt(c1[1]!)} ${fmt(c2[0]!)} ${fmt(c2[1]!)} ${fmt(p2[0])} ${fmt(p2[1])}`;
  }
  return d;
}

let baseCache = '';

/** The country itself, shared by every mission: built once. */
function baseMapSvg(): string {
  if (baseCache) return baseCache;
  const coast = roughen(COAST, 9, 11);
  const sea = pathOf([...coast, project(-23, -95), project(3, -95)], true);
  const shore = pathOf(coast);
  const border = smoothPath(BORDER.map(([a, b]) => project(a, b)));
  const lake = pathOf(roughen(TITICACA, 5, 7), true);
  const forest = smoothPath(AMAZONIA.map(([a, b]) => project(a, b))) + 'Z';
  const rivers = RIVERS.map((r, i) => {
    const pts = roughen(r, 6, 100 + i * 17);
    return `<path d="${smoothPath(pts)}" stroke-width="${i < 2 ? 5 : i < 9 ? 3.6 : 2.6}"/>`;
  }).join('');
  const ranges = CORDILLERAS.map((c) => smoothPath(c.map(([a, b]) => project(a, b))));
  // Mountain glyphs along the cordilleras: a peak with its shaded flank, jittered across the range.
  const peaks: string[] = [];
  CORDILLERAS.forEach((c, ci) => {
    const xy = c.map(([a, b]) => project(a, b));
    let seed = 500 + ci * 1000;
    for (let i = 0; i < xy.length - 1; i++) {
      const [ax, ay] = xy[i]!;
      const [bx, by] = xy[i + 1]!;
      const len = Math.hypot(bx - ax, by - ay);
      const nx = -(by - ay) / len;
      const ny = (bx - ax) / len;
      for (let s = 0; s < len; s += 34) {
        const t = s / len;
        for (let lane = -1; lane <= 1; lane++) {
          seed++;
          if (lane !== 0 && rand(seed) < 0.45) continue;
          const off = lane * 46 + (rand(seed * 3) - 0.5) * 30;
          const x = ax + (bx - ax) * t + nx * off;
          const y = ay + (by - ay) * t + ny * off + (rand(seed * 7) - 0.5) * 14;
          const h = 20 + rand(seed * 5) * 18 - Math.abs(lane) * 5;
          const w = h * 0.95;
          peaks.push(
            `<path class="pk-s" d="M${fmt(x)} ${fmt(y - h)}L${fmt(x + w)} ${fmt(y)}L${fmt(x + w * 0.15)} ${fmt(y)}Z"/>` +
              `<path class="pk" d="M${fmt(x - w)} ${fmt(y)}L${fmt(x)} ${fmt(y - h)}L${fmt(x + w)} ${fmt(y)}"/>`,
          );
        }
      }
    }
  });
  // Tree glyphs scattered over the forest; kept sparse so the zoom stays light.
  const trees: string[] = [];
  for (let i = 0; i < 420; i++) {
    const lat = NORTH - rand(i * 13 + 1) * (NORTH - SOUTH);
    const lon = -79 + rand(i * 17 + 2) * 11.5;
    if (!insideForest(lat, lon)) continue;
    const [x, y] = project(lat, lon);
    trees.push(`<circle cx="${fmt(x)}" cy="${fmt(y)}" r="${fmt(6 + rand(i * 5) * 4)}"/>`);
  }
  const labels = SEA_LABELS.map((l) => {
    const [x, y] = project(l.at[0], l.at[1]);
    return `<text x="${fmt(x)}" y="${fmt(y)}" font-size="${l.size}"${
      l.rotate ? ` transform="rotate(${l.rotate} ${fmt(x)} ${fmt(y)})"` : ''
    }>${escapeHtml(t(l.text))}</text>`;
  }).join('');
  // Graticule every two degrees, as on old charts.
  const grid: string[] = [];
  for (let lon = -82; lon <= -67; lon += 2) {
    const [x] = project(0, lon);
    grid.push(`M${fmt(x)} 0V${fmt(MAP_H)}`);
  }
  for (let lat = 0; lat >= -20; lat -= 2) {
    const [, y] = project(lat, 0);
    grid.push(`M0 ${fmt(y)}H${fmt(MAP_W)}`);
  }
  baseCache = `
    <rect class="land" x="-4000" y="-4000" width="${fmt(MAP_W + 8000)}" height="${fmt(MAP_H + 8000)}"/>
    <path class="forest" d="${forest}"/>
    <g class="trees">${trees.join('')}</g>
    <g class="ranges">${ranges.map((d) => `<path class="r1" d="${d}"/><path class="r2" d="${d}"/>`).join('')}</g>
    <g class="peaks">${peaks.join('')}</g>
    <path class="sea" d="${sea}"/>
    <g class="shore">${[34, 22, 12].map((w) => `<path d="${shore}" stroke-width="${w}"/>`).join('')}</g>
    <path class="coast" d="${shore}"/>
    <path class="lake" d="${lake}"/>
    <g class="rivers">${rivers}</g>
    <path class="border" d="${border}"/>
    <path class="grid" d="${grid.join('')}"/>
    <g class="geo">${labels}</g>`;
  return baseCache;
}

function insideForest(lat: number, lon: number): boolean {
  let inside = false;
  for (let i = 0, j = AMAZONIA.length - 1; i < AMAZONIA.length; j = i++) {
    const [ai, oi] = AMAZONIA[i]!;
    const [aj, oj] = AMAZONIA[j]!;
    if (ai > lat !== aj > lat && lon < ((oj - oi) * (lat - ai)) / (aj - ai) + oi) inside = !inside;
  }
  return inside;
}

export interface BriefingMapOptions {
  /** Name of each side, for the legend. */
  readonly sides: { readonly player: string; readonly enemy?: string };
  /** The unobstructed part of the screen, measured from the page once it is laid out. */
  readonly freeRect?: () => FreeRect | null;
}

interface View {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** A screen rectangle in pixels, relative to the map layer. */
export interface FreeRect {
  x0: number;
  x1: number;
  y0: number;
  y1: number;
}

/** Fallback when the page cannot be measured: above the title and left of the plaque. */
function defaultFreeRect(width: number, height: number): FreeRect {
  return width <= 900
    ? { x0: 0.06 * width, x1: 0.94 * width, y0: 0.06 * height, y1: 0.32 * height }
    : { x0: 0.32 * width, x1: 0.65 * width, y0: 0.06 * height, y1: 0.26 * height };
}

const DEFAULT_MIN_SPAN = 3.5;
/** Room around the points: the banners rise above them and the labels run to their right. */
const PAD = { left: 16, right: 96, top: 40, bottom: 10 };

/** Frame every place and route stop of the mission inside `free`, no closer than `minSpan`. */
export function targetView(map: BriefingMap, width: number, height: number, free: FreeRect): View {
  const pts: [number, number][] = [project(map.site.lat, map.site.lon)];
  for (const p of map.places ?? []) pts.push(project(p.lat, p.lon));
  for (const r of map.routes ?? []) for (const [a, b] of r.points) pts.push(project(a, b));
  const xs = pts.map((p) => p[0]);
  const ys = pts.map((p) => p[1]);
  const minX = Math.min(...xs);
  const maxX = Math.max(...xs);
  const minY = Math.min(...ys);
  const maxY = Math.max(...ys);
  const rw = Math.max(30, free.x1 - free.x0 - PAD.left - PAD.right);
  const rh = Math.max(30, free.y1 - free.y0 - PAD.top - PAD.bottom);
  const H = Math.max(1, height);
  const closest = H / ((map.minSpan ?? DEFAULT_MIN_SPAN) * U);
  const farthest = H / (MAP_H * 1.04);
  const s = Math.max(farthest, Math.min(closest, rw / Math.max(1, maxX - minX), rh / Math.max(1, maxY - minY)));
  // The box's centre lands on the padded region's centre...
  const px = (free.x0 + PAD.left + free.x1 - PAD.right) / 2;
  const py = (free.y0 + PAD.top + free.y1 - PAD.bottom) / 2;
  let x = (minX + maxX) / 2 - px / s;
  let y = (minY + maxY) / 2 - py / s;
  // ...unless the box is too large to fit: then the site stays in view and the routes run off-screen.
  const [sx, sy] = project(map.site.lat, map.site.lon);
  const screenX = (sx - x) * s;
  const screenY = (sy - y) * s;
  const clamp = (v: number, lo: number, hi: number) => Math.min(Math.max(v, lo), Math.max(lo, hi));
  x -= (clamp(screenX, free.x0 + PAD.left, free.x1 - PAD.right) - screenX) / s;
  y -= (clamp(screenY, free.y0 + PAD.top, free.y1 - PAD.bottom) - screenY) / s;
  return { x, y, w: Math.max(1, width) / s, h: H / s };
}

function wholeView(width: number, height: number): View {
  const h = MAP_H * 1.04;
  const w = (h * width) / Math.max(1, height);
  return { x: MAP_W / 2 - w / 2, y: -MAP_H * 0.02, w, h };
}

/**
 * Mount the map into `host` (a full-size layer) and run the zoom. Returns nothing: the layer is
 * removed with the overlay, and the resize observer disconnects itself once the host is detached.
 */
export function mountBriefingMap(host: HTMLElement, map: BriefingMap, opts: BriefingMapOptions): void {
  host.classList.add('brief-map');
  const width = () => host.clientWidth || window.innerWidth;
  const height = () => host.clientHeight || window.innerHeight;
  const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
  const start = wholeView(width(), height());
  host.innerHTML = `
    <svg class="brief-map-svg" xmlns="http://www.w3.org/2000/svg" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <g class="base">${baseMapSvg()}</g>
      <g class="mission"></g>
    </svg>
    <div class="brief-map-paper" aria-hidden="true"></div>
    <div class="brief-map-shade" aria-hidden="true"></div>
    <ul class="brief-map-legend">${legend(map, opts)}</ul>`;
  const svg = host.querySelector('svg')!;
  const setView = (v: View) => svg.setAttribute('viewBox', `${fmt(v.x)} ${fmt(v.y)} ${fmt(v.w)} ${fmt(v.h)}`);
  const frame = () => targetView(map, width(), height(), opts.freeRect?.() ?? defaultFreeRect(width(), height()));
  setView(start);
  // The page around the map is laid out on the next frame: measure it there, then zoom.
  requestAnimationFrame((first) => {
    if (!host.isConnected) return;
    const end = frame();
    // Sizes in map units that read as fixed screen pixels at the final zoom.
    const unitsPerPx = end.h / Math.max(1, height());
    svg.querySelector('.mission')!.innerHTML = overlaySvg(map, unitsPerPx);
    // Close in, the range glyphs grow large: let them recede behind the banners.
    host.classList.toggle('near', unitsPerPx < 0.45);
    if (reduced) {
      setView(end);
      host.classList.add('settled');
      return;
    }
    const t0 = first + 350;
    const duration = 2400;
    const step = (now: number) => {
      if (!host.isConnected) return;
      const t = Math.min(1, Math.max(0, (now - t0) / duration));
      // Ease in-out, and zoom on a log scale so the push feels even from far to near.
      const e = t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
      const h = Math.exp(Math.log(start.h) + (Math.log(end.h) - Math.log(start.h)) * e);
      // Pan in step with the zoom; with no zoom to speak of (a country-wide map), pan on the easing.
      const k = Math.abs(start.h - end.h) > 1 ? (start.h - h) / (start.h - end.h) : e;
      const w = (h * end.w) / end.h;
      const cx = start.x + start.w / 2 + (end.x + end.w / 2 - (start.x + start.w / 2)) * k;
      const cy = start.y + start.h / 2 + (end.y + end.h / 2 - (start.y + start.h / 2)) * k;
      setView({ x: cx - w / 2, y: cy - h / 2, w, h });
      if (t < 1) requestAnimationFrame(step);
      else host.classList.add('settled');
    };
    requestAnimationFrame(step);
  });
  // Keep the framing on resize (no animation: the layout just changed under the player).
  if (typeof ResizeObserver !== 'undefined') {
    const ro = new ResizeObserver(() => {
      if (!host.isConnected) {
        ro.disconnect();
        return;
      }
      if (host.classList.contains('settled')) setView(frame());
    });
    ro.observe(host);
  }
}

function legend(map: BriefingMap, opts: BriefingMapOptions): string {
  const used = new Set<BriefingSide>([map.site.side ?? 'neutral']);
  for (const p of map.places ?? []) used.add(p.side ?? 'neutral');
  for (const r of map.routes ?? []) used.add(r.side);
  const rows: string[] = [];
  if (used.has('player'))
    rows.push(`<li><i style="--c:${SIDE_COLOR.player.fill}"></i>${escapeHtml(opts.sides.player)}</li>`);
  if (used.has('enemy') && opts.sides.enemy)
    rows.push(`<li><i style="--c:${SIDE_COLOR.enemy.fill}"></i>${escapeHtml(opts.sides.enemy)}</li>`);
  return rows.join('');
}

/** Banners, the site's crest, the labels and the route arrows, sized for the final zoom (`px` = 1 px). */
function overlaySvg(map: BriefingMap, px: number): string {
  const routes = (map.routes ?? []).map((r, i) => routeSvg(r, px, i)).join('');
  const places = (map.places ?? []).map((p, i) => placeSvg(p, px, false, i)).join('');
  return `<g class="routes">${routes}</g><g class="places">${places}${placeSvg(map.site, px, true, 99)}</g>`;
}

function placeSvg(p: BriefingPlace, px: number, site: boolean, i: number): string {
  const [x, y] = project(p.lat, p.lon);
  const c = SIDE_COLOR[p.side ?? 'neutral'];
  const s = px * (site ? 1.25 : 0.9);
  const delay = site ? 2.55 : 2.75 + i * 0.12;
  // A pole with a swallow-tailed pennant, planted on a small ring.
  const pole = 30 * s;
  const flag = `M${fmt(x)} ${fmt(y - pole)}h${fmt(22 * s)}l${fmt(-6 * s)} ${fmt(7 * s)}l${fmt(6 * s)} ${fmt(7 * s)}h${fmt(-22 * s)}Z`;
  const crest = site
    ? `<circle class="pulse" cx="${fmt(x)}" cy="${fmt(y)}" r="${fmt(14 * s)}" stroke-width="${fmt(2.2 * px)}"/>` +
      `<circle cx="${fmt(x)}" cy="${fmt(y)}" r="${fmt(9 * s)}" class="halo" stroke-width="${fmt(2 * px)}"/>`
    : '';
  const fs = (site ? 20 : 14) * px;
  const lx = p.labelLeft ? x - 8 * s : x + 10 * s;
  return `<g class="place${site ? ' site' : ''}" style="--d:${delay}s">
    ${crest}
    <circle cx="${fmt(x)}" cy="${fmt(y)}" r="${fmt(4 * s)}" fill="${c.edge}" stroke="#f3e3b8" stroke-width="${fmt(1.4 * px)}"/>
    <path d="M${fmt(x)} ${fmt(y)}V${fmt(y - pole)}" stroke="#2b1d0e" stroke-width="${fmt(2 * s)}"/>
    <path d="${flag}" fill="${c.fill}" stroke="${c.edge}" stroke-width="${fmt(1.2 * px)}"/>
    <text x="${fmt(lx)}"${p.labelLeft ? ' text-anchor="end"' : ''} y="${fmt(y + fs * 0.35)}" font-size="${fmt(fs)}" stroke-width="${fmt(3.2 * px)}"${
      site ? ' class="site-label"' : ''
    }>${escapeHtml(p.label)}</text>
  </g>`;
}

function routeSvg(r: BriefingRoute, px: number, i: number): string {
  const pts = r.points.map(([a, b]) => project(a, b));
  const d = smoothPath(pts);
  const c = SIDE_COLOR[r.side];
  const last = pts[pts.length - 1]!;
  const prev = pts[pts.length - 2] ?? pts[0]!;
  const ang = (Math.atan2(last[1] - prev[1], last[0] - prev[0]) * 180) / Math.PI;
  const a = 11 * px;
  const head = `M${fmt(a)} 0L${fmt(-a)} ${fmt(a * 0.8)}L${fmt(-a * 0.5)} 0L${fmt(-a)} ${fmt(-a * 0.8)}Z`;
  const delay = 3.0 + i * 0.45;
  return `<g class="route${r.sea ? ' sea-route' : ''}" style="--d:${delay}s">
    <path class="under" d="${d}" stroke-width="${fmt(7.5 * px)}" pathLength="100"/>
    <path class="line" d="${d}" stroke="${c.fill}" stroke-width="${fmt(4 * px)}" pathLength="100"${
      r.sea ? ` stroke-dasharray="${fmt(10 * px)} ${fmt(7 * px)}"` : ''
    }/>
    <path class="head" d="${head}" fill="${c.fill}" stroke="${c.edge}" stroke-width="${fmt(1.4 * px)}" transform="translate(${fmt(
      last[0],
    )} ${fmt(last[1])}) rotate(${fmt(ang)})"/>
  </g>`;
}

/** Paper grain as a tiny SVG noise tile: drawn once by the browser, then repeated. */
export const PAPER_NOISE = `url("data:image/svg+xml,${encodeURIComponent(
  '<svg xmlns="http://www.w3.org/2000/svg" width="220" height="220"><filter id="n"><feTurbulence type="fractalNoise" baseFrequency=".85" numOctaves="3" stitchTiles="stitch"/><feColorMatrix values="0 0 0 0 .35  0 0 0 0 .25  0 0 0 0 .12  0 0 0 .55 0"/></filter><rect width="220" height="220" filter="url(#n)"/></svg>',
)}")`;

export const BRIEFING_MAP_CSS = /* css */ `
  .brief-map { position: absolute; inset: 0; z-index: 0; overflow: hidden; background: #cdb68a; }
  .brief-map-svg { position: absolute; inset: 0; width: 100%; height: 100%; display: block; animation: ed-brief-fade .6s ease-out both; }
  .brief-map .land { fill: #dcc69b; }
  .brief-map .forest { fill: #9aa36a; opacity: .32; }
  .brief-map .trees circle { fill: #6f7a43; opacity: .28; }
  .brief-map .ranges path { fill: none; stroke-linecap: round; stroke-linejoin: round; }
  .brief-map .ranges .r1 { stroke: #a5814f; stroke-width: 150; opacity: .22; }
  .brief-map .ranges .r2 { stroke: #8d6a3d; stroke-width: 70; opacity: .2; }
  .brief-map .peaks .pk { fill: none; stroke: #5b4025; stroke-width: 2.4; stroke-linejoin: round; opacity: .75; }
  .brief-map.near .peaks, .brief-map.near .ranges { opacity: .45; }
  .brief-map .peaks .pk-s { fill: #6e5132; opacity: .32; }
  .brief-map .sea { fill: #a9b8a8; }
  .brief-map .shore path { fill: none; stroke: #8fa294; opacity: .35; stroke-linejoin: round; }
  .brief-map .coast { fill: none; stroke: #4c3a22; stroke-width: 3; stroke-linejoin: round; }
  .brief-map .lake { fill: #a3b6aa; stroke: #4c3a22; stroke-width: 2; }
  .brief-map .rivers path { fill: none; stroke: #5f8086; stroke-linecap: round; stroke-linejoin: round; opacity: .8; }
  .brief-map .border { fill: none; stroke: #7a2e1e; stroke-width: 3; stroke-dasharray: 2 9; stroke-linecap: round; opacity: .45; }
  .brief-map .grid { fill: none; stroke: #6b5435; stroke-width: 1.2; opacity: .16; }
  .brief-map .geo text { fill: #4a3820; opacity: .55; font-family: Georgia, serif; font-style: italic; letter-spacing: .3em; text-anchor: middle; }
  .brief-map .place { opacity: 0; animation: ed-brief-banner .7s var(--d) cubic-bezier(.2,.8,.3,1.2) both; transform-box: fill-box; transform-origin: 50% 100%; }
  .brief-map .place text { fill: #23180b; stroke: #efe0b8; paint-order: stroke; font-family: Georgia, serif; font-weight: 700; letter-spacing: .04em; }
  .brief-map .place .site-label { font-variant: small-caps; letter-spacing: .08em; }
  .brief-map .place .halo { fill: none; stroke: #b8862f; }
  .brief-map .place .pulse { fill: none; stroke: #b8862f; transform-box: fill-box; transform-origin: center; animation: ed-brief-pulse 2.4s calc(var(--d) + .6s) ease-out infinite; opacity: 0; }
  .brief-map .route path { fill: none; stroke-linecap: round; stroke-linejoin: round; }
  .brief-map .route .under { stroke: rgba(243,227,184,.75); stroke-dasharray: 100; stroke-dashoffset: 100; animation: ed-brief-draw 1.6s var(--d) ease-in-out forwards; }
  .brief-map .route .line { stroke-dasharray: 100; stroke-dashoffset: 100; animation: ed-brief-draw 1.6s var(--d) ease-in-out forwards; }
  .brief-map .route.sea-route .line { stroke-dashoffset: 0; opacity: 0; animation: ed-brief-fade 1.2s var(--d) ease-out forwards; }
  .brief-map .route.sea-route .under { stroke-dashoffset: 0; opacity: 0; animation: ed-brief-fade 1.2s var(--d) ease-out forwards; }
  .brief-map .route .head { opacity: 0; animation: ed-brief-fade .4s calc(var(--d) + 1.45s) ease-out forwards; }
  .brief-map-paper { position: absolute; inset: 0; pointer-events: none; background: ${PAPER_NOISE}; mix-blend-mode: multiply; opacity: .9; }
  .brief-map-shade { position: absolute; inset: 0; pointer-events: none; background:
      radial-gradient(ellipse 85% 80% at 58% 26%, transparent 35%, rgba(60,38,14,.35) 75%, rgba(30,18,6,.6) 100%),
      linear-gradient(90deg, rgba(5,7,10,.82) 0%, rgba(5,7,10,.45) 30%, transparent 52%),
      linear-gradient(0deg, rgba(5,7,10,.96) 0%, rgba(5,7,10,.9) 42%, rgba(5,7,10,.25) 62%, transparent 75%); }
  .brief-map-legend { position: absolute; z-index: 2; top: clamp(10px, 2vh, 18px); left: var(--gutter, 24px); margin: 0; padding: 6px 12px; list-style: none; display: flex; flex-wrap: wrap; gap: 4px 16px;
    font-size: 11.5px; color: #2a1d0e; background: rgba(239,224,184,.82); border: 1px solid rgba(74,56,32,.45); border-radius: 2px; box-shadow: 0 4px 14px rgba(0,0,0,.25); animation: ed-brief-fade .8s 2.6s ease-out both; }
  .brief-map-legend li { display: flex; align-items: center; gap: 7px; font-family: Georgia, serif; }
  .brief-map-legend i { width: 14px; height: 10px; background: var(--c); border: 1px solid rgba(0,0,0,.55); clip-path: polygon(0 0, 100% 0, 78% 50%, 100% 100%, 0 100%); }
  .brief-map-legend:empty { display: none; }
  .brief-map.settled .place, .brief-map.settled .route .head { opacity: 1; }
  @keyframes ed-brief-banner { from { opacity: 0; transform: translateY(-14px) scale(.6); } to { opacity: 1; transform: none; } }
  @keyframes ed-brief-draw { to { stroke-dashoffset: 0; } }
  @keyframes ed-brief-pulse { 0% { opacity: .9; transform: scale(.6); } 100% { opacity: 0; transform: scale(2.4); } }
  @media (prefers-reduced-motion: reduce) {
    .brief-map *, .brief-map-legend { animation: none !important; }
    .brief-map .place, .brief-map .route .head, .brief-map .route .line, .brief-map .route .under { opacity: 1; stroke-dashoffset: 0; }
  }
  @media (max-width: 900px) {
    .brief-map-shade { background:
      radial-gradient(ellipse 110% 70% at 50% 18%, transparent 35%, rgba(30,18,6,.5) 100%),
      linear-gradient(0deg, rgba(5,7,10,.97) 0%, rgba(5,7,10,.92) 55%, rgba(5,7,10,.3) 72%, transparent 82%); }
  }
`;
