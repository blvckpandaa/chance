import { fireEvent, screen, waitFor } from "@testing-library/react";
import App from "../App";
import { setLang } from "../lib/i18n";
import { mockFetch, renderAt } from "../test/utils";

const launch = "/telegram#tgWebAppData=opaque&tgWebAppVersion=8.0";
const signed = {
  access: "access-token", refresh: "refresh-token",
  user: { id: 99, role: "patient", language: "ru", profile: { consent_given: false } },
};

beforeEach(() => {
  localStorage.clear();
  setLang("ru");
});
afterEach(() => {
  vi.unstubAllGlobals();
  delete window.Telegram;
});

test("web login replaces a staff session with a patient session and opens the selected results", async () => {
  localStorage.setItem("access", "previous-staff-token");
  const start = { ticket: "secret", expires_in: 300, url: "https://t.me/test_bot?start=web_example" };
  const fetch = mockFetch((url) => {
    if (url.endsWith("/me/")) return { body: { ...signed.user, role: "superadmin" } };
    if (url.endsWith("/auth/methods/")) return { body: { sms: false, telegram: true } };
    if (url.endsWith("/start/")) return { body: start };
    if (url.endsWith("/verify/")) return { body: signed };
    return { body: [] };
  });
  renderAt(<App />, "/login?start=results");
  const link = await screen.findByRole("link", { name: /Войти через Telegram/ });
  expect(screen.getByRole("heading", { name: "Вход для пациенток" })).toBeVisible();
  expect(screen.getByRole("link", { name: "Вход для клиник" })).toHaveAttribute("href", "/staff/login");
  expect(link).toHaveAttribute("href", start.url);
  expect(screen.queryByLabelText("Номер телефона")).toBeNull();
  fireEvent.click(link);
  fireEvent.change(screen.getByLabelText("Код из Telegram"), { target: { value: "123456" } });
  fireEvent.click(screen.getByRole("button", { name: "Войти" }));
  expect(await screen.findByRole("heading", { name: "Мои результаты маммографии" })).toBeVisible();
  const call = fetch.mock.calls.find(([url]) => String(url).endsWith("/verify/"));
  expect(localStorage.getItem("access")).toBe("access-token");
  expect(call?.[1]?.headers).not.toHaveProperty("Authorization");
  expect(JSON.parse(String(call?.[1]?.body))).toEqual({ ticket: "secret", code: "123456" });
});

test("Mini App requires consent to share a contact for the first login", async () => {
  const requestContact = vi.fn((callback: (shared: boolean) => void) => callback(false));
  window.Telegram = { WebApp: {
    ready: vi.fn(), expand: vi.fn(), initData: "opaque", isVersionAtLeast: () => true, requestContact,
  }};
  const fetch = mockFetch(url => {
    if (url.endsWith("/start/")) return { body: { ticket: "mini", expires_in: 300 } };
    if (url.endsWith("/verify/")) return { body: signed };
    return { body: [] };
  });
  renderAt(<App />, launch);
  const share = await screen.findByRole("button", { name: /Поделиться номером/ });
  expect(screen.getByRole("heading", { name: "Вход для пациенток" })).toBeVisible();
  expect(screen.queryByText("Вход для клиник")).toBeNull();
  expect(screen.queryByLabelText("Код клиники")).toBeNull();
  expect(JSON.parse(String(fetch.mock.calls[0][1]?.body))).toMatchObject({ init_data: "opaque" });
  fireEvent.click(share);
  expect(await screen.findByRole("alert")).toHaveTextContent("подтвердить номер");
  expect(localStorage.getItem("access")).toBeNull();
  requestContact.mockImplementationOnce(callback => callback(true));
  fireEvent.click(share);
  await waitFor(() => expect(localStorage.getItem("access")).toBe("access-token"));
});

test("a Mini App launch refuses a staff session even when the phone was previously used for administration", async () => {
  window.Telegram = { WebApp: {
    ready: vi.fn(), expand: vi.fn(), initData: "opaque", isVersionAtLeast: () => true, requestContact: vi.fn(),
  }};
  const fetch = mockFetch(() => ({ body: { ...signed, user: { ...signed.user, role: "superadmin" } } }));
  renderAt(<App />, launch);
  expect(await screen.findByRole("alert")).toBeVisible();
  expect(localStorage.getItem("access")).toBeNull();
  expect(fetch).toHaveBeenCalledTimes(1);
  expect(screen.queryByText("Все клиники")).toBeNull();
});

test("an invalid launch never falls back to a website session", async () => {
  window.Telegram = { WebApp: {
    ready: vi.fn(), expand: vi.fn(), initData: "expired",
    isVersionAtLeast: () => true, requestContact: vi.fn(),
  }};
  mockFetch(() => ({ status: 403, body: { detail: "invalid_launch" } }));
  renderAt(<App />, launch);
  expect(await screen.findByRole("alert")).toHaveTextContent("откройте его заново");
  expect(localStorage.getItem("access")).toBeNull();
});
