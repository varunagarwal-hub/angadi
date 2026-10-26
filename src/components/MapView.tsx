import { Fragment, useEffect, useMemo, useRef, useState } from "react";
import { MapContainer, Pane, TileLayer, Polygon, Circle, Marker, Polyline, Popup, Tooltip, useMap } from "react-leaflet";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { useStore } from "../state/store";
import { displayCoord } from "../engine/geo";
import { PinBox } from "./PinBox";
import { STATUS_META, StatusChip } from "./StatusChip";
import { useStatusLabel, useT } from "../i18n/ui";
import { useReducedMotionPref } from "./ui";
import { useTheme } from "../ui/theme";
import type { EngineResult, Status } from "../engine/types";

type LatLng = [number, number];

// Free Esri basemaps (CARTO now needs a key; see DECISIONS_LOG). Each style can carry a labels layer on top,
// so city and area names stay readable at every zoom, including fully zoomed out.
const ESRI = "https://server.arcgisonline.com/ArcGIS/rest/services";
const ATTR = 'Tiles &copy; Esri, HERE, Garmin, &copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors. Locations are approximate pin-code centres.';
type Style = "streets" | "simple" | "satellite";
const STYLES: Record<Style, { label: string; base: string; labels?: string; dark?: { base: string; labels: string }; maxZoom: number }> = {
  streets: {
    label: "Streets",
    base: `${ESRI}/World_Street_Map/MapServer/tile/{z}/{y}/{x}`,
    // In dark mode the street map is shown darkened (see .map-darken in index.css), keeping all its detail.
    maxZoom: 18,
  },
  simple: {
    label: "Simple",
    base: `${ESRI}/Canvas/World_Light_Gray_Base/MapServer/tile/{z}/{y}/{x}`,
    labels: `${ESRI}/Canvas/World_Light_Gray_Reference/MapServer/tile/{z}/{y}/{x}`,
    dark: { base: `${ESRI}/Canvas/World_Dark_Gray_Base/MapServer/tile/{z}/{y}/{x}`, labels: `${ESRI}/Canvas/World_Dark_Gray_Reference/MapServer/tile/{z}/{y}/{x}` },
    maxZoom: 16,
  },
  satellite: {
    label: "Satellite",
    base: `${ESRI}/World_Imagery/MapServer/tile/{z}/{y}/{x}`,
    labels: `${ESRI}/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}`,
    maxZoom: 18,
  },
};
const OSM = { url: "https://tile.openstreetmap.org/{z}/{x}/{y}.png", attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors. Locations are approximate pin-code centres.', maxZoom: 19 };
const STYLE_KEY = "angadi-map-style";

/** Territory IDs written on the map once you're close enough to tell territories apart. */
function TerritoryLabels({ shapes }: { shapes: { id: string; pts: LatLng[] }[] }) {
  const map = useMap();
  const [zoom, setZoom] = useState(map.getZoom());
  useEffect(() => {
    const on = () => setZoom(map.getZoom());
    map.on("zoomend", on);
    return () => {
      map.off("zoomend", on);
    };
  }, [map]);
  if (zoom < 11) return null;
  return (
    <>
      {shapes.map((t) => {
        if (!t.pts.length) return null;
        const c: LatLng = [t.pts.reduce((s, p) => s + p[0], 0) / t.pts.length, t.pts.reduce((s, p) => s + p[1], 0) / t.pts.length];
        return <Marker key={t.id} position={c} icon={L.divIcon({ className: "ter-label", html: `<span>${t.id}</span>`, iconSize: [0, 0] })} interactive={false} keyboard={false} />;
      })}
    </>
  );
}

/** Monotone chain convex hull. */
function hull(points: LatLng[]): LatLng[] {
  const pts = [...points].sort((a, b) => a[1] - b[1] || a[0] - b[0]);
  if (pts.length < 3) return pts;
  const cross = (o: LatLng, a: LatLng, b: LatLng) => (a[1] - o[1]) * (b[0] - o[0]) - (a[0] - o[0]) * (b[1] - o[1]);
  const lower: LatLng[] = [];
  for (const p of pts) {
    while (lower.length >= 2 && cross(lower[lower.length - 2], lower[lower.length - 1], p) <= 0) lower.pop();
    lower.push(p);
  }
  const upper: LatLng[] = [];
  for (const p of [...pts].reverse()) {
    while (upper.length >= 2 && cross(upper[upper.length - 2], upper[upper.length - 1], p) <= 0) upper.pop();
    upper.push(p);
  }
  return [...lower.slice(0, -1), ...upper.slice(0, -1)];
}

/** Push hull points outward a little so markers on the edge sit inside the shape. */
function pad(points: LatLng[], by = 0.006): LatLng[] {
  const c: LatLng = [points.reduce((s, p) => s + p[0], 0) / points.length, points.reduce((s, p) => s + p[1], 0) / points.length];
  return points.map((p) => {
    const dx = p[0] - c[0];
    const dy = p[1] - c[1];
    const len = Math.hypot(dx, dy) || 1;
    return [p[0] + (dx / len) * by, p[1] + (dy / len) * by];
  });
}

interface AppPoint {
  id: string;
  status: Status;
  pos: LatLng;
  pin: string;
  approx: boolean;
  rank: number;
}

function buildPoints(result: EngineResult) {
  const terShapes = result.territories.map((t) => {
    const ter = result.territoryById[t.id];
    const pts = ter.pins.map((p) => {
      const c = displayCoord(p, ter.city);
      return [c.lat, c.lng] as LatLng;
    });
    return { id: t.id, city: ter.city, pts };
  });
  const stores = result.stores.map((s) => {
    const c = displayCoord(s.pin, s.city);
    return { store: s, pos: [c.lat, c.lng] as LatLng };
  });
  // Applications: own or assigned pin. Several on one pin are spread a little so each stays clickable.
  const byPin = new Map<string, string[]>();
  for (const id of result.appOrder) {
    const d = result.decisions[id];
    const pin = d.assignedPin ?? result.applications[id].pin;
    if (!pin) continue;
    byPin.set(pin, [...(byPin.get(pin) ?? []), id]);
  }
  const apps: AppPoint[] = [];
  for (const [pin, ids] of byPin) {
    const first = result.applications[ids[0]];
    const c = displayCoord(pin, first.city);
    const onStore = result.stores.some((s) => s.pin === pin);
    ids.forEach((id, i) => {
      const n = ids.length + (onStore ? 1 : 0);
      const k = i + (onStore ? 1 : 0);
      const angle = (2 * Math.PI * k) / Math.max(1, n);
      const r = n > 1 ? 0.0022 : 0;
      const d = result.decisions[id];
      apps.push({
        id,
        status: d.status,
        pos: [c.lat + r * Math.sin(angle), c.lng + r * Math.cos(angle)],
        pin,
        approx: c.approx,
        rank: d.order ?? 999,
      });
    });
  }
  // Competitor lines: applicants who asked for the same pin.
  const lines: { pin: string; pts: LatLng[] }[] = [];
  const asked = new Map<string, string[]>();
  for (const id of result.appOrder) {
    const pin = result.applications[id].pin;
    if (pin) asked.set(pin, [...(asked.get(pin) ?? []), id]);
  }
  for (const [pin, ids] of asked) {
    if (ids.length < 2) continue;
    const pts = ids.map((id) => apps.find((a) => a.id === id)?.pos).filter((p): p is LatLng => !!p);
    if (pts.length >= 2) lines.push({ pin, pts });
  }
  return { terShapes, stores, apps, lines };
}

function appIcon(status: Status, selected: boolean, delayMs: number | null) {
  const M = STATUS_META[status];
  const size = selected ? 18 : 13;
  const anim = delayMs !== null ? `animation: shk-drop 420ms ease-out ${delayMs}ms both;` : "";
  return L.divIcon({
    className: "",
    iconSize: [size, size],
    iconAnchor: [size / 2, size / 2],
    html: `<span style="display:block;width:${size}px;height:${size}px;border-radius:50%;background:${M.color};border:2px solid #fff;box-shadow:0 0 0 ${selected ? 2 : 1}px ${selected ? "#1B2A4A" : "rgba(27,42,74,.35)"};${anim}"></span>`,
  });
}

const storeIcon = L.divIcon({
  className: "",
  iconSize: [14, 14],
  iconAnchor: [7, 7],
  html: `<span style="display:block;width:14px;height:14px;background:#C62828;border:2px solid #fff;box-shadow:0 0 0 1px #C62828;border-radius:2px"></span>`,
});

const confirmedIcon = L.divIcon({
  className: "",
  iconSize: [14, 14],
  iconAnchor: [7, 7],
  html: `<span style="display:block;width:14px;height:14px;background:#2F7A55;border:2px solid #fff;box-shadow:0 0 0 1px #2F7A55;border-radius:2px"></span>`,
});

function FitBounds({ points, focus }: { points: LatLng[]; focus: LatLng[] | null }) {
  const map = useMap();
  const first = useRef(true);
  useEffect(() => {
    const target = focus && focus.length ? focus : points;
    if (!target.length) return;
    const b = L.latLngBounds(target.map((p) => L.latLng(p[0], p[1])));
    map.fitBounds(b.pad(focus ? 0.35 : 0.08), { animate: !first.current, maxZoom: focus ? 13 : 9 });
    first.current = false;
  }, [map, points, focus]);
  return null;
}

export function MapView() {
  const result = useStore((s) => s.result)!;
  const selectedId = useStore((s) => s.selectedId);
  const select = useStore((s) => s.select);
  const playedIntro = useRef(false);
  const reduced = useReducedMotionPref();
  const [tiles, setTiles] = useState<"esri" | "osm">("esri");
  const [style, setStyleState] = useState<Style>(() => {
    try {
      const v = localStorage.getItem(STYLE_KEY);
      if (v === "streets" || v === "simple" || v === "satellite") return v;
    } catch {
      /* ignore */
    }
    return "streets";
  });
  const setStyle = (v: Style) => {
    setStyleState(v);
    try {
      localStorage.setItem(STYLE_KEY, v);
    } catch {
      /* ignore */
    }
  };
  const errors = useRef(0);
  const { terShapes, stores, apps, lines } = useMemo(() => buildPoints(result), [result]);

  const all = useMemo(() => [...stores.map((s) => s.pos), ...apps.map((a) => a.pos)], [stores, apps]);
  const sel = selectedId ? result.decisions[selectedId] : null;
  const selCity = sel ? result.applications[sel.appId].city : null;
  const focus = useMemo(() => {
    if (!sel) return null;
    const terIds = sel.territoryId ? [sel.territoryId] : sel.territoryIds;
    const pts = terShapes.filter((t) => terIds.includes(t.id) || (!terIds.length && t.city === selCity)).flatMap((t) => t.pts);
    const own = apps.find((a) => a.id === sel.appId);
    if (own) pts.push(own.pos);
    return pts.length ? pts : null;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sel?.appId, sel?.territoryId, terShapes, apps]);

  const intro = !playedIntro.current && !reduced;
  useEffect(() => {
    playedIntro.current = true;
  }, []);

  const dark = useTheme((s) => s.theme === "dark");
  const S = STYLES[style];
  const base = tiles === "osm" ? OSM.url : dark && S.dark ? S.dark.base : S.base;
  const labels = tiles === "osm" ? null : dark && S.dark ? S.dark.labels : S.labels ?? null;
  return (
    <div className="relative h-full isolate">
      <div className="absolute top-3 right-3 z-[500] inline-flex p-0.5 rounded-full border border-rule bg-surface shadow-sm" role="radiogroup" aria-label="Map style">
        {(Object.keys(STYLES) as Style[]).map((k) => (
          <button
            key={k}
            role="radio"
            aria-checked={style === k}
            onClick={() => setStyle(k)}
            className={`h-7 px-3 rounded-full text-xs font-medium transition-colors ${style === k ? "bg-ink text-white" : "text-ink-2 hover:text-ink"}`}
          >
            {STYLES[k].label}
          </button>
        ))}
      </div>
      <MapContainer center={[13.5, 76.4]} zoom={7} className="h-full w-full" style={{ background: dark ? "#1B1F27" : "#EEF2EF" }} zoomControl>
        <TileLayer
          key={`${base}|${dark && style === "streets" ? "dark" : "light"}`}
          url={base}
          className={dark && style === "streets" && tiles === "esri" ? "map-darken" : undefined}
          attribution={tiles === "osm" ? OSM.attribution : ATTR}
          maxZoom={tiles === "osm" ? OSM.maxZoom : S.maxZoom}
          eventHandlers={{
            tileerror: () => {
              errors.current += 1;
              if (errors.current > 6 && tiles === "esri") setTiles("osm");
            },
          }}
        />
        <Pane name="labels" style={{ zIndex: 450, pointerEvents: "none" }}>
          {labels && <TileLayer key={labels} url={labels} maxZoom={S.maxZoom} />}
        </Pane>
        <TerritoryLabels shapes={terShapes} />
        <FitBounds points={all} focus={focus} />
        {terShapes.map((t) => {
          const isSel = !!sel && (sel.territoryId === t.id || (!sel.territoryId && sel.territoryIds.includes(t.id)));
          // Outlines must stand out on every base map: deep indigo on light maps, bright amber on dark and satellite,
          // each with a soft halo underneath so they read even over busy streets.
          const onDark = dark || style === "satellite";
          const line = onDark ? "#FFD166" : "#3730A3";
          const halo = onDark ? "rgba(10,15,26,0.75)" : "rgba(255,255,255,0.9)";
          const weight = isSel ? 4 : 2.5;
          const main = { color: line, weight, opacity: isSel ? 1 : 0.85, fillColor: line, fillOpacity: isSel ? 0.14 : 0.06, dashArray: isSel ? undefined : "8 5" };
          const under = { color: halo, weight: weight + 4, opacity: 0.9, fill: false, interactive: false };
          if (t.pts.length >= 3) {
            const pts = pad(hull(t.pts));
            return (
              <Fragment key={t.id}>
                <Polygon positions={pts} pathOptions={under} />
                <Polygon positions={pts} pathOptions={main}>
                  <Tooltip sticky>{t.id}</Tooltip>
                </Polygon>
              </Fragment>
            );
          }
          const c: LatLng = [t.pts.reduce((s, p) => s + p[0], 0) / t.pts.length, t.pts.reduce((s, p) => s + p[1], 0) / t.pts.length];
          return (
            <Fragment key={t.id}>
              <Circle center={c} radius={1500} pathOptions={under} />
              <Circle center={c} radius={1500} pathOptions={main}>
                <Tooltip sticky>{t.id}</Tooltip>
              </Circle>
            </Fragment>
          );
        })}
        {lines.map((l) => (
          <Polyline key={l.pin} positions={l.pts} pathOptions={{ color: dark || style === "satellite" ? "#F5F5F5" : "#1B2A4A", weight: 2, dashArray: "4 4", opacity: 0.9 }}>
            <Tooltip sticky>Competing for pin {l.pin}</Tooltip>
          </Polyline>
        ))}
        {stores.map(({ store, pos }) => (
          <Marker key={store.id} position={pos} icon={store.confirmed ? confirmedIcon : storeIcon} keyboard={false}>
            <Popup>
              <div className="font-sans text-ink">
                <p className="font-semibold">{store.confirmed ? `${store.confirmed.name}, confirmed partner ${store.id}` : `Our store ${store.id}`}</p>
                {store.confirmed && <p className="text-xs text-ink-2">Confirmed on {store.confirmed.at.slice(0, 10)} in an earlier upload ({store.confirmed.appId})</p>}
                <p className="text-xs text-ink-2 mb-2">
                  {store.city}
                  {store.opened ? `, opened ${store.opened}` : ""}
                </p>
                <PinBox pin={store.pin} size="sm" color="var(--postal)" fill="rgba(198,40,40,0.08)" />
                <p className="text-xs text-ink-2 mt-2">No new store can open in this pin.</p>
              </div>
            </Popup>
          </Marker>
        ))}
        {[...apps]
          .sort((a, b) => Number(a.id === selectedId) - Number(b.id === selectedId))
          .map((a) => {
            const d = result.decisions[a.id];
            return (
              <Marker
                key={a.id}
                position={a.pos}
                icon={appIcon(a.status, a.id === selectedId, intro ? Math.min(a.rank, 60) * 35 : null)}
                eventHandlers={{ click: () => select(a.id, { open: true }) }}
                title={`${d.name} (${a.id}), ${d.status}`}
                alt={`${d.name}, ${d.status}`}
                zIndexOffset={a.id === selectedId ? 1000 : 0}
              >
                <Popup>
                  <div className="font-sans text-ink min-w-[200px]">
                    <p className="font-semibold">
                      {d.name} <span className="text-ink-2 font-normal text-xs">{a.id}</span>
                    </p>
                    <div className="my-2">
                      <StatusChip status={d.status} size="sm" />
                    </div>
                    <PinBox pin={a.pin} size="sm" color={d.assignedPin ? STATUS_META[d.status].text : "var(--ink-2)"} dashed={!d.assignedPin} />
                    <p className="text-xs text-ink-2 mt-2">
                      {d.assignedPin ? `${d.relocated ? "New pin" : "Pin"} in ${d.territoryId}` : "Requested pin"}, score {d.score}
                      {a.approx ? ". Location approximate." : "."}
                    </p>
                  </div>
                </Popup>
              </Marker>
            );
          })}
      </MapContainer>
      <MapLegend />
    </div>
  );
}

function MapLegend() {
  const statuses: Status[] = ["Approved", "Conditional", "On hold", "Waitlisted", "Declined"];
  const t = useT();
  const label = useStatusLabel();
  const hasConfirmed = useStore((s) => !!s.result?.stores.some((x) => x.confirmed));
  return (
    <div className="hidden sm:block absolute left-3 bottom-6 z-[500] panel px-3 py-2 text-xs space-y-1 shadow-sm">
      <p className="flex items-center gap-2">
        <span className="w-3 h-3 rounded-[2px] bg-postal inline-block" aria-hidden="true" /> {t("existingStore")}
      </p>
      {hasConfirmed && (
        <p className="flex items-center gap-2">
          <span className="w-3 h-3 rounded-[2px] bg-approved inline-block" aria-hidden="true" /> {t("confirmedEarlier")}
        </p>
      )}
      {statuses.map((s) => (
        <p key={s} className="flex items-center gap-2">
          <span className="w-3 h-3 rounded-full inline-block border-2 border-white" style={{ background: STATUS_META[s].color, boxShadow: "0 0 0 1px rgba(27,42,74,.35)" }} aria-hidden="true" />
          {label(s)}
        </p>
      ))}
      <p className="flex items-center gap-2">
        <span className="w-3 border-t border-dashed border-ink inline-block" aria-hidden="true" /> {t("samePinWanted")}
      </p>
    </div>
  );
}
