import { fireEvent, screen, waitFor } from "@testing-library/react";
import Schedule from "./Schedule";
import { renderAt, mockFetch } from "../../test/utils";

const slot = {
  id: 2, clinic: 1, starts_at: "2027-03-17T10:00:00", duration_minutes: 30,
  status: "booked", patient_name: "Малика Юсупова", patient_phone: "+998900000002",
};
const free = { ...slot, id: 1, starts_at: "2027-03-17T09:00:00", status: "free", patient_name: "", patient_phone: null };
const slots = [free, slot, { ...free, id: 3, starts_at: "2027-03-18T11:00:00" }];

beforeEach(() => {
  vi.setSystemTime(new Date("2027-03-16T12:00:00Z"));
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

test("the selected day scopes available slots and pending visits", async () => {
  mockFetch(() => ({ body: slots }));
  renderAt(<Schedule />);
  expect(await screen.findByRole("heading", { name: slot.patient_name })).toBeVisible();
  fireEvent.click(screen.getByRole("button", { name: /Свободно 1/ }));
  expect(screen.queryByText(slot.patient_name)).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: /Следующий день/ }));
  expect(screen.getByRole("combobox", { name: "Дата" })).toHaveValue("2027-03-18");
  expect(screen.getByRole("button", { name: /11:00 Свободное время/ })).toBeVisible();
  fireEvent.click(screen.getByRole("button", { name: /Подтвердить 0/ }));
  expect(screen.getByText(/нет записей с таким статусом/)).toBeVisible();
  fireEvent.click(screen.getByRole("button", { name: /Предыдущий день/ }));
  expect(screen.getByRole("heading", { name: slot.patient_name })).toBeVisible();
});

test("confirming is explicit, keeps the selected patient and uses the updated slot", async () => {
  const fetch = mockFetch((url) => ({ body: url.endsWith("/confirm/") ? { ...slot, status: "confirmed" } : slots }));
  renderAt(<Schedule />);
  const confirm = await screen.findByRole("button", { name: "Подтвердить запись" });
  vi.spyOn(window, "confirm").mockReturnValue(false);
  fireEvent.click(screen.getByText("Отменить запись"));
  expect(fetch).toHaveBeenCalledTimes(1);
  fireEvent.click(confirm);
  await waitFor(() => expect(screen.getByText("Статус записи обновлён")).toBeVisible());
  expect(fetch.mock.calls[1][0]).toBe("/api/doctor/appointments/2/confirm/");
  expect(fetch.mock.calls[1][1]?.method).toBe("POST");
  expect(screen.getByRole("heading", { name: slot.patient_name })).toBeVisible();
  expect(screen.getByRole("button", { name: "Приём состоялся" })).toBeVisible();
  expect(screen.queryByText("Подтвердить запись")).toBeNull();
});

test("a failed schedule can be retried without masquerading as an empty day", async () => {
  let failed = true;
  mockFetch(() => failed ? { status: 503 } : { body: slots });
  renderAt(<Schedule />);
  expect(await screen.findByRole("alert")).toBeVisible();
  expect(screen.queryByText(/Свободного времени пока нет/)).toBeNull();
  failed = false;
  fireEvent.click(screen.getByText("Повторить"));
  expect(await screen.findByRole("heading", { name: slot.patient_name })).toBeVisible();
});
