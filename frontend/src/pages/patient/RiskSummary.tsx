import { useTranslation } from "react-i18next";
import Icon from "../../components/Icon";
import { fmtPct, riskRatio } from "../../lib/format";
import type { Assessment } from "./Risk";

function Ratio({ a }: { a: Assessment }) {
  const { t } = useTranslation();
  const r = riskRatio(a.five_year_risk, a.avg_five_year_risk);
  if (!r) return null;
  // Russian: "в 2 раза", "в 8,5 раза", but "в 5 раз" (whole numbers from five up)
  const many = r.key !== "same" && !/[.,]/.test(r.x) && Number(r.x) >= 5;
  return <p className="ratio">{t(`riskSummary.ratio.${r.key}${many ? "Many" : ""}`, { x: r.x })}</p>;
}

export default function RiskSummary({ a }: { a: Assessment | null }) {
  const { t } = useTranslation();
  if (!a || a.level === "refer" || a.five_year_risk === null) {
    return (
      <div className="risk-status">
        <Icon name={a ? "doctorVisit" : "question"} />
        <div>
          <h2>{t("riskSummary.title")}</h2>
          {a ? (
            <span className={`chip ${a.level}`}>{t(`risk.level.${a.level}`)}</span>
          ) : (
            <p className="muted">{t("riskSummary.empty")}</p>
          )}
        </div>
      </div>
    );
  }

  return (
    <>
      <div className="risk-heading">
        <h2>{t("risk.fiveYear")}</h2>
        <span className={`chip ${a.level}`}>{t(`risk.level.${a.level}`)}</span>
      </div>
      <dl className="risk-values">
        <div>
          <dt>{t("riskSummary.you")}</dt>
          <dd className="figure">{fmtPct(a.five_year_risk)}</dd>
        </div>
        <div>
          <dt>{t("riskSummary.avg")}</dt>
          <dd className="figure">{fmtPct(a.avg_five_year_risk)}</dd>
        </div>
      </dl>
      <Ratio a={a} />
    </>
  );
}
