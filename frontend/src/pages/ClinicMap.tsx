import { useCallback, useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import * as L from "leaflet";
import "leaflet/dist/leaflet.css";
import { localName, type Listing, type Point } from "../lib/clinicMap";
import Icon from "../components/Icon";
import "./clinicMap.css";

interface Props {
  clinics: Listing[];
  origin: Point | null;
  selected?: Listing;
  picking: boolean;
  onPick: (point: Point) => void;
  onSelect: (clinic: Listing) => void;
}

const latLng = (point: Point) => L.latLng(point.lat, point.lon);

const heart = '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="2"><path d="M12 20S2.5 15 2.5 8.5C2.5 3.8 8 1.5 12 6c4-4.5 9.5-2.2 9.5 2.5C21.5 15 12 20 12 20Z M6.5 11.5h3L11 9l2 5 1.5-2.5H17"/></svg>';

function markerIcon(count: number, selected: boolean) {
  return L.divIcon({
    className: "clinic-marker",
    iconSize: [44, 44],
    iconAnchor: count > 1 ? [22, 22] : [22, 42],
    html: count > 1 ? `<span class="clinic-cluster">${count}</span>`
      : `<span class="clinic-drop${selected ? " is-selected" : ""}">${heart}</span>`,
  });
}

// Group in screen pixels at the current zoom. Selecting a group zooms to its
// real bounds. At street level each clinic gets its own keyboard target.
function groupsAtZoom(map: L.Map, clinics: Listing[]) {
  const groups: { at: L.Point; bounds: L.LatLngBounds; members: Listing[] }[] = [];
  for (const c of clinics) {
    if (!c.location) continue;
    const point = latLng(c.location);
    const at = map.project(point);
    const near = map.getZoom() < map.getMaxZoom() && groups.find(g => g.at.distanceTo(at) < 46);
    if (near) {
      near.bounds.extend(point);
      near.members.push(c);
    } else groups.push({ at, bounds: L.latLngBounds([point]), members: [c] });
  }
  return groups;
}

export default function ClinicMap({ clinics, origin, selected, picking, onPick, onSelect }: Props) {
  const { t, i18n } = useTranslation();
  const node = useRef<HTMLDivElement>(null);
  const instance = useRef<L.Map>();
  const [tileError, setTileError] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const element = node.current!;
    const map = L.map(element, {
      zoomControl: false, scrollWheelZoom: false, minZoom: 3, maxZoom: 18,
      zoomSnap: 0.25, zoomDelta: 1, worldCopyJump: true,
      zoomAnimation: false, fadeAnimation: false, markerZoomAnimation: false,
    });
    instance.current = map;
    map.attributionControl.setPrefix(false);
    const tiles = L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution: '<a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">© OpenStreetMap</a>',
      referrerPolicy: "strict-origin", maxZoom: 18, className: "clinic-tiles",
    });
    let loaded = 0;
    tiles.on("loading", () => { loaded = 0; });
    tiles.on("tileload", () => { loaded++; setTileError(false); });
    tiles.on("load", () => { if (!loaded) setTileError(true); });
    tiles.addTo(map);
    const observer = typeof ResizeObserver === "undefined" ? null
      : new ResizeObserver(() => map.invalidateSize({ pan: false }));
    observer?.observe(element);
    return () => {
      observer?.disconnect();
      tiles.off("loading").off("tileload").off("load");
      map.remove();
      instance.current = undefined;
    };
  }, [attempt]);

  const frame = useCallback((nearby: boolean) => {
    const map = instance.current;
    if (!map) return;
    const points = clinics.flatMap(c => c.location ? [latLng(c.location)] : []);
    // Nearby mode fits the three nearest results. All remaining pins stay interactive.
    const show = nearby && origin ? [latLng(origin), ...points.slice(0, 3)] : points;
    if (show.length) map.fitBounds(L.latLngBounds(show), {
      paddingTopLeft: [32, 54], paddingBottomRight: [80, 38], maxZoom: 16, animate: false,
    });
  }, [clinics, origin]);

  useEffect(() => {
    const map = instance.current!;
    if (selected?.location) map.setView(latLng(selected.location), Math.max(16, map.getZoom() || 0), { animate: false });
    else frame(true);
  }, [attempt, selected, frame]);

  useEffect(() => {
    const map = instance.current!;
    if (!picking) return;
    const choose = (e: L.LeafletMouseEvent) => onPick({ lat: e.latlng.lat, lon: e.latlng.lng });
    map.on("click", choose);
    return () => { map.off("click", choose); };
  }, [attempt, picking, onPick]);

  useEffect(() => {
    const map = instance.current!;
    const pins = L.layerGroup().addTo(map);
    const updateTabOrder = () => {
      for (const pin of pins.getLayers() as L.Marker[]) {
        const element = pin.getElement();
        if (!element) continue;
        element.tabIndex = !picking && pin.options.interactive && map.getBounds().contains(pin.getLatLng()) ? 0 : -1;
      }
    };
    const draw = () => {
      pins.clearLayers();
      if (origin) {
        L.marker(latLng(origin), {
          icon: L.divIcon({ className: "clinic-origin", iconSize: [21, 21] }),
          keyboard: false, interactive: false, title: t("atlas.origin"),
        }).addTo(pins);
      }
      for (const group of groupsAtZoom(map, clinics)) {
        const count = group.members.length;
        const clinic = group.members[0];
        const active = count === 1 && selected === clinic;
        const title = count > 1 ? t("atlas.group", { n: count }) : localName(clinic, i18n.language);
        const marker = L.marker(group.bounds.getCenter(), {
          icon: markerIcon(count, active), title, zIndexOffset: active ? 1000 : 0,
          riseOnHover: true, interactive: !picking, keyboard: !picking,
        }).addTo(pins);
        const activate = () => {
          if (count === 1) onSelect(clinic);
          else {
            map.fitBounds(group.bounds, {
              paddingTopLeft: [36, 56], paddingBottomRight: [82, 40], maxZoom: 18, animate: false,
            });
            map.getContainer().focus({ preventScroll: true });
          }
        };
        marker.on("click", activate);
        const element = marker.getElement();
        element?.setAttribute("aria-label", title);
        element?.addEventListener("keydown", event => {
          if (picking || (event.key !== "Enter" && event.key !== " ")) return;
          event.preventDefault();
          event.stopPropagation();
          activate();
        });
      }
      updateTabOrder();
    };
    draw();
    map.on("zoomend", draw);
    map.on("moveend", updateTabOrder);
    return () => {
      map.off("zoomend", draw);
      map.off("moveend", updateTabOrder);
      pins.remove();
    };
  }, [attempt, clinics, origin, selected, picking, i18n.language, onSelect, t]);

  return (
    <div className={picking ? "atlas-surface picking" : "atlas-surface"}>
      <div ref={node} className="atlas-tilemap" aria-label={t("atlas.label")} role="region" />
      <div className="atlas-controls">
        <button type="button" aria-label={t("atlas.fit")} title={t("atlas.fit")} onClick={() => frame(false)}>
          <Icon name="frame" />
        </button>
        <button type="button" aria-label={t("atlas.plus")} onClick={() => instance.current?.zoomIn()}><Icon name="plus" /></button>
        <button type="button" aria-label={t("atlas.minus")} onClick={() => instance.current?.zoomOut()}><Icon name="minus" /></button>
      </div>
      {picking && <>
        <span className="atlas-crosshair"><Icon name="locate" /></span>
        <button className="btn atlas-pick" onClick={() => {
          const p = instance.current!.getCenter();
          onPick({ lat: p.lat, lon: p.lng });
        }}>{t("atlas.useCenter")}</button>
      </>}
      {tileError && (
        <div className="atlas-load-error" role="status">
          {t("atlas.offline")}
          <button className="linklike" onClick={() => { setTileError(false); setAttempt(a => a + 1); }}>
            {t("common.retry")}
          </button>
        </div>
      )}
    </div>
  );
}
