import { fireEvent, screen, waitFor } from "@testing-library/react";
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
  vi.unstubAllGlobals();
});

test("home page renders in Russian by default and links to login", () => {
  renderAt(<App />);
  expect(screen.getByRole("link", { name: "chance" })).toBeInTheDocument();
  expect(screen.getByRole("heading", {
    level: 1, name: "Узнайте свой риск рака груди и не пропустите маммографию",
  })).toBeInTheDocument();
  expect(screen.getByRole("link", { name: "Пройти оценку риска" })).toHaveAttribute(
    "href",
    "/login",
  );
});

test("protected page redirects anonymous user to login", () => {
  renderAt(<App />, "/doctor");
  expect(screen.getByRole("heading", { name: "Вход" })).toBeInTheDocument();
});

test("phone + SMS code login opens the patient cabinet", async () => {
  const fetchMock = mockFetch((url) => {
    if (url.endsWith("/auth/otp/request/")) return { body: { sent: true } };
    if (url.endsWith("/auth/otp/verify/"))
      return { body: { access: "a", refresh: "r", user: patient } };
    if (url.endsWith("/me/")) return { body: patient };
    return { status: 404 };
  });
  renderAt(<App />, "/login");
  fireEvent.change(screen.getByLabelText("Номер телефона"), {
    target: { value: "+998901234567" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Получить код" }));
  const codeInput = await screen.findByLabelText("Код из SMS");
  fireEvent.change(codeInput, { target: { value: "123456" } });
  fireEvent.click(screen.getByRole("button", { name: "Войти" }));
  await waitFor(() =>
    expect(screen.getByRole("heading", { name: "Мой кабинет" })).toBeInTheDocument(),
  );
  expect(localStorage.getItem("access")).toBe("a");
  const verifyCall = fetchMock.mock.calls.find(([u]) => String(u).endsWith("/otp/verify/"));
  expect(JSON.parse(String(verifyCall?.[1]?.body))).toMatchObject({ code: "123456" });
});

test("doctor cannot open the patient cabinet", async () => {
  localStorage.setItem("access", "a");
  mockFetch(() => ({ body: { ...patient, role: "doctor", profile: null } }));
  renderAt(<App />, "/patient");
  await waitFor(() =>
    expect(screen.getByRole("link", { name: "Открыть кабинет" })).toHaveAttribute("href", "/doctor"),
  );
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
  fireEvent.click(screen.getByRole("button", { name: "Выйти" }));
  expect(Object.keys(sessionStorage)).toEqual(["other"]);
  sessionStorage.clear();
});

test("switching the cabinet language persists it for reminders and updates html", async () => {
  localStorage.setItem("access", "a");
  const calls = mockFetch(() => ({ body: patient }));
  const view = renderAt(<App />);
  await screen.findByText("Открыть кабинет");
  fireEvent.click(screen.getByText("UZ"));
  await waitFor(() => expect(document.documentElement.lang).toBe("uz"));
  expect(calls.mock.calls.some(([url, init]) => url === "/api/me/" && init?.method === "PATCH" &&
    init.body === JSON.stringify({language: "uz"}))).toBe(true);
  expect(localStorage.getItem("lang")).toBe("uz");
  view.unmount();
  setLang("ru");
});
