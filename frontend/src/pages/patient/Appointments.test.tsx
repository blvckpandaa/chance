import { fireEvent, screen, waitFor } from "@testing-library/react";
import { mockFetch, renderAt } from "../../test/utils";
import { ResultItem, type MyMammogram } from "./MyResults";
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


test("a preferred region comes first but cannot override an out-of-region referral", async () => {
  localStorage.setItem("access", "active");
  mockFetch(url => {
    if (url.endsWith("/me/")) return { body: { id: 1, role: "patient", profile: { region: "TK" } } };
    if (url.endsWith("/clinics/")) return { body: [
      { id: 1, name: "Направление", region: "BU" },
      { id: 2, name: "Местная", region: "TK" },
      { id: 3, name: "Без региона", region: "" },
    ] };
    if (url.includes("/slots/?clinic=1")) return { body: [slot] };
    return { body: [] };
  });
  const referral: MyMammogram = {
    id: 8, clinic: 1, followup_open: true, study_date: "2026-01-01", laterality: "L", view: "CC",
    report: { birads: 4, text: "", needs_followup: true, doctor_name: "" },
  };
  renderAt(<AppointmentsCard referrals={[referral]} selectedId={8} />);
  await screen.findByText("Др. Юсупова");
  expect(screen.getAllByRole("option").slice(1).map(e => e.textContent)).toEqual([
    "Местная", "Направление", "Без региона",
  ]);
  expect(screen.getByLabelText("Клиника")).toHaveValue("1");
  expect(screen.getByRole("checkbox")).toBeChecked();
});

test("only an explicitly linked booking is displayed on a referral", () => {
  const m: MyMammogram = {
    id: 8, clinic: 1, followup_open: true, study_date: "2026-01-01", laterality: "L", view: "CC",
    report: { birads: 4, text: "", needs_followup: true, doctor_name: "" },
  };
  const visit = { ...slot, clinic: 1, status: "confirmed" };
  const first = renderAt(<ResultItem m={m} visit={visit} />);
  expect(screen.queryByText(/Вы уже записаны/)).not.toBeInTheDocument();
  expect(screen.getByText(/Врач рекомендует дообследование/)).toBeVisible();
  first.unmount();
  renderAt(<ResultItem m={m} visit={{ ...visit, followup: 8 }} />);
  expect(screen.getByText(/Вы уже записаны/)).toBeVisible();
});
