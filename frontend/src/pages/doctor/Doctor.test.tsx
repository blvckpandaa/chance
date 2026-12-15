import { fireEvent, screen, waitFor } from "@testing-library/react";
import { Route, Routes } from "react-router-dom";
import { mockFetch, renderAt } from "../../test/utils";
import DoctorHome from "./DoctorHome";
import MammogramDetail from "./MammogramDetail";

const mammo = {
  id: 7,
  patient: { id: 2, phone: "+998901000002", full_name: "Малика А.", birth_date: "1975-04-01" },
  study_date: "2026-11-20",
  laterality: "L",
  view: "CC",
  file_format: "png",
  status: "analyzed",
  created_at: "2026-11-20T10:00:00Z",
  ai_result: {
    status: "done",
    probability: 0.83,
    label: "suspicious",
    threshold: 0.4,
    model_version: "resnet50-test",
    error: "",
  },
  report: null,
};

beforeEach(() => {
  localStorage.clear();
  vi.unstubAllGlobals();
  URL.createObjectURL = vi.fn(() => "blob:x");
  URL.revokeObjectURL = vi.fn();
});

test("doctor sees AI hint with disclaimer and must answer agree/disagree", async () => {
  localStorage.setItem("access", "a");
  const fetchMock = mockFetch((url, init) => {
    if (url.endsWith("/me/")) return { body: { id: 1, role: "doctor", profile: null } };
    if (url.endsWith("/report/") && init?.method === "POST") return { status: 201, body: {} };
    if (url.endsWith("/doctor/mammograms/?status=waiting")) return { body: { results: [{ ...mammo, id: 48 }] } };
    if (url.endsWith("/doctor/mammograms/7/")) return { body: mammo };
    return { body: {} };
  });
  renderAt(
    <Routes>
      <Route path="/doctor/mammograms/:id" element={<MammogramDetail />} />
    </Routes>,
    "/doctor/mammograms/7",
  );
  expect(await screen.findByText("подозрительно")).toBeInTheDocument();
  expect(screen.getByText(/83%/)).toBeInTheDocument();
  expect(screen.getByText(/подсказка для врача, а не диагноз/)).toBeInTheDocument();

  const save = screen.getByRole("button", { name: "Сохранить заключение" });
  expect(save).toBeDisabled();
  fireEvent.click(screen.getByLabelText("Не согласна / не согласен"));
  fireEvent.click(screen.getByLabelText("2 — доброкачественные изменения"));
  fireEvent.change(screen.getByLabelText("Текст заключения"), {
    target: { value: "Кальцинаты доброкачественного вида" },
  });
  fireEvent.click(save);
  expect(await screen.findByText("Следующий снимок")).toHaveAttribute("href", "/doctor/mammograms/48");
  await waitFor(() => {
    const call = fetchMock.mock.calls.find(([u, i]) => String(u).endsWith("/report/") && i?.method === "POST");
    expect(call).toBeDefined();
    expect(JSON.parse(String(call![1]!.body))).toEqual({
      birads: 2,
      agrees_with_ai: false,
      text: "Кальцинаты доброкачественного вида",
    });
  });
});


test("doctor queue uses the server count and loads the next filtered page", async () => {
  mockFetch((url) => {
    if (url.endsWith("/followups/")) return { body: [] };
    const params = new URL(url, "http://app").searchParams;
    if (params.get("status") !== "waiting") return { body: { results: [] } };
    const second = params.get("page") === "2";
    const row = second ? { ...mammo, id: 8, patient: { ...mammo.patient, full_name: "Нигора" } } : mammo;
    return { body: { count: 51, results: [row], previous: second, next: !second } };
  });
  renderAt(<DoctorHome />);
  expect(await screen.findByText("Ждут заключения: 51")).toBeVisible();
  expect(screen.getByText("Малика А.")).toBeVisible();
  fireEvent.click(screen.getByText("Вперёд"));
  expect(await screen.findByText("Нигора")).toBeVisible();
  expect(screen.getByText("Вперёд")).toBeDisabled();
});

test("a failed queue request offers retry and never reports an empty queue", async () => {
  let failed = true;
  mockFetch((url) => url.includes("/mammograms/") ?
    { status: failed ? 503 : 200, body: { results: [mammo], count: 1 } } : { body: [] });
  renderAt(<DoctorHome />);
  expect(await screen.findByRole("alert")).toBeVisible();
  expect(screen.queryByText(/Все снимки описаны/)).not.toBeInTheDocument();
  failed = false;
  fireEvent.click(screen.getByText("Повторить"));
  expect(await screen.findByText("Малика А.")).toBeVisible();
});
