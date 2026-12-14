import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Link, Route, Routes, useLocation, useSearchParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { api, errorText } from "../../api";
import { useAuth } from "../../auth";
import Icon from "../../components/Icon";
import StaffShell, { PageHead } from "../../components/StaffShell";
import { fmtNumeric } from "../../format";
import { biradsTone } from "../MyResults";
import MammogramDetail from "./MammogramDetail";
import Schedule from "./Schedule";
import { StatusBadge, WAITING } from "./StatusBadge";
import type { Followup, Mammogram, PatientBrief } from "./types";

const who = (p: PatientBrief) => p.full_name || p.phone;

function Studies() {
  const { t } = useTranslation();
  const [items, setItems] = useState<Mammogram[] | null>(null);
  const [onlyWaiting, setOnlyWaiting] = useState(true);
  useEffect(() => {
    api<{ results: Mammogram[] }>("/doctor/mammograms/").then(
      (d) => setItems(d.results),
      () => setItems([]),
    );
  }, []);
  const waiting = items?.filter((m) => WAITING.includes(m.status)) ?? [];
  const shown = onlyWaiting ? waiting : (items ?? []);
  return (
    <>
      <PageHead title={t("doctor.studies")} lead={t("doctor.studiesLead", { n: waiting.length })}>
        <div className="segmented" role="group">
          <button type="button" aria-pressed={onlyWaiting} onClick={() => setOnlyWaiting(true)}>
            {t("doctor.waiting")}
          </button>
          <button type="button" aria-pressed={!onlyWaiting} onClick={() => setOnlyWaiting(false)}>
            {t("doctor.allStudies")}
          </button>
        </div>
      </PageHead>
      <section className="stall">
        {!items ? (
          <p className="empty">{t("common.loading")}</p>
        ) : shown.length === 0 ? (
          <p className="empty">{onlyWaiting ? t("doctor.nothingWaiting") : t("common.empty")}</p>
        ) : (
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>{t("doctor.patient")}</th>
                  <th>{t("doctor.studyDate")}</th>
                  <th>{t("doctor.side")}</th>
                  <th>{t("doctor.aiHint")}</th>
                  <th>{t("doctor.statusCol")}</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {shown.map((m) => (
                  <tr key={m.id}>
                    <td className="who">
                      <Link className="stretch" to={`/doctor/mammograms/${m.id}`}>
                        <b>{who(m.patient)}</b>
                      </Link>
                      {m.patient.full_name && <span>{m.patient.phone}</span>}
                    </td>
                    <td>{fmtNumeric(m.study_date)}</td>
                    <td>
                      {m.laterality === "L" ? t("doctor.left") : t("doctor.right")} · {m.view}
                    </td>
                    <td>
                      {m.ai_result?.status === "done"
                        ? `${Math.round((m.ai_result.probability ?? 0) * 100)}% · ${t(`doctor.ai.${m.ai_result.label}`)}`
                        : "—"}
                    </td>
                    <td>
                      <StatusBadge m={m} />
                    </td>
                    <td className="muted">
                      <Icon name="chevron" />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </>
  );
}

function Followups() {
  const { t } = useTranslation();
  const [items, setItems] = useState<Followup[] | null>(null);
  useEffect(() => {
    api<Followup[]>("/doctor/followups/").then(setItems, () => setItems([]));
  }, []);
  return (
    <>
      <PageHead title={t("doctor.followups")} lead={t("doctor.followupsHint")} />
      <section className="stall">
        {!items ? (
          <p className="empty">{t("common.loading")}</p>
        ) : items.length === 0 ? (
          <p className="empty">{t("common.empty")}</p>
        ) : (
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>BI-RADS</th>
                  <th>{t("doctor.patient")}</th>
                  <th>{t("doctor.studyDate")}</th>
                  <th>{t("doctor.reportDate")}</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {items.map((f) => (
                  <tr key={f.mammogram_id}>
                    <td>
                      <span className={`birads ${biradsTone(f.birads)}`}>{f.birads}</span>
                    </td>
                    <td className="who">
                      <Link className="stretch" to={`/doctor/mammograms/${f.mammogram_id}`}>
                        <b>{who(f.patient)}</b>
                      </Link>
                      <span>{f.patient.phone}</span>
                    </td>
                    <td>{fmtNumeric(f.study_date)}</td>
                    <td>{fmtNumeric(f.report_date)}</td>
                    <td className="muted">
                      <Icon name="chevron" />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </>
  );
}

function Patients() {
  const { t } = useTranslation();
  const [items, setItems] = useState<PatientBrief[] | null>(null);
  const [q, setQ] = useState("");
  const [phone, setPhone] = useState("+998");
  const [error, setError] = useState("");

  const load = useCallback(
    (query = "") =>
      api<PatientBrief[]>(`/doctor/patients/?q=${encodeURIComponent(query)}`).then(setItems, () => setItems([])),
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
      <PageHead title={t("doctor.patients")} />
      <div className="s-cols">
        <section className="stall">
          <div className="field">
            <label htmlFor="search" className="sr-only">
              {t("doctor.search")}
            </label>
            <input
              id="search"
              type="search"
              placeholder={t("doctor.search")}
              value={q}
              onChange={(e) => {
                setQ(e.target.value);
                void load(e.target.value);
              }}
            />
          </div>
          {items && items.length === 0 ? (
            <p className="empty">{t("common.empty")}</p>
          ) : (
            <div className="table-wrap" style={{ marginTop: "0.75rem" }}>
              <table className="table">
                <thead>
                  <tr>
                    <th>{t("doctor.patient")}</th>
                    <th>{t("profile.birthDate")}</th>
                    <th />
                  </tr>
                </thead>
                <tbody>
                  {(items ?? []).map((p) => (
                    <tr key={p.id}>
                      <td className="who">
                        <b>{p.full_name || "—"}</b>
                        <span>{p.phone}</span>
                      </td>
                      <td>{fmtNumeric(p.birth_date)}</td>
                      <td>
                        <div className="actions">
                          <Link className="btn ghost sm" to={`/doctor/upload?phone=${encodeURIComponent(p.phone)}`}>
                            <Icon name="upload" />
                            {t("doctor.upload")}
                          </Link>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
        <form className="stall" onSubmit={attach}>
          <h2>{t("doctor.attachTitle")}</h2>
          <div className="field">
            <label htmlFor="attach_phone">{t("login.phone")}</label>
            <input id="attach_phone" type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} />
            <span className="hint">{t("doctor.attachHint")}</span>
          </div>
          <div className="form-actions">
            <button className="btn">{t("doctor.attach")}</button>
          </div>
          {error && <p className="error" role="alert">{error}</p>}
        </form>
      </div>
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
    <>
      <PageHead title={t("doctor.uploadTitle")} lead={t("doctor.uploadLead")} />
      <form className="stall" onSubmit={submit} style={{ maxWidth: "44rem" }}>
        <div className="fields">
          <div className="field">
            <label htmlFor="up_phone">{t("doctor.patientPhone")}</label>
            <input id="up_phone" type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} />
          </div>
          <div className="field">
            <label htmlFor="up_date">{t("doctor.studyDate")}</label>
            <input id="up_date" type="date" value={studyDate} onChange={(e) => setStudyDate(e.target.value)} />
          </div>
        </div>
        <div className="fields" style={{ marginTop: "1rem" }}>
          <fieldset className="tiles row">
            <legend className="label">{t("doctor.side")}</legend>
            {(["L", "R"] as const).map((s) => (
              <label key={s} className="tile">
                <input type="radio" name="side" checked={laterality === s} onChange={() => setLaterality(s)} />
                {s === "L" ? t("doctor.left") : t("doctor.right")}
              </label>
            ))}
          </fieldset>
          <fieldset className="tiles row">
            <legend className="label">{t("doctor.view")}</legend>
            {(["CC", "MLO", "OTHER"] as const).map((v) => (
              <label key={v} className="tile">
                <input type="radio" name="view" checked={view === v} onChange={() => setView(v)} />
                {v === "OTHER" ? t("doctor.otherView") : v}
              </label>
            ))}
          </fieldset>
        </div>
        <label className="file-drop" htmlFor="up_file" style={{ marginTop: "1.25rem" }}>
          <Icon name="file" />
          <b>{file ? file.name : t("doctor.file")}</b>
          <span className="hint">{t("doctor.fileHint")}</span>
          <input
            id="up_file"
            type="file"
            accept=".dcm,.dicom,image/png,image/jpeg,application/dicom"
            onChange={(e) => setFile(e.target.files?.[0] ?? null)}
            required
          />
        </label>
        <div className="form-actions">
          <button className="btn" disabled={busy || !file}>
            <Icon name="upload" />
            {busy ? t("common.loading") : t("doctor.upload")}
          </button>
        </div>
        {error && <p className="error" role="alert">{error}</p>}
        {created && (
          <p className="note" style={{ marginTop: "1rem" }}>
            <span className="ok">{t("doctor.uploaded")}</span>{" "}
            <Link to={`/doctor/mammograms/${created.id}`}>{t("doctor.open")}</Link>
          </p>
        )}
      </form>
    </>
  );
}

function useCounts() {
  const location = useLocation();
  const [counts, setCounts] = useState({ waiting: 0, followups: 0 });
  useEffect(() => {
    Promise.all([
      api<{ results: Mammogram[] }>("/doctor/mammograms/").catch(() => ({ results: [] as Mammogram[] })),
      api<Followup[]>("/doctor/followups/").catch(() => [] as Followup[]),
    ]).then(([m, f]) =>
      setCounts({
        waiting: (m.results ?? []).filter((x) => WAITING.includes(x.status)).length,
        followups: Array.isArray(f) ? f.length : 0,
      }),
    );
  }, [location.pathname]);
  return counts;
}

export default function DoctorHome() {
  const { t } = useTranslation();
  const { user } = useAuth();
  const counts = useCounts();
  return (
    <StaffShell
      home="/doctor"
      subtitle={user?.clinic_name ?? t("nav.doctor")}
      cta={{ to: "/doctor/upload", label: t("doctor.upload"), icon: "upload" }}
      items={[
        { to: "/doctor", label: t("doctor.studies"), icon: "image", end: true, count: counts.waiting },
        { to: "/doctor/followups", label: t("doctor.followups"), icon: "flag", count: counts.followups },
        { to: "/doctor/patients", label: t("doctor.patients"), icon: "users" },
        { to: "/doctor/schedule", label: t("schedule.title"), icon: "clock" },
      ]}
    >
      <Routes>
        <Route index element={<Studies />} />
        <Route path="followups" element={<Followups />} />
        <Route path="patients" element={<Patients />} />
        <Route path="upload" element={<Upload />} />
        <Route path="schedule" element={<Schedule />} />
        <Route path="mammograms/:id" element={<MammogramDetail />} />
      </Routes>
    </StaffShell>
  );
}
