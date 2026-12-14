import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { api } from "../api";
import AuthImage from "../components/AuthImage";

interface MyMammogram {
  id: number;
  study_date: string;
  laterality: "L" | "R";
  view: string;
  report: { birads: number; text: string; needs_followup: boolean; doctor_name: string };
}

export default function MyResults() {
  const { t } = useTranslation();
  const [items, setItems] = useState<MyMammogram[] | null>(null);
  const [open, setOpen] = useState<number | null>(null);

  useEffect(() => {
    api<MyMammogram[]>("/me/mammograms/").then(setItems, () => setItems([]));
  }, []);

  if (!items || items.length === 0) return null;
  return (
    <section className="card">
      <h2>{t("results.title")}</h2>
      {items.map((m) => (
        <article key={m.id} className="result-item">
          <p>
            <strong>{new Date(m.study_date).toLocaleDateString()}</strong> ·{" "}
            {m.laterality === "L" ? t("doctor.left") : t("doctor.right")} · BI-RADS{" "}
            {m.report.birads}
          </p>
          <p>{t(`results.birads.${m.report.birads}`)}</p>
          <p className="quote">{m.report.text}</p>
          {m.report.doctor_name && (
            <p className="muted small">{t("results.doctor", { name: m.report.doctor_name })}</p>
          )}
          {m.report.needs_followup && <p className="error">{t("results.followup")}</p>}
          <button className="linklike" onClick={() => setOpen(open === m.id ? null : m.id)}>
            {open === m.id ? t("results.hideImage") : t("results.showImage")}
          </button>
          {open === m.id && (
            <div className="images">
              <AuthImage path={`/me/mammograms/${m.id}/image/`} alt={t("doctor.original")} />
            </div>
          )}
        </article>
      ))}
    </section>
  );
}
