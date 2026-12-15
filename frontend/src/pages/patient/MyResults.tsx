import { useState } from "react";
import { useTranslation } from "react-i18next";
import AuthImage from "../../components/AuthImage";
import { fmtDate, fmtDateTime } from "../../lib/format";
import type { Appointment } from "../../lib/appointments";
import { biradsTone } from "../../lib/birads";

export interface MyMammogram {
  id: number;
  clinic: number;
  followup_open: boolean;
  study_date: string;
  laterality: "L" | "R";
  view: string;
  report: { birads: number; text: string; needs_followup: boolean; doctor_name: string };
}

export function ResultItem({ m, visit }: { m: MyMammogram; visit?: Appointment | null }) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  return (
    <article className="result">
      <div className="result-head">
        <span className={`birads ${biradsTone(m.report.birads)}`}>
          <small>BI-RADS</small>
          {m.report.birads}
        </span>
        <h3>
          {fmtDate(m.study_date)} · {m.laterality === "L" ? t("doctor.left") : t("doctor.right")}
        </h3>
      </div>
      <div>
        <p>{t(`results.birads.${m.report.birads}`)}</p>
        {m.followup_open &&
          (visit?.followup === m.id && visit.clinic === m.clinic ? (
            <p className="note calm" style={{ marginTop: "0.5rem" }}>
              {t("results.followupBooked", { date: fmtDateTime(visit.starts_at) })}
            </p>
          ) : (
            <p className="note alert" style={{ marginTop: "0.5rem" }}>
              {t("results.followup")}
            </p>
          ))}
        {m.report.text && (
          <>
            <p className="doc-text">{t("results.docText")}</p>
            <p className="quote">{m.report.text}</p>
          </>
        )}
        {m.report.doctor_name && (
          <p className="small muted" style={{ marginTop: "0.375rem" }}>
            {t("results.doctor", { name: m.report.doctor_name })}
          </p>
        )}
        <button className="linklike small" style={{ marginTop: "0.5rem" }} onClick={() => setOpen(!open)}>
          {open ? t("results.hideImage") : t("results.showImage")}
        </button>
        {open && (
          <div className="images">
            <AuthImage path={`/me/mammograms/${m.id}/image/`} alt={t("doctor.original")} />
          </div>
        )}
      </div>
    </article>
  );
}

export default function MyResults({ items, visit }: { items: MyMammogram[] | null; visit?: Appointment }) {
  const { t } = useTranslation();
  if (!items) return <p className="error" role="alert">{t("common.error")}</p>;
  return (
    <section className="stall">
      <h2>{t("results.title")}</h2>
      {items.length === 0 ? (
        <p className="empty">{t("results.none")}</p>
      ) : (
        items.map((m) => <ResultItem key={m.id} m={m} visit={visit} />)
      )}
    </section>
  );
}
