import { fireEvent, screen, waitFor } from "@testing-library/react";
import { mockFetch, renderAt } from "../testUtils";
import AppointmentsCard from "./Appointments";

const slot = {
  id: 5,
  clinic: 1,
  clinic_name: "Клиника А",
  clinic_address: "ул. Навои, 1",
  doctor_name: "Др. Юсупова",
  starts_at: "2099-01-10T04:00:00Z",
  duration_minutes: 20,
  status: "free",
  reason: "",
  patient_phone: null,
};

beforeEach(() => {
  localStorage.clear();
  vi.unstubAllGlobals();
});

test("patient picks a clinic, books a slot and sees the booking", async () => {
  let mine: unknown[] = [];
  const fetchMock = mockFetch((url, init) => {
    if (url.endsWith("/clinics/")) return { body: [{ id: 1, name: "Клиника А", city: "", address: "" }] };
    if (url.includes("/slots/?clinic=1")) return { body: [slot] };
    if (url.endsWith("/me/appointments/") && init?.method === "POST") {
      mine = [{ ...slot, status: "booked" }];
      return { status: 201, body: mine[0] };
    }
    if (url.endsWith("/me/appointments/")) return { body: mine };
    return { body: {} };
  });
  renderAt(<AppointmentsCard />);
  fireEvent.change(await screen.findByLabelText("Клиника"), { target: { value: "1" } });
  fireEvent.click(await screen.findByText("Др. Юсупова"));
  expect(await screen.findByText("ждёт подтверждения клиники")).toBeInTheDocument();
  await waitFor(() =>
    expect(
      fetchMock.mock.calls.some(([u, i]) => String(u).endsWith("/me/appointments/") && i?.method === "POST"),
    ).toBe(true),
  );
});
