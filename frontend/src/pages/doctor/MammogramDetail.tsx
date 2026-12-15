import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Link, useParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { api, errorText } from "../../lib/api";
import AuthImage from "../../components/AuthImage";
import Icon from "../../components/Icon";
import { fmtNumeric } from "../../lib/format";
import { StatusBadge } from "./StatusBadge";
import type { Mammogram, Report } from "./types";

const BIRADS = [0, 1, 2, 3, 4, 5, 6];

/** The next study still waiting for a report, so the doctor can move on without the list. */
function useNextWaiting(currentId: number, saved: boolean) {
  const [next, setNext] = useState<number | null>(null);
  useEffect(() => {
    if (!saved) return;
    api<{ results: Mammogram[] }>("/doctor/mammograms/?status=waiting").then(
      (d) => setNext((d.results ?? []).find((x) => x.id !== currentId)?.id ?? null),
      () => setNext(null),
    );
  }, [currentId, saved]);
  return next;
}

function ReportForm({ m, onSaved }: { m: Mammogram; onSaved: () => void }) {
  const { t } = useTranslation();
  const hasHint = m.ai_result?.status === "done";
  // no preset category: a BI-RADS the doctor did not choose must never reach the patient
  const [birads, setBirads] = useState<number | null>(m.report?.birads ?? null);
  const [agrees, setAgrees] = useState<boolean | null>(m.report?.agrees_with_ai ?? null);
  const [text, setText] = useState(m.report?.text ?? "");
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);
  const [busy, setBusy] = useState(false);
  const nextId = useNextWaiting(m.id, saved);

  // keys 0–6 pick the category, unless the doctor is typing
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement | null;
      if (el && (el.tagName === "TEXTAREA" || el.tagName === "INPUT" || el.tagName === "SELECT" || el.isContentEditable)) return;
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (/^[0-6]$/.test(e.key)) setBirads(Number(e.key));
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (birads === null) {
      setError(t("doctor.pickBirads"));
      return;
    }
    setError("");
    setSaved(false);
    setBusy(true);
    try {
      await api<Report>(`/doctor/mammograms/${m.id}/report/`, {
        method: "POST",
        body: { birads, agrees_with_ai: hasHint ? agrees : null, text },
      });
      setSaved(true);
      onSaved();
    } catch (err) {
      setError(errorText(err, t("common.error")));
    } finally {
      setBusy(false);
    }
  };

  return (
    <form className="stall" onSubmit={submit}>
      <h2>{t("doctor.report")}</h2>
      {hasHint && (
        <fieldset className="agree">
          <legend className="label">{t("doctor.agree")}</legend>
          <label className="tile">
            <input type="radio" name="agree" checked={agrees === true} onChange={() => setAgrees(true)} />
            <span>{t("doctor.agreeYes")}</span>
          </label>
          <label className="tile">
            <input type="radio" name="agree" checked={agrees === false} onChange={() => setAgrees(false)} />
            <span>{t("doctor.agreeNo")}</span>
          </label>
        </fieldset>
      )}
      <fieldset className="birads-list">
        <legend className="label">BI-RADS</legend>
        {BIRADS.map((b) => (
          <label key={b}>
            <input type="radio" name="birads" checked={birads === b} onChange={() => setBirads(b)} />
            <span>{t(`birads.${b}`)}</span>
          </label>
        ))}
        <span className="hint">{t("doctor.keysHint")}</span>
      </fieldset>
      <div className="field" style={{ marginTop: "1rem" }}>
        <label htmlFor="report_text">{t("doctor.conclusion")}</label>
        <textarea
          id="report_text"
          rows={5}
          value={text}
          onChange={(e) => setText(e.target.value)}
          aria-describedby="report_hint"
          required
        />
        <span className="hint" id="report_hint">
          {t("doctor.patientSees")}
        </span>
      </div>
      <div className="form-actions">
        <button className="btn" disabled={busy || birads === null || (hasHint && agrees === null)}>
          {t("doctor.saveReport")}
        </button>
        {saved && <span className="ok">{t("profile.saved")}</span>}
        {saved && nextId !== null && (
          <Link className="btn ghost" to={`/doctor/mammograms/${nextId}`}>
            {t("doctor.nextStudy")}
            <Icon name="chevron" />
          </Link>
        )}
      </div>
      {error && <p className="error" role="alert">{error}</p>}
    </form>
  );
}

