import { fireEvent, screen, waitFor } from "@testing-library/react";
import { mockFetch, renderAt } from "../../test/utils";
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

test("patient picks a clinic, a time, confirms and sees the booking", async () => {
  let mine: unknown[] = [];
  const fetchMock = mockFetch((url, init) => {
    if (url.endsWith("/clinics/"))
      return {
        body: [
          { id: 1, name: "Клиника А", city: "", address: "" },
          { id: 2, name: "Клиника Б", city: "", address: "" },
        ],
      };
    if (url.includes("/slots/?clinic=1")) return { body: [slot] };
    if (url.endsWith("/me/appointments/") && init?.method === "POST") {
      mine = [{ ...slot, status: "booked" }];
      return { status: 201, body: mine[0] };
    }
    if (url.endsWith("/me/appointments/")) return { body: mine };
    return { body: {} };
  });
  renderAt(<AppointmentsCard />);
  await screen.findByRole("option", { name: "Клиника Б" });
  fireEvent.change(screen.getByLabelText("Клиника"), { target: { value: "1" } });
  // picking a time does not book yet: the patient confirms first
  fireEvent.click(await screen.findByText("Др. Юсупова"));
  expect(fetchMock.mock.calls.some(([, i]) => i?.method === "POST")).toBe(false);
  fireEvent.click(screen.getByRole("button", { name: "Записаться" }));
  expect(await screen.findByText("ждёт подтверждения клиники")).toBeInTheDocument();
  await waitFor(() =>
    expect(
      fetchMock.mock.calls.some(([u, i]) => String(u).endsWith("/me/appointments/") && i?.method === "POST"),
    ).toBe(true),
  );
});
