import { act, fireEvent, screen, waitFor } from "@testing-library/react";
import App from "./App";
import { setLang } from "./lib/i18n";
import { mockFetch, renderAt } from "./test/utils";

const patient = {
  id: 1,
  phone: "+998901234567",
  role: "patient",
  language: "ru",
  clinic: null,
  clinic_name: null,
  profile: {
    first_name: "",
    last_name: "",
    birth_date: null,
    age: null,
    consent_given: false,
    consent_at: null,
    consent_version: "",
  },
};

beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
  vi.unstubAllGlobals();
});

test("home page renders in Russian by default and links to login", () => {
  renderAt(<App />);
  expect(screen.getByRole("link", { name: "chance" })).toBeInTheDocument();
  expect(screen.getByRole("heading", {
    level: 1, name: /С чего\s+начнём\?/,
  })).toBeInTheDocument();
  expect(screen.getByRole("link", { name: /Узнать свой риск/ })).toHaveAttribute("href", "/login?start=risk");
  expect(screen.getByRole("link", { name: /Записаться к врачу/ })).toHaveAttribute("href", "/login?start=visit");
  expect(screen.getByRole("link", { name: /Посмотреть результаты/ })).toHaveAttribute("href", "/login?start=results");
  expect(screen.getByRole("link", { name: "Вход для пациенток" })).toHaveAttribute("href", "/login");
  const links = screen.getAllByRole("link", { name: "Вход для клиник" });
  expect(links).toHaveLength(2);
  for (const link of links) expect(link).toHaveAttribute("href", "/staff/login");
});

test("protected patient pages only offer patient sign-in", async () => {
  mockFetch(() => ({ body: { sms: true, telegram: false } }));
  renderAt(<App />, "/patient");
  expect(await screen.findByLabelText("Номер телефона")).toBeVisible();
  expect(screen.getByRole("heading", { name: "Вход для пациенток" })).toBeVisible();
  expect(screen.queryByLabelText("Код клиники")).toBeNull();
  expect(screen.queryByLabelText("Пароль")).toBeNull();
});

test.each(["/doctor", "/clinic", "/admin", "/staff/login"])("%s opens staff sign-in without starting Telegram", async path => {
  const fetch = mockFetch(() => ({ status: 403 }));
  renderAt(<App />, path);
  expect(await screen.findByRole("heading", { name: "Вход для клиник" })).toBeVisible();
  expect(screen.getByLabelText("Код клиники")).toBeVisible();
  expect(screen.getByLabelText("Логин сотрудника")).toBeVisible();
  expect(screen.getByLabelText("Пароль")).toHaveAttribute("type", "password");
  expect(screen.queryByLabelText("Номер телефона")).toBeNull();
  expect(fetch).not.toHaveBeenCalled();
});

function signInStaff() {
  fireEvent.change(screen.getByLabelText("Код клиники"), { target: { value: " CL-06 " } });
  fireEvent.change(screen.getByLabelText("Логин сотрудника"), { target: { value: " employee " } });
  fireEvent.change(screen.getByLabelText("Пароль"), { target: { value: " password " } });
  fireEvent.click(screen.getByRole("button", { name: "Войти" }));
}

test.each([["doctor", "/doctor"], ["clinic_admin", "/clinic"], ["superadmin", "/admin"]])(
  "staff credentials open the %s dashboard for the server-provided role", async (role, home) => {
    const user = { ...patient, profile: null, role };
    const fetch = mockFetch(url => url === "/api/auth/staff/login/"
      ? { body: { access: "staff-access", refresh: "staff-refresh", user } }
      : { status: 404 });
    renderAt(<App />, "/staff/login");
    signInStaff();
    await waitFor(() => expect(screen.getByRole("link", { name: "chance" })).toHaveAttribute("href", home));
    expect(fetch.mock.calls[0][1]?.method).toBe("POST");
    expect(JSON.parse(String(fetch.mock.calls[0][1]?.body))).toEqual({
      clinic_code: "CL-06", login: "employee", password: " password ",
    });
    expect(localStorage.getItem("access")).toBe("staff-access");
  },
);

test.each([400, 401, 429])("staff error %i leaves any previous patient session untouched", async status => {
  localStorage.setItem("access", "patient-session");
  localStorage.setItem("refresh", "patient-refresh");
  const fetch = mockFetch(url => url.endsWith("/me/") ? { body: patient } : { status, body: { detail: "private" } });
  renderAt(<App />, "/staff/login");
  await screen.findByLabelText("Пароль");
  signInStaff();
  expect(await screen.findByRole("alert")).toHaveTextContent(status === 429
    ? "Слишком много попыток" : "Проверьте код клиники, логин и пароль");
  expect(fetch).toHaveBeenCalledTimes(2);
  expect(fetch.mock.calls[1][1]?.headers).not.toHaveProperty("Authorization");
  expect(localStorage.getItem("access")).toBe("patient-session");
});

