import type { Ring } from '../data/japanGeometry';

export const MAP_WIDTH = 360;
export const MAP_HEIGHT = 402;
export const LABEL_WIDTH = 76;
export const LABEL_HEIGHT = 36;
export const OKINAWA_INSET = { x: 4, y: 4, width: 104, height: 132 };

type Point = [number, number];

/** Equirectangular projection, with longitude shrunk by cos(latitude). */
function createProjection(west: number, north: number, unitsPerDegree: number, midLat: number, left: number, top: number) {
  const lonScale = unitsPerDegree * Math.cos((midLat * Math.PI) / 180);
  return (longitude: number, latitude: number): Point => [
    left + (longitude - west) * lonScale,
    top + (north - latitude) * unitsPerDegree,
  ];
}

export const projectMainland = createProjection(128.6, 45.7, 23.5, 36, 10, 10);
export const projectOkinawa = createProjection(127.35, 26.95, 68, 26.5, 26, 14);

export function isInOkinawaInset(latitude: number): boolean {
  return latitude < 28;
}

export function ringsToPath(rings: Ring[], project: typeof projectMainland): string {
  return rings
    .map((ring) => `M${ring.map(([lon, lat]) => project(lon, lat).map((v) => v.toFixed(1)).join(',')).join('L')}Z`)
    .join('');
}

/** Label centres, hand-placed so that neither labels nor leader lines collide. */
const LABEL_POSITIONS: Record<string, Point> = {
  sapporo: [195, 50],
  sendai: [312, 176],
  niigata: [165, 155],
  tokyo: [292, 286],
  nagoya: [202, 326],
  osaka: [135, 216],
  hiroshima: [56, 234],
  kochi: [122, 356],
  fukuoka: [42, 380],
  naha: [56, 112],
};

export function layoutCity(city: { id: string; latitude: number; longitude: number }): {
  dot: Point;
  label: Point;
} {
  const project = isInOkinawaInset(city.latitude) ? projectOkinawa : projectMainland;
  const dot = project(city.longitude, city.latitude);
  // A city without a hand-placed position gets its label just above the dot.
  const label = LABEL_POSITIONS[city.id] ?? [dot[0], dot[1] - LABEL_HEIGHT];
  return { dot, label };
}
