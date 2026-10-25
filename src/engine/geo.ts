// Pin-code coordinates and distances. Coordinates are approximate pin-code centres.
import pincodes from "../data/pincodes.json";
import { CITIES } from "./config";
import type { City, Store } from "./types";

interface PinRecord {
  lat: number;
  lng: number;
  area?: string;
  city?: string;
  quality: "high" | "medium" | "low" | string;
  km_from_centre?: number;
}

const PINS = (pincodes as unknown as { pins: Record<string, PinRecord> }).pins;
const CENTRES = (pincodes as unknown as { meta: { city_centres: Record<string, { lat: number; lng: number }> } }).meta.city_centres;

export interface Coord {
  lat: number;
  lng: number;
  usable: boolean;
  area: string | null;
}

export function coordOf(pin: string | null): Coord | null {
  if (!pin) return null;
  const r = PINS[pin];
  if (!r || typeof r.lat !== "number" || typeof r.lng !== "number") return null;
  return { lat: r.lat, lng: r.lng, usable: r.quality === "high" || r.quality === "medium", area: r.area ?? null };
}

/** Coordinates for drawing on the map: pin centre if known, otherwise a deterministic offset around the city centre. */
export function displayCoord(pin: string, city: City | null): { lat: number; lng: number; approx: boolean } {
  const c = coordOf(pin);
  if (c && c.usable) return { lat: c.lat, lng: c.lng, approx: false };
  const centre = cityCentre(city ?? cityFromPrefix(pin));
  if (!centre) return c ? { lat: c.lat, lng: c.lng, approx: true } : { lat: 15.3, lng: 75.7, approx: true };
  // Spread unknown pins on a small ring using the last digits so they don't stack.
  const n = Number(pin.slice(3)) || 0;
  const angle = (n * 137.5 * Math.PI) / 180;
  const r = 0.02 + ((n % 7) * 0.006);
  return { lat: centre.lat + r * Math.sin(angle), lng: centre.lng + r * Math.cos(angle), approx: true };
}

export function cityCentre(city: City | null): { lat: number; lng: number } | null {
  if (!city) return null;
  return CENTRES[city] ?? null;
}

function cityFromPrefix(pin: string): City | null {
  const entry = Object.entries(CITIES).find(([, v]) => pin.startsWith(v.prefix));
  return entry ? (entry[0] as City) : null;
}

export function areaName(pin: string | null): string | null {
  if (!pin) return null;
  return PINS[pin]?.area ?? null;
}

export function haversineKm(a: { lat: number; lng: number }, b: { lat: number; lng: number }): number {
  const R = 6371;
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const s = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(s));
}

/** Distance between two pins, only when both have usable coordinates. */
export function pinDistanceKm(a: string | null, b: string | null): number | null {
  const ca = coordOf(a);
  const cb = coordOf(b);
  if (!ca || !cb || !ca.usable || !cb.usable) return null;
  return Math.round(haversineKm(ca, cb) * 10) / 10;
}

export interface NearestStore {
  store: Store;
  km: number | null;
  approx: boolean;
}

/**
 * Nearest existing store to a pin. Uses real distance when both pins have usable coordinates;
 * otherwise falls back to a store in the same city (approximate), then to city-centre distance.
 */
export function nearestStore(pin: string | null, city: City | null, stores: Store[]): NearestStore | null {
  if (!stores.length) return null;
  let best: NearestStore | null = null;
  for (const s of stores) {
    const km = pinDistanceKm(pin, s.pin);
    if (km !== null && (!best || best.km === null || km < best.km)) best = { store: s, km, approx: false };
  }
  // Real distances to far-away stores are less useful than "same city" when our own pin has no usable coordinates.
  if (best && best.km !== null) {
    const sameCityStore = stores.find((s) => s.city === city);
    if (!sameCityStore || best.store.city === city || best.km < 25) return best;
  }
  const sameCity = stores.filter((s) => s.city === city || (pin && s.pin.slice(0, 3) === pin.slice(0, 3)));
  if (sameCity.length) {
    const sorted = [...sameCity].sort((a, b) => a.pin.localeCompare(b.pin));
    const ref = coordOf(pin);
    let pick = sorted[0];
    let km: number | null = null;
    if (ref) {
      let bestKm = Infinity;
      for (const s of sorted) {
        const c = coordOf(s.pin);
        if (!c) continue;
        const d = haversineKm(ref, c);
        if (d < bestKm) {
          bestKm = d;
          pick = s;
        }
      }
      km = Number.isFinite(bestKm) ? Math.round(bestKm * 10) / 10 : null;
    }
    return { store: pick, km, approx: true };
  }
  const centre = cityCentre(city);
  if (!centre) return { store: stores[0], km: null, approx: true };
  let pick = stores[0];
  let bestKm = Infinity;
  for (const s of stores) {
    const c = cityCentre(s.city);
    if (!c) continue;
    const d = haversineKm(centre, c);
    if (d < bestKm || (d === bestKm && s.id < pick.id)) {
      bestKm = d;
      pick = s;
    }
  }
  return { store: pick, km: Number.isFinite(bestKm) ? Math.round(bestKm) : null, approx: true };
}
