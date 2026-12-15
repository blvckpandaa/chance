import { distanceKm, rankClinics, requestPosition, type Listing } from "./clinicMap";

const origin = { lat: 41.31, lon: 69.32 };
const example: Listing = {
  region: "TK", name: "Example", service: "mammography",
  city: "Ташкент", city_uz: "Toshkent", address: "Улица, 1", address_uz: "Ko‘cha, 1",
  phone: "+998901234567", source: "https://example.org/", doctors: [],
};

afterEach(() => {
  sessionStorage.clear();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

test("straight-line distances in kilometres sort nearby clinics without mutating directory order", () => {
  expect(distanceKm(origin, origin)).toBe(0);
  expect(distanceKm(origin, { ...origin, lat: 42.31 })).toBeCloseTo(111.195, 2);
  const clinics: Listing[] = [example, ...[70.3, 69.321, 69.45].map(lon => ({
    ...example, location: { ...origin, lon, source: example.source, precision: "clinic" as const },
  }))];
  expect(rankClinics(clinics, origin).map(item => item.clinic)).toEqual([
    clinics[2], clinics[3], clinics[1], clinics[0],
  ]);
  expect(rankClinics(clinics, null).map(item => item.clinic)).toEqual(clinics);
});

test("the website asks the browser for a single position", async () => {
  const getCurrentPosition = vi.fn(ok => ok({ coords: { latitude: 41.31, longitude: 69.32 } }));
  vi.stubGlobal("navigator", { geolocation: { getCurrentPosition } });
  expect(await requestPosition(new AbortController().signal)).toEqual(origin);
  expect(getCurrentPosition).toHaveBeenCalledTimes(1);
});

test.each([true, false])("Mini App uses native permission and respects its outcome (%s)", async allowed => {
  sessionStorage.setItem("chance.mini", "1");
  const getCurrentPosition = vi.fn();
  vi.stubGlobal("navigator", { geolocation: { getCurrentPosition } });
  const init = vi.fn(cb => cb());
  const getLocation = vi.fn(cb => cb(allowed ? { latitude: 41.31, longitude: 69.32 } : null));
  vi.stubGlobal("Telegram", { WebApp: {
    isVersionAtLeast: () => true,
    LocationManager: { init, getLocation, isInited: false, isLocationAvailable: true },
  } });
  const result = requestPosition(new AbortController().signal);
  if (allowed) await expect(result).resolves.toEqual(origin);
  else await expect(result).rejects.toThrow();
  expect(init).toHaveBeenCalledTimes(1);
  expect(getLocation).toHaveBeenCalledTimes(1);
  expect(getCurrentPosition).not.toHaveBeenCalled();
});

test("a late Telegram initialization cannot request location after the user left", async () => {
  sessionStorage.setItem("chance.mini", "1");
  const getLocation = vi.fn();
  let ready!: () => void;
  vi.stubGlobal("Telegram", { WebApp: {
    isVersionAtLeast: () => true,
    LocationManager: { init: (cb: () => void) => { ready = cb; }, getLocation, isLocationAvailable: true },
  } });
  const controller = new AbortController();
  const result = requestPosition(controller.signal);
  controller.abort();
  ready();
  await expect(result).rejects.toThrow();
  expect(getLocation).not.toHaveBeenCalled();
});