function JourneyControl({ patientId, initial, onChange }: { patientId: number; initial?: string; onChange?: () => void }) {
  const { t } = useTranslation();
  const [stage, setStage] = useState(initial ?? "");
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState("");
  const save = async (value: string) => {
    const before = stage;
    setStage(value);
    setSaved(false);
    setError("");
    try {
      await api(`/doctor/patients/${patientId}/journey/`, { method: "PATCH", body: { stage: value } });
      setSaved(true);
      onChange?.();
    } catch (err) {
      setStage(before);
      setError(errorText(err, t("common.error")));
    }
  };
  return (
    <div className="field">
      <label htmlFor="journey">{t("journey.setStage")}</label>
      <select id="journey" value={stage} onChange={(e) => void save(e.target.value)}>
        <option value="" disabled>
          —
        </option>
        {["screening", "followup", "diagnosis", "treatment"].map((s) => (
          <option key={s} value={s}>
            {t(`journey.${s}`)}
          </option>
        ))}
      </select>
      <span role="status" aria-live="polite">
        {saved && <span className="ok small">{t("profile.saved")}</span>}
      </span>
      {error && (
        <span className="error small" role="alert">
          {error}
        </span>
      )}
    </div>
  );
}

export default function MammogramDetail({ onChange }: { onChange?: () => void }) {
  const { t } = useTranslation();
  const { id } = useParams();
  const [m, setM] = useState<Mammogram | null>(null);

  const load = useCallback(() => api<Mammogram>(`/doctor/mammograms/${id}/`).then(setM), [id]);
  useEffect(() => {
    void load();
  }, [load]);

  // While the AI works, check again every few seconds.
  useEffect(() => {
    if (!m || !["uploaded", "analyzing"].includes(m.status)) return;
    const timer = setTimeout(() => void load(), 4000);
    return () => clearTimeout(timer);
  }, [m, load]);

  if (!m) return <p className="stall empty">{t("common.loading")}</p>;
  const ai = m.ai_result;

  return (
    <>
      <p style={{ marginBottom: "1rem" }}>
        <Link to="/doctor" className="state">
          <Icon name="back" />
          {t("doctor.studies")}
        </Link>
      </p>
      <div className="s-cols">
        <section className="viewer">
          <div className="viewer-head">
            <h1>{m.patient.full_name || m.patient.phone}</h1>
            <span>
              {m.laterality === "L" ? t("doctor.left") : t("doctor.right")} · {m.view} · {fmtNumeric(m.study_date)}
            </span>
          </div>
          <div className="images">
            <figure>
              <AuthImage path={`/doctor/mammograms/${m.id}/image/`} alt={t("doctor.original")} />
              <figcaption>{t("doctor.original")}</figcaption>
            </figure>
            {ai?.status === "done" && (
              <figure>
                <AuthImage path={`/doctor/mammograms/${m.id}/overlay/`} alt={t("doctor.heatmap")} />
                <figcaption>{t("doctor.heatmap")}</figcaption>
              </figure>
            )}
          </div>
          <div className="ai">
            <b>{t("doctor.aiHint")}</b>
            {ai?.status === "done" && (
              <div>
                <span className="prob">{Math.round((ai.probability ?? 0) * 100)}%</span>{" "}
                <span className={ai.label === "suspicious" ? "suspicious" : "normal"}>
                  {t(`doctor.ai.${ai.label}`)}
                </span>{" "}
                <span className="muted small">({ai.model_version})</span>
              </div>
            )}
            {(ai?.status === "pending" || m.status === "analyzing") && <span>{t("doctor.aiPending")}</span>}
            {(ai?.status === "unavailable" || ai?.status === "error") && <span>{t("doctor.aiUnavailable")}</span>}
            <p className="muted small">{t("doctor.aiDisclaimer")}</p>
          </div>
        </section>
        <div className="s-grid">
          <section className="stall">
            <div className="stall-head" style={{ marginBottom: "0.75rem" }}>
              <h2>{t("doctor.patient")}</h2>
              <StatusBadge m={m} />
            </div>
            <p>
              <b>{m.patient.full_name || "—"}</b>
            </p>
            <p className="muted small">
              {m.patient.phone} · {t("profile.birthDate")}: {fmtNumeric(m.patient.birth_date)}
            </p>
            <div style={{ marginTop: "1rem" }}>
              <JourneyControl
                key={`${m.patient.id}-${m.patient.journey_stage}`}
                onChange={onChange}
                patientId={m.patient.id}
                initial={m.patient.journey_stage}
              />
            </div>
          </section>
          <ReportForm key={m.id} m={m} onSaved={() => { void load(); onChange?.(); }} />
        </div>
      </div>
    </>
  );
}
