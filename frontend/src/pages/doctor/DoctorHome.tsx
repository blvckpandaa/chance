import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Link, NavLink, Route, Routes, useSearchParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { api, errorText } from "../../api";
import { useAuth } from "../../auth";
import MammogramDetail from "./MammogramDetail";
import Schedule from "./Schedule";
import type { Followup, Mammogram, PatientBrief } from "./types";

const fmt = (d: string | null) => (d ? new Date(d).toLocaleDateString() : "—");

function Patients() {
  const { t } = useTranslation();
  const [items, setItems] = useState<PatientBrief[]>([]);
  const [q, setQ] = useState("");
  const [phone, setPhone] = useState("+998");
  const [error, setError] = useState("");

  const load = useCallback(
    (query = "") =>
      api<PatientBrief[]>(`/doctor/patients/?q=${encodeURIComponent(query)}`).then(setItems),
    [],
  );
  useEffect(() => {
    void load();
  }, [load]);

  const attach = async (e: FormEvent) => {
    e.preventDefault();
    setError("");
    try {
      await api("/doctor/patients/", { method: "POST", body: { phone } });
      setPhone("+998");
      await load(q);
    } catch (err) {
      setError(errorText(err, t("common.error")));
    }
  };

  return (
    <>
      <form className="card" onSubmit={attach}>
        <h2>{t("doctor.attachTitle")}</h2>
        <label htmlFor="attach_phone">{t("login.phone")}</label>
        <div className="row tight">
          <input id="attach_phone" value={phone} onChange={(e) => setPhone(e.target.value)} />
          <button className="btn">{t("doctor.attach")}</button>
        </div>
        {error && <p className="error">{error}</p>}
      </form>
      <section className="card">
        <h2>{t("doctor.patients")}</h2>
        <input
          placeholder={t("doctor.search")}
          value={q}
          onChange={(e) => {
            setQ(e.target.value);
            void load(e.target.value);
          }}
        />
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>{t("doctor.patient")}</th>
                <th>{t("login.phone")}</th>
                <th>{t("profile.birthDate")}</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {items.map((p) => (
                <tr key={p.id}>
                  <td>{p.full_name || "—"}</td>
                  <td>{p.phone}</td>
                  <td>{fmt(p.birth_date)}</td>
                  <td>
                    <Link to={`/doctor/upload?phone=${encodeURIComponent(p.phone)}`}>
                      {t("doctor.upload")}
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {items.length === 0 && <p className="muted">{t("common.empty")}</p>}
      </section>
    </>
  );
}

function Upload() {
  const { t } = useTranslation();
  const [params] = useSearchParams();
  const [phone, setPhone] = useState(params.get("phone") ?? "+998");
  const [studyDate, setStudyDate] = useState(new Date().toISOString().slice(0, 10));
  const [laterality, setLaterality] = useState("L");
  const [view, setView] = useState("CC");
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [created, setCreated] = useState<Mammogram | null>(null);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!file) return;
    setBusy(true);
    setError("");
    const form = new FormData();
    form.append("patient_phone", phone);
    form.append("study_date", studyDate);
    form.append("laterality", laterality);
    form.append("view", view);
    form.append("file", file);
    try {
      setCreated(await api<Mammogram>("/doctor/mammograms/", { method: "POST", body: form }));
    } catch (err) {
      setError(errorText(err, t("common.error")));
    } finally {
      setBusy(false);
    }
  };

  return (
    <form className="card" onSubmit={submit}>
      <h2>{t("doctor.uploadTitle")}</h2>
      <div className="grid">
        <div>
          <label htmlFor="up_phone">{t("doctor.patientPhone")}</label>
          <input id="up_phone" value={phone} onChange={(e) => setPhone(e.target.value)} />
        </div>
        <div>
          <label htmlFor="up_date">{t("doctor.studyDate")}</label>
          <input id="up_date" type="date" value={studyDate} onChange={(e) => setStudyDate(e.target.value)} />
        </div>
        <div>
          <label htmlFor="up_side">{t("doctor.side")}</label>
          <select id="up_side" value={laterality} onChange={(e) => setLaterality(e.target.value)}>
            <option value="L">{t("doctor.left")}</option>
            <option value="R">{t("doctor.right")}</option>
          </select>
        </div>
        <div>
          <label htmlFor="up_view">{t("doctor.view")}</label>
          <select id="up_view" value={view} onChange={(e) => setView(e.target.value)}>
            <option value="CC">CC</option>
            <option value="MLO">MLO</option>
            <option value="OTHER">{t("doctor.otherView")}</option>
          </select>
        </div>
      </div>
      <label htmlFor="up_file">{t("doctor.file")}</label>
      <input
        id="up_file"
        type="file"
        accept=".dcm,.dicom,image/png,image/jpeg,application/dicom"
        onChange={(e) => setFile(e.target.files?.[0] ?? null)}
        required
      />
      <button className="btn" disabled={busy || !file}>
        {busy ? t("common.loading") : t("doctor.upload")}
      </button>
      {error && <p className="error">{error}</p>}
      {created && (
        <p className="ok">
          {t("doctor.uploaded")} <Link to={`/doctor/mammograms/${created.id}`}>{t("doctor.open")}</Link>
        </p>
      )}
    </form>
  );
}

export function StatusBadge({ m }: { m: Mammogram }) {
  const { t } = useTranslation();
  return <span className={`badge status-${m.status}`}>{t(`doctor.status.${m.status}`)}</span>;
}

function Studies() {
  const { t } = useTranslation();
  const [items, setItems] = useState<Mammogram[] | null>(null);
  useEffect(() => {
    api<{ results: Mammogram[] }>("/doctor/mammograms/").then((d) => setItems(d.results));
  }, []);
  if (!items) return <p>{t("common.loading")}</p>;
  return (
    <section className="card">
      <h2>{t("doctor.studies")}</h2>
      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>{t("doctor.studyDate")}</th>
              <th>{t("doctor.patient")}</th>
              <th>{t("doctor.side")}</th>
              <th>{t("doctor.aiHint")}</th>
              <th>{t("doctor.statusCol")}</th>
            </tr>
          </thead>
          <tbody>
            {items.map((m) => (
              <tr key={m.id}>
                <td>
                  <Link to={`/doctor/mammograms/${m.id}`}>{fmt(m.study_date)}</Link>
                </td>
                <td>{m.patient.full_name || m.patient.phone}</td>
                <td>
                  {m.laterality}-{m.view}
                </td>
                <td>
                  {m.ai_result?.status === "done"
                    ? `${Math.round((m.ai_result.probability ?? 0) * 100)}% · ${t(`doctor.ai.${m.ai_result.label}`)}`
                    : "—"}
                </td>
                <td>
                  <StatusBadge m={m} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {items.length === 0 && <p className="muted">{t("common.empty")}</p>}
    </section>
  );
}

function Followups() {
  const { t } = useTranslation();
  const [items, setItems] = useState<Followup[] | null>(null);
  useEffect(() => {
    api<Followup[]>("/doctor/followups/").then(setItems);
  }, []);
  if (!items) return <p>{t("common.loading")}</p>;
  return (
    <section className="card">
      <h2>{t("doctor.followups")}</h2>
      <p className="muted small">{t("doctor.followupsHint")}</p>
      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>{t("doctor.patient")}</th>
              <th>{t("login.phone")}</th>
              <th>BI-RADS</th>
              <th>{t("doctor.studyDate")}</th>
            </tr>
          </thead>
          <tbody>
            {items.map((f) => (
              <tr key={f.mammogram_id}>
                <td>
                  <Link to={`/doctor/mammograms/${f.mammogram_id}`}>
                    {f.patient.full_name || "—"}
                  </Link>
                </td>
                <td>{f.patient.phone}</td>
                <td>
                  <strong>{f.birads}</strong>
                </td>
                <td>{fmt(f.study_date)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {items.length === 0 && <p className="muted">{t("common.empty")}</p>}
    </section>
  );
}

export default function DoctorHome() {
  const { t } = useTranslation();
  const { user } = useAuth();
  return (
    <>
      <section className="card">
        <h1>{t("nav.doctor")}</h1>
        {user?.clinic_name && <p className="muted">{user.clinic_name}</p>}
        <nav className="tabs">
          <NavLink end to="/doctor">{t("doctor.studies")}</NavLink>
          <NavLink to="/doctor/followups">{t("doctor.followups")}</NavLink>
          <NavLink to="/doctor/patients">{t("doctor.patients")}</NavLink>
          <NavLink to="/doctor/upload">{t("doctor.upload")}</NavLink>
          <NavLink to="/doctor/schedule">{t("schedule.title")}</NavLink>
        </nav>
      </section>
      <Routes>
        <Route index element={<Studies />} />
        <Route path="followups" element={<Followups />} />
        <Route path="patients" element={<Patients />} />
        <Route path="upload" element={<Upload />} />
        <Route path="schedule" element={<Schedule />} />
        <Route path="mammograms/:id" element={<MammogramDetail />} />
      </Routes>
    </>
  );
}
