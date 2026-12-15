import { fireEvent, screen, waitFor } from "@testing-library/react";
import { Route, Routes } from "react-router-dom";
import { mockFetch, renderAt } from "../../test/utils";
import { setLang } from "../../lib/i18n";
import { Questionnaire, ResultView, type Assessment } from "./Risk";

const base: Assessment = {
  id: 1,
  created_at: "2026-12-01T10:00:00Z",
  age: 45,
  level: "medium",
  refer_reason: "",
  five_year_risk: 1.2,
  lifetime_risk: 16.5,
  avg_five_year_risk: 0.9,
  avg_lifetime_risk: 12.1,
  recommendation: "annual",
  interval_months: 12,
};

beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
  vi.unstubAllGlobals();
});

test("shows numbers, level, plain-language explanation and recommendation", () => {
  renderAt(<ResultView a={base} />);
  expect(screen.getByText("средний")).toBeInTheDocument();
  // decimals the local way, with a comma
  expect(screen.getByText("1,2%")).toBeInTheDocument();
  expect(screen.getByText("16,5%")).toBeInTheDocument();
  expect(screen.getByText("В среднем").nextElementSibling).toHaveTextContent("0,9%");
  expect(screen.getByText("В 1,3 раза выше среднего для вашего возраста")).toBeInTheDocument();
  expect(screen.getByText(/примерно 12 женщин из 1000/)).toBeInTheDocument();
  expect(screen.getByText("Маммография каждый год.")).toBeInTheDocument();
});

test("the five-year comparison labels both values even above 3%", () => {
  renderAt(<ResultView a={{ ...base, level: "high", five_year_risk: 13.7, avg_five_year_risk: 1.6 }} />);
  expect(screen.getByText("У вас").nextElementSibling).toHaveTextContent("13,7%");
  expect(screen.getByText("В среднем").nextElementSibling).toHaveTextContent("1,6%");
});

test("refer result shows 'see a doctor' instead of a number", () => {
  renderAt(
    <ResultView
      a={{
        ...base,
        level: "refer",
        refer_reason: "brca",
        five_year_risk: null,
        lifetime_risk: null,
        recommendation: "see_doctor",
      }}
    />,
  );
  expect(screen.getByText("нужна консультация врача")).toBeInTheDocument();
  expect(screen.queryByText(/%$/)).not.toBeInTheDocument();
  expect(screen.getByText(/Обратитесь к врачу-маммологу или генетику/)).toBeInTheDocument();
});

test("questionnaire goes one question at a time and sends the answers", async () => {
  const fetchMock = mockFetch((url, init) => {
    if (url.endsWith("/risk/assessments/") && init?.method === "POST") return { status: 201, body: { ...base, id: 9 } };
    return { body: base };
  });
  renderAt(
    <Routes>
      <Route path="/patient/risk/new" element={<Questionnaire />} />
      <Route path="/patient/risk/:id" element={<p>result page</p>} />
    </Routes>,
    "/patient/risk/new",
  );
  const next = () => screen.getByRole("button", { name: "Далее" });
  expect(screen.getByText("Вопрос 1 из 6")).toBeInTheDocument();
  expect(screen.queryByText(/Не знаю/)).not.toBeInTheDocument();
  expect(next()).toBeDisabled();
  fireEvent.click(screen.getByLabelText("Нет"));
  fireEvent.click(next());
  expect(screen.getByLabelText("Не знаю")).toBeInTheDocument();
  expect(screen.getByText(/Отвечайте как знаете/)).toBeInTheDocument();
  fireEvent.click(screen.getByLabelText("Нет"));
  fireEvent.click(next());
  // menarche: number with a stepper
  fireEvent.click(screen.getByRole("button", { name: "Больше" }));
  fireEvent.click(next());
  fireEvent.click(screen.getByLabelText("Родов не было"));
  fireEvent.click(next());
  fireEvent.click(next()); // relatives: 0
  // one biopsy adds the hyperplasia question
  fireEvent.click(screen.getByRole("button", { name: "Больше" }));
  expect(screen.getByText("Вопрос 6 из 7")).toBeInTheDocument();
  fireEvent.click(next());
  fireEvent.click(screen.getByLabelText("Не знаю"));
  fireEvent.click(screen.getByRole("button", { name: "Рассчитать риск" }));
  expect(await screen.findByText("result page")).toBeInTheDocument();
  await waitFor(() => {
    const call = fetchMock.mock.calls.find(([, i]) => i?.method === "POST");
    expect(JSON.parse(String(call![1]!.body))).toEqual({
      had_breast_cancer: false,
      brca: "no",
      age_menarche: 14,
      first_birth: "none",
      age_first_birth: null,
      relatives: 0,
      biopsies: 1,
      hyperplasia: "unknown",
    });
  });
});

test("answers survive a reload of the page", () => {
  const first = renderAt(<Questionnaire />);
  fireEvent.click(screen.getByLabelText("Нет"));
  fireEvent.click(screen.getByRole("button", { name: "Далее" }));
  expect(screen.getByText("Вопрос 2 из 6")).toBeInTheDocument();
  first.unmount();
  renderAt(<Questionnaire />);
  expect(screen.getByText("Вопрос 2 из 6")).toBeInTheDocument();
});

test("known cancer history ends the questionnaire early", () => {
  renderAt(<Questionnaire />);
  fireEvent.click(screen.getByLabelText("Да"));
  expect(screen.getByText("Вопрос 1 из 1")).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Рассчитать риск" })).toBeEnabled();
});


test.each(["ru","uz"] as const)("low level never claims the percentage is lower in %s", (lang) => {
  setLang(lang);
  try {
    const view = renderAt(<ResultView a={{ ...base, level: "low", avg_five_year_risk: 1 }} />);
    expect(screen.queryByText(/не выше среднего|yuqori emas/i)).not.toBeInTheDocument();
    expect(screen.getByText(/1,2 раза выше|1[.,]2 baravar yuqori/)).toBeVisible();
    view.unmount();
  } finally {
    setLang("ru");
  }
});