test("switching between the forms preserves the selected patient task", async () => {
  mockFetch(() => ({ body: { sms: true, telegram: false } }));
  renderAt(<App />, "/login?start=risk");
  await screen.findByLabelText("Номер телефона");
  fireEvent.click(screen.getByRole("link", { name: "Вход для клиник" }));
  const back = await screen.findByRole("link", { name: "Вход для пациенток" });
  expect(back).toHaveAttribute("href", "/login?start=risk");
  fireEvent.click(back);
  expect(await screen.findByText("Узнать свой риск")).toBeVisible();
});

test("a late staff response cannot log in after switching to the patient form", async () => {
  let finish!: (response: Response) => void;
  const pending = new Promise<Response>(resolve => { finish = resolve; });
  vi.stubGlobal("fetch", (url: string) => url.endsWith("/auth/staff/login/")
    ? pending : Promise.resolve(Response.json({ sms: true, telegram: false })));
  renderAt(<App />, "/staff/login");
  signInStaff();
  fireEvent.click(screen.getByRole("link", { name: "Вход для пациенток" }));
  await screen.findByLabelText("Номер телефона");
  await act(async () => finish(Response.json({
    access: "staff-token", refresh: "staff-refresh", user: { ...patient, role: "superadmin" },
  })));
  expect(localStorage.getItem("access")).toBeNull();
  expect(screen.getByLabelText("Номер телефона")).toBeVisible();
});

test("staff sign-in refuses a patient token", async () => {
  mockFetch(() => ({ body: { access: "patient-token", refresh: "patient-refresh", user: patient } }));
  renderAt(<App />, "/staff/login");
  signInStaff();
  expect(await screen.findByRole("alert")).toBeVisible();
  expect(localStorage.getItem("access")).toBeNull();
});

