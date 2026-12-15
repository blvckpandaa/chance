import { act, fireEvent, screen, within } from "@testing-library/react";
import { mockFetch, renderAt } from "../../test/utils";
import ClinicHome, { AdminHome, StatsPanel } from "./ClinicHome";

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

test("stats panel shows the three key numbers", async () => {
  mockFetch(() => ({
    body: {
      examinations: 120,
      patients_examined: 95,
      patients_total: 300,
      risk_assessed: 200,
      risk_levels: { low: 150, medium: 30, high: 16, refer: 4 },
      high_risk_share: 8.0,
      followup_referred: 10,
      followup_completed: 7,
      followup_completed_share: 70.0,
      reports: 110,
      birads: { "1": 80 },
      ai_agreement_share: 85.5,
    },
  }));
  renderAt(<StatsPanel />);
  expect(await screen.findByText("120")).toBeInTheDocument();
  expect(screen.getByText("8%")).toBeInTheDocument();
  expect(screen.getByText("70%")).toBeInTheDocument();
  expect(screen.getByText("7 из 10 направленных")).toBeInTheDocument();
});

const stats = { risk_levels: {}, examinations: 0 };
const doctor = {
  id: 27, full_name: "Доктор Лола", phone: "+998900000003", login: "doctor-27",
  is_active: true, specialty: "маммолог", clinic_code: "ABC123",
};
const admin = { id: 88, phone: "+998900000002", login: "admin-88" };
const credentials = { clinic_code: doctor.clinic_code, login: doctor.login, password: "only-visible-once" };
const clinics = [
  { id: 3, name: "Клиника А", code: doctor.clinic_code, doctors_count: 0, admins: [admin] },
  { id: 4, name: "Клиника Б", code: "BCD234", doctors_count: 0, admins: [] },
];

test("doctor credentials are shown only on creation or confirmed reset", async () => {
  let created = false;
  const fetch = mockFetch((url, init) => {
    if (url.includes("stats")) return { body: stats };
    if (url.endsWith("/reset-password/")) {
      return { body: { credentials: { ...credentials, password: "different-password" } } };
    }
    if (init?.method === "POST") {
      created = true;
      return { body: { ...doctor, credentials } };
    }
    return { body: created ? [doctor] : [] };
  });
  renderAt(<ClinicHome />, "/clinic");
  fireEvent.change(screen.getByLabelText("ФИО"), { target: { value: doctor.full_name } });
  fireEvent.change(screen.getByLabelText("Контактный номер сотрудника"), { target: { value: doctor.phone } });
  fireEvent.click(screen.getByRole("button", { name: "Добавить" }));

  const issued = await screen.findByRole("group", { name: "Данные для входа" });
  expect(issued).toHaveFocus();
  expect(within(issued).getByText(credentials.password)).toBeVisible();
  expect(within(issued).getByText(doctor.clinic_code)).toBeVisible();
  expect(within(issued).getByText(doctor.login)).toBeVisible();
  fireEvent.click(within(issued).getByRole("button", { name: "Скрыть данные" }));
  expect(screen.queryByText(credentials.password)).toBeNull();
  expect(await screen.findByText(doctor.login)).toBeVisible();
  expect(screen.getByText(doctor.clinic_code)).toBeVisible();

  const reset = screen.getByRole("button", { name: "Сбросить пароль" });
  const confirm = vi.spyOn(window, "confirm").mockReturnValue(false);
  fireEvent.click(reset);
  expect(confirm).toHaveBeenCalledWith(expect.stringContaining(doctor.login));
  expect(fetch.mock.calls.some(([url]) => String(url).includes("reset-password"))).toBe(false);
  confirm.mockReturnValue(true);
  fireEvent.click(reset);
  expect(await screen.findByText("different-password")).toBeVisible();
  expect(fetch).toHaveBeenCalledWith("/api/clinic/doctors/27/reset-password/", expect.objectContaining({ method: "POST" }));
});

test("clinic selection scopes administrator credentials and never restores a dismissed password", async () => {
  const fetch = mockFetch((url, init) => {
    if (init?.method === "POST") {
      return { body: { credentials: { ...credentials, login: admin.login } } };
    }
    if (url.includes("stats")) return { body: stats };
    return { body: url.includes("/doctors/") ? [] : clinics };
  });
  renderAt(<AdminHome />, "/admin");
  fireEvent.click(await screen.findByRole("button", { name: /Клиника А/ }));
  expect(screen.getByText(admin.login)).toBeVisible();
  vi.spyOn(window, "confirm").mockReturnValue(true);
  fireEvent.click(screen.getByRole("button", { name: "Сбросить пароль" }));
  expect(await screen.findByText(credentials.password)).toBeVisible();
  expect(fetch).toHaveBeenCalledWith(
    "/api/admin/clinics/3/admins/88/reset-password/", expect.objectContaining({ method: "POST" }),
  );
  fireEvent.click(screen.getByRole("button", { name: /Клиника Б/ }));
  expect(screen.queryByText(admin.login)).toBeNull();
  expect(screen.queryByText(credentials.password)).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: /Клиника А/ }));
  expect(screen.queryByText(credentials.password)).toBeNull();

  const form = screen.getByRole("heading", { name: "Назначить администратора клиники" }).closest("form")!;
  fireEvent.change(within(form).getByRole("textbox"), { target: { value: admin.phone } });
  fireEvent.click(within(form).getByRole("button", { name: "Добавить" }));
  expect(await screen.findByText(credentials.password)).toBeVisible();
  expect(fetch).toHaveBeenCalledWith("/api/admin/clinics/3/admins/", expect.objectContaining({
    method: "POST", body: JSON.stringify({ phone: admin.phone }),
  }));
});

test("a late password response cannot leak into a newly selected clinic", async () => {
  let finish!: (response: Response) => void;
  const pending = new Promise<Response>((resolve) => { finish = resolve; });
  vi.stubGlobal("fetch", async (url: string) => {
    if (url.includes("reset-password")) return pending;
    if (url.includes("stats")) return Response.json(stats);
    return Response.json(url.includes("/doctors/") ? [] : clinics);
  });
  vi.spyOn(window, "confirm").mockReturnValue(true);
  renderAt(<AdminHome />, "/admin");
  fireEvent.click(await screen.findByRole("button", { name: /Клиника А/ }));
  fireEvent.click(screen.getByRole("button", { name: "Сбросить пароль" }));
  fireEvent.click(screen.getByRole("button", { name: /Клиника Б/ }));
  await act(async () => finish(Response.json({ credentials })));
  expect(screen.queryByText(credentials.password)).toBeNull();
  expect(screen.queryByText(admin.login)).toBeNull();
});
