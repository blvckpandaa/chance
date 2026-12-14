import { screen } from "@testing-library/react";
import { mockFetch, renderAt } from "../../test/utils";
import { StatsPanel } from "./ClinicHome";

beforeEach(() => vi.unstubAllGlobals());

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
