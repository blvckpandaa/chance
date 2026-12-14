import { useCallback, useEffect, useState, type FormEvent } from "react";
import { useParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { api, errorText } from "../../api";
import AuthImage from "../../components/AuthImage";
import type { Mammogram, Report } from "./types";

const BIRADS = [0, 1, 2, 3, 4, 5, 6];

function ReportForm({ m, onSaved }: { m: Mammogram; onSaved: () => void }) {
  const { t } = useTranslation();
  const hasHint = m.ai_result?.status === "done";
  const [birads, setBirads] = useState<number>(m.report?.birads ?? 1);
  const [agrees, setAgrees] = useState<boolean | null>(m.report?.agrees_with_ai ?? null);
  const [text, setText] = useState(m.report?.text ?? "");
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError("");
    setSaved(false);
    try {
      await api<Report>(`/doctor/mammograms/${m.id}/report/`, {
        method: "POST",
        body: { birads, agrees_with_ai: hasHint ? agrees : null, text },
      });
      setSaved(true);
      onSaved();
    } catch (err) {
      setError(errorText(err, t("common.error")));
    }
  };

  return (
    <form className="card" onSubmit={submit}>
      <h2>{t("doctor.report")}</h2>
      {hasHint && (
        <fieldset className="choice">
          <legend>{t("doctor.agree")}</legend>
          <label className="check inline">
            <input type="radio" name="agree" checked={agrees === true} onChange={() => setAgrees(true)} />
            <span>{t("doctor.agreeYes")}</span>
          </label>
          <label className="check inline">
            <input type="radio" name="agree" checked={agrees === false} onChange={() => setAgrees(false)} />
            <span>{t("doctor.agreeNo")}</span>
          </label>
        </fieldset>
      )}
      <label htmlFor="birads">BI-RADS</label>
      <select id="birads" value={birads} onChange={(e) => setBirads(Number(e.target.value))}>
        {BIRADS.map((b) => (
          <option key={b} value={b}>
            {t(`birads.${b}`)}
          </option>
        ))}
      </select>
      <label htmlFor="report_text">{t("doctor.conclusion")}</label>
      <textarea id="report_text" rows={5} value={text} onChange={(e) => setText(e.target.value)} required />
      <button className="btn" disabled={hasHint && agrees === null}>
        {t("doctor.saveReport")}
      </button>
      {saved && <span className="ok"> {t("profile.saved")}</span>}
      {error && <p className="error">{error}</p>}
    </form>
  );
}

function JourneyControl({ patientId, initial }: { patientId: number; initial?: string }) {
  const { t } = useTranslation();
  const [stage, setStage] = useState(initial ?? "");
  const [saved, setSaved] = useState(false);
  const save = async (value: string) => {
    setStage(value);
    setSaved(false);
    await api(`/doctor/patients/${patientId}/journey/`, { method: "PATCH", body: { stage: value } });
    setSaved(true);
  };
  return (
    <section className="card">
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
      {saved && <span className="ok small"> {t("profile.saved")}</span>}
    </section>
  );
}

export default function MammogramDetail() {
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

  if (!m) return <p>{t("common.loading")}</p>;
  const ai = m.ai_result;

  return (
    <>
      <section className="card">
        <h2>
          {m.patient.full_name || m.patient.phone} · {m.laterality}-{m.view} ·{" "}
          {new Date(m.study_date).toLocaleDateString()}
        </h2>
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
        <div className="ai-box">
          <strong>{t("doctor.aiHint")}: </strong>
          {ai?.status === "done" && (
            <>
              {Math.round((ai.probability ?? 0) * 100)}% ·{" "}
              <span className={ai.label === "suspicious" ? "error" : "ok"}>
                {t(`doctor.ai.${ai.label}`)}
              </span>{" "}
              <span className="muted small">({ai.model_version})</span>
            </>
          )}
          {(ai?.status === "pending" || m.status === "analyzing") && t("doctor.aiPending")}
          {(ai?.status === "unavailable" || ai?.status === "error") && t("doctor.aiUnavailable")}
          <p className="muted small">{t("doctor.aiDisclaimer")}</p>
        </div>
      </section>
      <ReportForm m={m} onSaved={() => void load()} />
      <JourneyControl
        key={`${m.patient.id}-${m.patient.journey_stage}`}
        patientId={m.patient.id}
        initial={m.patient.journey_stage}
      />
    </>
  );
}
