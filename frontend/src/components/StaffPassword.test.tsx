import { fireEvent, screen, within } from "@testing-library/react";
import { tokens } from "../lib/api";
import { mockFetch, renderAt } from "../test/utils";
import { AccountMenu } from "./Account";

// jsdom has HTMLDialogElement but does not implement the browser's modal methods.
beforeAll(() => {
  HTMLDialogElement.prototype.showModal = function () { this.open = true; };
  HTMLDialogElement.prototype.close = function () { this.open = false; };
});

beforeEach(() => tokens.start("previous-access", "previous-refresh"));
afterEach(() => {
  tokens.clear();
  vi.unstubAllGlobals();
});

const staff = { id: 2, role: "doctor", language: "ru", phone: "+998900000003", profile: null };
const current = "previous-example";
const next = "new-strong-example";

async function openForm() {
  await screen.findByText(staff.phone);
  fireEvent.click(screen.getByRole("button", { name: "Меню профиля" }));
  fireEvent.click(await screen.findByRole("button", { name: "Сменить пароль" }));
  return within(screen.getByRole("dialog", { name: "Сменить пароль" }));
}

function submit(value: string) {
  fireEvent.change(screen.getByLabelText("Текущий пароль"), { target: { value: current } });
  fireEvent.change(screen.getByLabelText("Новый пароль"), { target: { value } });
  fireEvent.click(screen.getByRole("button", { name: "Сохранить" }));
}

test("staff change their password in place and receive both new tokens", async () => {
  const fetch = mockFetch((url) => url.endsWith("/me/") ? { body: staff } : {
    body: { user: staff, access: "next-access", refresh: "next-refresh" },
  });
  renderAt(<AccountMenu />);
  const form = await openForm();
  expect(form.getByLabelText("Текущий пароль")).toHaveAttribute("type", "password");
  submit(next);
  expect(await form.findByRole("status")).toHaveTextContent("Пароль изменён");
  expect(fetch).toHaveBeenCalledWith("/api/auth/staff/password/", expect.objectContaining({
    method: "POST", body: JSON.stringify({ current_password: current, new_password: next }),
    headers: expect.objectContaining({ Authorization: "Bearer previous-access" }),
  }));
  expect(tokens.access).toBe("next-access");
  expect(tokens.refresh).toBe("next-refresh");
  expect(form.queryByLabelText("Новый пароль")).toBeNull();
  fireEvent.click(form.getByText("Закрыть"));
  expect(screen.queryByRole("dialog")).toBeNull();
});

test("weak or repeated passwords are not submitted, and dismissing clears both fields", async () => {
  const fetch = mockFetch(() => ({ body: staff }));
  renderAt(<AccountMenu />);
  const form = await openForm();
  for (const weak of [current, "123456789012", "short"]) {
    submit(weak);
    expect(form.getByRole("alert")).toHaveTextContent("12");
  }
  expect(fetch).toHaveBeenCalledTimes(1);
  fireEvent.click(form.getByText("Отмена"));
  const reopened = await openForm();
  expect(reopened.getByLabelText("Текущий пароль")).toHaveValue("");
  expect(reopened.getByLabelText("Новый пароль")).toHaveValue("");
  expect(reopened.queryByRole("alert")).toBeNull();
  fireEvent(screen.getByRole("dialog"), new Event("cancel", { cancelable: true }));
  expect(screen.queryByRole("dialog")).toBeNull();
});

test.each([
  [400, "wrong_password", "Неверный текущий пароль"],
  [400, "weak_password", "Выберите другой пароль"],
  [429, "throttled", "Слишком много попыток"],
] as const)("password error %s %s keeps the existing session", async (status, detail, message) => {
  mockFetch((url) => url.endsWith("/me/") ? { body: staff } : { status, body: { detail } });
  renderAt(<AccountMenu />);
  const form = await openForm();
  submit(next);
  expect(await form.findByRole("alert")).toHaveTextContent(message);
  expect(tokens.access).toBe("previous-access");
  expect(tokens.refresh).toBe("previous-refresh");
});

test("patients have no password action", async () => {
  mockFetch(() => ({ body: { ...staff, role: "patient" } }));
  renderAt(<AccountMenu />);
  await screen.findByText(staff.phone);
  fireEvent.click(screen.getByRole("button", { name: "Меню профиля" }));
  expect(await screen.findByRole("link", { name: "Профиль" })).toBeVisible();
  expect(screen.queryByText("Сменить пароль")).toBeNull();
});
