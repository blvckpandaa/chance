import { miniApp } from "./api";

export interface Point {
  lat: number;
  lon: number;
}

export interface Listing {
  region: string;
  name: string;
  name_uz?: string;
  city: string;
  address: string;
  city_uz: string;
  address_uz: string;
  phone: string;
  service: string;
  confirmOperating?: boolean;
  source: string;
  doctors: { name: string; specialty: string; source: string }[];
  location?: Point & { source: string; precision: "clinic" | "address" };
}

export function localName(c: Listing, lang: string) {
  return lang === "uz" && c.name_uz ? c.name_uz : c.name;
}

export function distanceKm(a: Point, b: Point) {
  const rad = Math.PI / 180;
  const d = Math.sin((a.lat - b.lat) * rad / 2) ** 2 +
    Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin((a.lon - b.lon) * rad / 2) ** 2;
  return 12742 * Math.asin(Math.min(1, Math.sqrt(d)));
}

export function rankClinics(list: Listing[], origin: Point | null) {
  const results = list.map(clinic => ({
    clinic,
    distance: origin && clinic.location ? distanceKm(origin, clinic.location) : null,
  }));
  return origin ? results.sort((a, b) => (a.distance ?? Infinity) - (b.distance ?? Infinity)) : results;
}

export function formatKm(km: number, lang: string) {
  if (km < 0.1) return "< 100 " + (lang === "uz" ? "m" : "м");
  return new Intl.NumberFormat(lang, {
    style: "unit", unit: "kilometer", maximumFractionDigits: km < 10 ? 1 : 0,
  }).format(km);
}

// Called only from a tap. Telegram can prompt through its native bridge even when
// the WebView doesn't offer browser geolocation. A refusal must never prompt twice.
export function requestPosition(signal: AbortSignal): Promise<Point> {
  return new Promise((resolve, reject) => {
    let done = false;
    const stop = (point?: Point) => {
      if (done) return;
      done = true;
      clearTimeout(timeout);
      signal.removeEventListener("abort", cancel);
      if (point && Math.abs(point.lat) <= 90 && Math.abs(point.lon) <= 180) resolve(point);
      else reject(new Error("Position unavailable"));
    };
    const cancel = () => stop();
    const timeout = window.setTimeout(cancel, 16000);
    if (signal.aborted) return cancel();
    signal.addEventListener("abort", cancel);
    try {
      const app = miniApp() ? window.Telegram?.WebApp : undefined;
      const manager = app?.isVersionAtLeast("8.0") ? app.LocationManager : undefined;
      if (manager) {
        const locate = () => {
          if (done || !manager.isLocationAvailable) return cancel();
          try {
            manager.getLocation(data => stop(data ? { lat: data.latitude, lon: data.longitude } : undefined));
          } catch { cancel(); }
        };
        if (manager.isInited) locate();
        else manager.init(locate);
      } else if (navigator.geolocation) {
        navigator.geolocation.getCurrentPosition(
          ({ coords }) => stop({ lat: coords.latitude, lon: coords.longitude }),
          cancel, { maximumAge: 60000, timeout: 12000 },
        );
      } else cancel();
    } catch { cancel(); }
  });
}
