import { clinicDate, riskRatio } from "./format";

test("default dates use Tashkent after local midnight and across a year boundary", () => {
  vi.useFakeTimers();
  try {
    vi.setSystemTime(new Date("2026-12-31T19:05:00Z"));
    expect(clinicDate()).toBe("2027-01-01");
    expect(clinicDate(1)).toBe("2027-01-02");
    expect(clinicDate(-1)).toBe("2026-12-31");
  } finally {
    vi.useRealTimers();
  }
});

test("risk comparisons follow visible percentages and avoid ratios with zero", () => {
  expect(riskRatio(1.2, 1)).toEqual({ key: "higher", x: "1,2" });
  expect(riskRatio(1.21, 1.24)?.key).toBe("same");
  expect(riskRatio(0, 1)?.key).toBe("below");
  expect(riskRatio(1, 0)?.key).toBe("above");
  expect(riskRatio(1, null)).toBeNull();
});
