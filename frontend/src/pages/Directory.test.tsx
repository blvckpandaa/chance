import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import App from "../App";
import { mockFetch, renderAt } from "../test/utils";
import { setLang } from "../lib/i18n";

const patient = { id: 9, role: "patient", profile: { region: "TO" }, language: "ru" };
const example = {
  region: "TO", name: "Example", service: "breast_ultrasound",
  city: "Чирчик", city_uz: "Chirchiq", address: "Улица, 1", address_uz: "Ko‘cha, 1",
  phone: "+998901234567", source: "https://example.org/clinic",
  doctors: [{ name: "Фамилия Имя", specialty: "sonographer", source: "https://example.org/doctor" }],
};
const listings = [
  example,
  { ...example, region: "TK", name: "Center", city: "Ташкент", city_uz: "Toshkent", service: "mammography", doctors: [] },
];

beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
  vi.unstubAllGlobals();
  setLang("ru");
});

test("the public directory filters locally and links to the clinic and doctor's sources", async () => {
  const fetch = mockFetch(() => ({ body: listings }));
  renderAt(<App />, "/clinics");
  expect(await screen.findAllByRole("article")).toHaveLength(2);
  const search = screen.getByRole("searchbox");
  fireEvent.change(search, { target: { value: "фами" } });
  const card = within(screen.getByRole("article"));
  expect(card.getByRole("heading", { name: example.name })).toBeVisible();
  expect(card.getByRole("link", { name: /Позвонить/ })).toHaveAttribute("href", "tel:" + example.phone);
  expect(card.getByRole("link", { name: /Фамилия/ })).toHaveAttribute("href", example.doctors[0].source);
  expect(card.getByRole("link", { name: "Источник" })).toHaveAttribute("href", example.source);
  fireEvent.change(search, { target: { value: "familiya" } });
  expect(screen.getByText("Фамилия Имя")).toBeVisible();
  fireEvent.change(screen.getByLabelText("Направление"), { target: { value: "mammography" } });
  expect(screen.getByText("По этим условиям ничего не найдено.")).toBeVisible();
  fireEvent.click(screen.getByText("Сбросить фильтры"));
  fireEvent.change(search, { target: { value: "chirchiq" } });
  expect(screen.getAllByRole("article")).toHaveLength(1);
  expect(fetch).toHaveBeenCalledTimes(1);
  expect(fetch.mock.calls[0][0]).toBe("/api/clinics/directory/");
});

test("a patient without consent can look up her region from visits, distinct from Tashkent city", async () => {
  localStorage.setItem("access", "active");
  const fetch = mockFetch(url => {
    if (url.endsWith("/me/")) return { body: patient };
    if (url.endsWith("/directory/")) return { body: listings };
    return { body: [] };
  });
  renderAt(<App />, "/patient/visits");
  fireEvent.click(await screen.findByRole("link", { name: /Клиники и врачи/ }));
  expect(await screen.findByText("Example")).toBeVisible();
  expect(screen.queryByText("Center")).toBeNull();
  fireEvent.change(screen.getByLabelText("Регион"), { target: { value: "TK" } });
  expect(screen.getByText("Center")).toBeVisible();
  expect(screen.queryByText("Example")).toBeNull();
  const calls = fetch.mock.calls.filter(([url]) => String(url).endsWith("/directory/"));
  expect(calls[0][1]?.headers).not.toHaveProperty("Authorization");
  expect(fetch.mock.calls.some(([, init]) => init?.method !== "GET")).toBe(false);
});

test("the patient can save a region explicitly in her own profile", async () => {
  localStorage.setItem("access", "active");
  const fetch = mockFetch(url => url.endsWith("/me/") ? { body: patient } : { body: {} });
  renderAt(<App />, "/patient/profile");
  const region = await screen.findByLabelText("Регион (по желанию)");
  expect(region).toHaveValue("TO");
  fireEvent.change(region, { target: { value: "BU" } });
  fireEvent.click(screen.getByRole("button", { name: "Сохранить" }));
  await waitFor(() => expect(fetch).toHaveBeenCalledWith("/api/me/profile/", expect.objectContaining({
    method: "PATCH", body: expect.stringContaining('"region":"BU"'),
  })));
});

test("directory recovers from a failed request and honours a direct regional link", async () => {
  let failed = true;
  mockFetch(() => failed ? { status: 503 } : { body: listings });
  renderAt(<App />, "/clinics?region=tk");
  expect(await screen.findByRole("alert")).toBeVisible();
  failed = false;
  fireEvent.click(screen.getByRole("button", { name: "Повторить" }));
  expect(await screen.findByText("Center")).toBeVisible();
  expect(screen.queryByText("Example")).toBeNull();
});