test("phone + SMS code login opens the patient cabinet", async () => {
  const fetchMock = mockFetch((url) => {
    if (url.endsWith("/auth/otp/request/")) return { body: { sent: true } };
    if (url.endsWith("/auth/methods/")) return { body: { sms: true, telegram: false } };
    if (url.endsWith("/auth/otp/verify/"))
      return { body: { access: "a", refresh: "r", user: patient } };
    if (url.endsWith("/me/")) return { body: patient };
    return { status: 404 };
  });
  renderAt(<App />, "/login");
  fireEvent.change(await screen.findByLabelText("Номер телефона"), {
    target: { value: "+998901234567" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Получить код" }));
  const codeInput = await screen.findByLabelText("Код из SMS");
  fireEvent.change(codeInput, { target: { value: "123456" } });
  fireEvent.click(screen.getByRole("button", { name: "Войти" }));
  await waitFor(() =>
    expect(screen.getByRole("heading", { name: "Кабинет пациентки" })).toBeInTheDocument(),
  );
  expect(localStorage.getItem("access")).toBe("a");
  const verifyCall = fetchMock.mock.calls.find(([u]) => String(u).endsWith("/otp/verify/"));
  expect(JSON.parse(String(verifyCall?.[1]?.body))).toMatchObject({ code: "123456" });
});

test.each(["/patient", "/login", "/telegram"])("a saved staff session does not take over %s", async path => {
  localStorage.setItem("access", "a");
  mockFetch(url => url.endsWith("/me/")
    ? { body: { ...patient, role: "superadmin", profile: null } }
    : { body: { sms: true, telegram: false } });
  renderAt(<App />, path);
  expect(await screen.findByLabelText("Номер телефона")).toBeVisible();
  expect(screen.getByRole("heading", { name: "Вход для пациенток" })).toBeVisible();
  expect(screen.queryByLabelText("Код клиники")).toBeNull();
});

test("Mini App hides staff routes and links even after navigation", async () => {
  sessionStorage.setItem("chance.mini", "1");
  mockFetch(() => ({ body: { sms: true, telegram: false } }));
  renderAt(<App />, "/staff/login");
  expect(await screen.findByLabelText("Номер телефона")).toBeVisible();
  expect(screen.queryByText("Вход для клиник")).toBeNull();
  fireEvent.click(screen.getByRole("link", { name: "chance" }));
  expect(await screen.findByRole("heading", { name: /С чего\s+начнём\?/ })).toBeVisible();
  expect(screen.queryByText("Вход для клиник")).toBeNull();
  expect(screen.queryByText("Как войти врачу или администратору?")).toBeNull();
});

test("questionnaire drafts do not cross patient sessions and logout removes the answers", async () => {
  sessionStorage.clear();
  sessionStorage.setItem("chance.quiz.index", "3");
  sessionStorage.setItem("chance.quiz.2.index", "2");
  sessionStorage.setItem("other", "keep");
  localStorage.setItem("access", "a");
  mockFetch(() => ({ body: patient }));
  renderAt(<App />, "/patient/risk/new");
  expect(await screen.findByText("Вопрос 1 из 6")).toBeVisible();
  fireEvent.click(screen.getByLabelText("Нет"));
  fireEvent.click(screen.getByText("Далее"));
  expect(sessionStorage.getItem("chance.quiz.1.index")).toBe("1");
  fireEvent.click(screen.getByRole("button", { name: "Меню профиля" }));
  fireEvent.click(screen.getByRole("button", { name: "Выйти" }));
  expect(await screen.findByRole("heading", { name: /С чего\s+начнём\?/ })).toBeVisible();
  expect(Object.keys(sessionStorage)).toEqual(["other"]);
  sessionStorage.clear();
});

test("switching the cabinet language persists it for reminders and updates html", async () => {
  localStorage.setItem("access", "a");
  const calls = mockFetch(() => ({ body: patient }));
  const view = renderAt(<App />);
  await screen.findByText("Открыть кабинет");
  fireEvent.click(screen.getByRole("button", { name: "Til / Язык" }));
  fireEvent.click(screen.getByText("UZ"));
  await waitFor(() => expect(document.documentElement.lang).toBe("uz"));
  expect(calls.mock.calls.some(([url, init]) => url === "/api/me/" && init?.method === "PATCH" &&
    init.body === JSON.stringify({language: "uz"}))).toBe(true);
  expect(localStorage.getItem("lang")).toBe("uz");
  view.unmount();
  setLang("ru");
});

test("a visitor choosing results goes straight to reports after SMS login", async () => {
  mockFetch((url) => {
    if (url.endsWith("/auth/methods/")) return { body: { sms: true, telegram: false } };
    if (url.endsWith("/auth/otp/verify/")) return { body: { access: "a", refresh: "r", user: patient } };
    if (url.endsWith("/me/")) return { body: patient };
    if (url.endsWith("/me/mammograms/")) return { body: [] };
    return { body: {} };
  });
  renderAt(<App />);
  fireEvent.click(screen.getByRole("link", { name: /Посмотреть результаты/ }));
  fireEvent.change(await screen.findByLabelText("Номер телефона"), { target: { value: patient.phone } });
  fireEvent.click(screen.getByRole("button", { name: "Получить код" }));
  fireEvent.change(await screen.findByLabelText("Код из SMS"), { target: { value: "123456" } });
  fireEvent.click(screen.getByRole("button", { name: "Войти" }));
  expect(await screen.findByRole("heading", { name: "Мои результаты маммографии" })).toBeVisible();
});

test("the personal plan shows the actual booking state and opens the reminders page", async () => {
  localStorage.setItem("access", "a");
  const appointment = {
    id: 15, starts_at: "2099-03-17T14:00:00", clinic_name: "Демо-клиника", clinic_address: "Ташкент",
    status: "confirmed", clinic: 1, patient_phone: patient.phone,
  };
  mockFetch(url => {
    if (url.endsWith("/me/")) return { body: { ...patient, profile: { ...patient.profile,
      first_name: "Дилноза", birth_date: "1980-02-20", consent_given: true } } };
    if (url.endsWith("/me/appointments/")) return { body: [appointment] };
    if (url.endsWith("/me/screening/")) return { body: { reminders: [] } };
    return { body: [] };
  });
  renderAt(<App />, "/patient");
  expect(await screen.findByText("Визит подтверждён")).toBeVisible();
  expect(screen.getByText("Кабинет пациентки")).toBeVisible();
  expect(screen.getByText("17 марта в 14:00")).toBeVisible();
  expect(screen.getByRole("link", { name: "Посмотреть запись" })).toHaveAttribute("href", "/patient/visits");
  fireEvent.click(screen.getByRole("link", { name: "Напоминания" }));
  expect(await screen.findByRole("heading", { name: "График маммографии" })).toBeVisible();
});
