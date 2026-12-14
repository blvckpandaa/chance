import { render, screen } from "@testing-library/react";
import { ResultView, type Assessment } from "./Risk";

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

test("shows numbers, level, plain-language explanation and recommendation", () => {
  render(<ResultView a={base} />);
  expect(screen.getByText("средний")).toBeInTheDocument();
  expect(screen.getByText("1.2%")).toBeInTheDocument();
  expect(screen.getByText("16.5%")).toBeInTheDocument();
  expect(screen.getByText(/примерно 12 женщин из 1000/)).toBeInTheDocument();
  expect(screen.getByText("Маммография каждый год.")).toBeInTheDocument();
});

test("refer result shows 'see a doctor' instead of a number", () => {
  render(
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
