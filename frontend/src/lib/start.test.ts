import type { User } from "./api";
import { readStart, startPath } from "./start";

const account: User = {
  id: 4, role: "patient", language: "ru", phone: "+998900000004", clinic: null, clinic_name: null,
  profile: {
    first_name: "", last_name: "", birth_date: null, age: null, consent_given: true,
    consent_at: null, consent_version: "",
  },
};

test("public tasks stay inside the current role and cannot provide arbitrary redirect URLs", () => {
  expect(readStart("?start=https://example.com")).toBeNull();
  expect(readStart("?start=/admin")).toBeNull();
  expect(startPath({ ...account, role: "doctor" }, "risk")).toBe("/doctor");
  expect(startPath({ ...account, role: "clinic_admin" }, "visit")).toBe("/clinic");
  expect(startPath({ ...account, role: "superadmin" }, "results")).toBe("/admin");
});

test("the questionnaire needs a birth date, booking needs consent, and reports have a direct path", () => {
  expect(startPath(account, "risk")).toBe("/patient/profile?start=risk");
  expect(startPath(account, "visit")).toBe("/patient/visits");
  expect(startPath({ ...account, profile: null }, "visit")).toBe("/patient/profile?start=visit");
  expect(startPath(account, "results")).toBe("/patient/visits/results");
  const ready = { ...account, profile: { ...account.profile!, birth_date: "1979-05-15" } };
  expect(startPath(ready, readStart("?start=risk"))).toBe("/patient/risk/new");
});
