import { useEffect, useState, type ReactNode } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { api, errorText } from "../../lib/api";
import Dial from "../../components/Dial";
import Icon from "../../components/Icon";
import { fmtDate, fmtDateTime, fmtPct, riskRatio } from "../../lib/format";
import { activeAppointment, type Appointment } from "../../lib/appointments";

export interface Assessment {
  id: number;
  created_at: string;
  age: number;
  level: "low" | "medium" | "high" | "refer";
  refer_reason: string;
  five_year_risk: number | null;
  lifetime_risk: number | null;
  avg_five_year_risk: number | null;
  avg_lifetime_risk: number | null;
  recommendation: string;
  interval_months: number | null;
}

type YNU = "yes" | "no" | "unknown";

function Choice<T extends string>({
  name,
  value,
  options,
  onChange,
}: {
  name: string;
  value: T | null;
  options: { value: T; label: string }[];
  onChange: (v: T) => void;
}) {
  return (
    <div className="tiles" role="radiogroup">
      {options.map((o) => (
        <label key={o.value} className="tile">
          <input type="radio" name={name} checked={value === o.value} onChange={() => onChange(o.value)} />
          <span>{o.label}</span>
        </label>
      ))}
    </div>
  );
}

function NumberPick({
  id,
  value,
  onChange,
  min,
  max,
  allowUnknown = true,
  label,
}: {
  id: string;
  label: string;
  value: number | null;
  onChange: (v: number | null) => void;
  min: number;
  max: number;
  allowUnknown?: boolean;
}) {
  const { t } = useTranslation();
  const unknown = value === null;
  const set = (v: number) => onChange(Math.min(max, Math.max(min, v)));
  return (
    <div>
      <div className="stepper">
        <button
          type="button"
          aria-label={t("quiz.less")}
          disabled={unknown || value <= min}
          onClick={() => set((value ?? min) - 1)}
        >
          <Icon name="minus" />
        </button>
        <input
          id={id}
          aria-label={label}
          type="number"
          inputMode="numeric"
          min={min}
          max={max}
          disabled={unknown}
          value={unknown ? "" : value}
          onChange={(e) => onChange(e.target.value === "" ? min : Number(e.target.value))}
        />
        <button
          type="button"
          aria-label={t("quiz.more")}
          disabled={unknown || value >= max}
          onClick={() => set((value ?? min) + 1)}
        >
          <Icon name="plus" />
        </button>
      </div>
      {allowUnknown && (
        <label className="check">
          <input type="checkbox" checked={unknown} onChange={(e) => onChange(e.target.checked ? null : min)} />
          <span>{t("risk.dontKnow")}</span>
        </label>
      )}
    </div>
  );
}

interface Step {
  key: string;
  question: string;
  answered: boolean;
  body: ReactNode;
  why?: string;
}

const QUIZ_PREFIX = "chance.quiz.";

/**
 * Like useState, but kept in sessionStorage: a phone browser that drops the tab in the
 * background, or an accidental reload, must not throw away answers already given.
 */
function useStored<T>(key: string, initial: T): [T, (v: T) => void] {
  const [value, setValue] = useState<T>(() => {
    try {
      const raw = sessionStorage.getItem(QUIZ_PREFIX + key);
      return raw === null ? initial : (JSON.parse(raw) as T);
    } catch {
      return initial;
    }
  });
  const set = (v: T) => {
    setValue(v);
    try {
      sessionStorage.setItem(QUIZ_PREFIX + key, JSON.stringify(v));
    } catch {
      /* private mode: keep working without saving */
    }
  };
  return [value, set];
}

const clearStored = () => {
  try {
    Object.keys(sessionStorage)
      .filter((k) => k.startsWith(QUIZ_PREFIX))
      .forEach((k) => sessionStorage.removeItem(k));
  } catch {
    /* nothing to clear */
  }
};

export function Questionnaire() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [hadCancer, setHadCancer] = useStored<"yes" | "no" | null>("history", null);
  const [brca, setBrca] = useStored<YNU | null>("brca", null);
  const [menarche, setMenarche] = useStored<number | null>("menarche", 13);
  const [firstBirth, setFirstBirth] = useStored<"age" | "none" | "unknown" | null>("firstBirth", null);
  const [ageFirstBirth, setAgeFirstBirth] = useStored<number | null>("ageFirstBirth", 24);
  const [relatives, setRelatives] = useStored<number | null>("relatives", 0);
  const [biopsies, setBiopsies] = useStored<number | null>("biopsies", 0);
  const [hyperplasia, setHyperplasia] = useStored<YNU | null>("hyperplasia", null);
  const [index, setIndex] = useStored("index", 0);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const ynu = (["yes", "no", "unknown"] as const).map((v) => ({ value: v, label: t(`risk.${v}`) }));

  // Known cancer history or a BRCA mutation is outside the model: no reason to ask further.
  const outsideModel = hadCancer === "yes" || brca === "yes";

  const all: Step[] = [
    {
      key: "history",
      question: t("risk.q.history"),
      why: t("risk.why.history"),
      answered: hadCancer !== null,
      body: (
        <Choice
          name="had_cancer"
          value={hadCancer}
          options={[
            { value: "yes", label: t("risk.yes") },
            { value: "no", label: t("risk.no") },
          ]}
          onChange={setHadCancer}
        />
      ),
    },
    {
      key: "brca",
      question: t("risk.q.brca"),
      why: t("risk.why.brca"),
      answered: brca !== null,
      body: <Choice name="brca" value={brca} options={ynu} onChange={setBrca} />,
    },
    {
      key: "menarche",
      question: t("risk.q.menarche"),
      why: t("risk.why.menarche"),
      answered: true,
      body: <NumberPick id="menarche" label={t("risk.q.menarche")} value={menarche} onChange={setMenarche} min={7} max={20} />,
    },
    {
      key: "firstBirth",
      question: t("risk.q.firstBirth"),
      answered: firstBirth !== null && (firstBirth !== "age" || ageFirstBirth !== null),
      body: (
        <>
          <Choice
            name="first_birth"
            value={firstBirth}
            options={[
              { value: "age", label: t("risk.firstBirthAge") },
              { value: "none", label: t("risk.noBirths") },
              { value: "unknown", label: t("risk.dontKnow") },
            ]}
            onChange={setFirstBirth}
          />
          {firstBirth === "age" && (
            <div className="field" style={{ marginTop: "1.25rem" }}>
              <label htmlFor="afb">{t("risk.q.firstBirthAge")}</label>
              <NumberPick id="afb" label={t("risk.q.firstBirthAge")} value={ageFirstBirth} onChange={setAgeFirstBirth} min={10} max={60} allowUnknown={false} />
            </div>
          )}
        </>
      ),
    },
    {
      key: "relatives",
      question: t("risk.q.relatives"),
      why: t("risk.why.relatives"),
      answered: true,
      body: <NumberPick id="relatives" label={t("risk.q.relatives")} value={relatives} onChange={setRelatives} min={0} max={10} />,
    },
    {
      key: "biopsies",
      question: t("risk.q.biopsies"),
      answered: true,
      body: <NumberPick id="biopsies" label={t("risk.q.biopsies")} value={biopsies} onChange={setBiopsies} min={0} max={20} />,
    },
    {
      key: "hyperplasia",
      question: t("risk.q.hyperplasia"),
      why: t("risk.why.hyperplasia"),
      answered: hyperplasia !== null,
      body: <Choice name="hyperplasia" value={hyperplasia} options={ynu} onChange={setHyperplasia} />,
    },
  ];
  const steps = all.filter((s) => {
    if (outsideModel) return s.key === "history" || (s.key === "brca" && hadCancer !== "yes");
    if (s.key === "hyperplasia") return Boolean(biopsies);
    return true;
  });
  const at = Math.min(index, steps.length - 1);
  const step = steps[at];
  const last = at === steps.length - 1;

  const submit = async () => {
    setBusy(true);
    setError("");
    try {
      const res = await api<Assessment>("/risk/assessments/", {
        method: "POST",
        body: {
          had_breast_cancer: hadCancer === "yes",
          brca: brca ?? "unknown",
          age_menarche: menarche,
          first_birth: firstBirth ?? "unknown",
          age_first_birth: firstBirth === "age" ? ageFirstBirth : null,
          relatives,
          biopsies,
          hyperplasia: biopsies ? (hyperplasia ?? "unknown") : "unknown",
        },
      });
      clearStored();
      navigate(`/patient/risk/${res.id}`);
    } catch (err) {
      setError(errorText(err, t("common.error")));
    } finally {
      setBusy(false);
    }
  };

  return (
    <form
      className="stall quiz"
      onSubmit={(e) => {
        e.preventDefault();
        if (!step.answered) return;
        if (last) void submit();
        else setIndex(at + 1);
      }}
    >
      <div className="quiz-progress" aria-hidden="true">
        {steps.map((s, i) => (
          <span key={s.key} className={i < at ? "done" : i === at ? "now" : ""} />
        ))}
      </div>
      <p className="quiz-count">{t("quiz.step", { n: at + 1, total: steps.length })}</p>
      {at === 0 && <p className="muted small" style={{ marginTop: "0.25rem" }}>{t("risk.intro")}</p>}
      <fieldset className="tiles" key={step.key}>
        <legend>
          <h2>{step.question}</h2>
        </legend>
        {step.body}
      </fieldset>
      {step.why && (
        <details className="why" key={`why-${step.key}`}>
          <summary>
            <Icon name="question" />
            {t("quiz.why")}
          </summary>
          <p>{step.why}</p>
        </details>
      )}
      {last && <p className="hint" style={{ marginTop: "1rem" }}>{t("risk.ageFromProfile")}</p>}
      <div className="quiz-nav">
        {at > 0 ? (
          <button type="button" className="btn ghost" onClick={() => setIndex(at - 1)}>
            <Icon name="back" />
            {t("quiz.back")}
          </button>
        ) : (
          <Link className="btn ghost" to="/patient/risk">
            <Icon name="back" />
            {t("quiz.back")}
          </Link>
        )}
        <button className="btn" disabled={busy || !step.answered}>
          {last ? (busy ? t("common.loading") : t("risk.calculate")) : t("quiz.next")}
        </button>
      </div>
      {error && (
        <p className="error" role="alert" style={{ marginTop: "1rem" }}>
          {error}
        </p>
      )}
    </form>
  );
}

export function Legend({ a }: { a: Assessment }) {
  const { t } = useTranslation();
  return (
    <div className="legend">
      <div>
        <i className={a.level} />
        {t("dial.you", { value: fmtPct(a.five_year_risk) })}
      </div>
      <div>
        <i className="avg" />
        {t("dial.avg", { value: fmtPct(a.avg_five_year_risk) })}
      </div>
    </div>
  );
}

/** "In 1,5 times higher than average for your age": the comparison in words, not two decimals. */
export function Ratio({ a }: { a: Assessment }) {
  const { t } = useTranslation();
  const r = riskRatio(a.five_year_risk, a.avg_five_year_risk);
  if (!r) return null;
  // Russian: "в 2 раза", "в 8,5 раза", but "в 5 раз" (whole numbers from five up)
  const many = r.key !== "same" && !/[.,]/.test(r.x) && Number(r.x) >= 5;
  return <p className="ratio">{t(`dial.ratio.${r.key}${many ? "Many" : ""}`, { x: r.x })}</p>;
}

/** The patient's upcoming visit, if she has one (or null while unknown / none). */
function useActiveVisit() {
  const [visit, setVisit] = useState<Appointment | null>(null);
  useEffect(() => {
    api<Appointment[]>("/me/appointments/").then(
      (list) => setVisit((Array.isArray(list) && activeAppointment(list)) || null),
      () => setVisit(null),
    );
  }, []);
  return visit;
}

export function ResultView({ a }: { a: Assessment }) {
  const { t } = useTranslation();
  const numeric = a.level !== "refer" && a.five_year_risk !== null;
  const visit = useActiveVisit();
  return (
    <>
      <section className="stall">
        <div className="risk-top">
          <Dial
            level={a.level}
            value={a.five_year_risk}
            average={a.avg_five_year_risk}
            label={numeric ? `${t("risk.fiveYear")}: ${fmtPct(a.five_year_risk)}` : t(`risk.level.${a.level}`)}
          />
          <div className="what">
            <span className="small muted">{fmtDate(a.created_at)}</span>
            <span className={`chip ${a.level}`}>{t(`risk.level.${a.level}`)}</span>
            {numeric && (
              <>
                <span className="label">{t("risk.fiveYear")}</span>
                <Legend a={a} />
              </>
            )}
          </div>
        </div>
        {numeric && (
          <div style={{ marginTop: "1.25rem" }}>
            <Ratio a={a} />
          </div>
        )}
        <p className="explain" style={numeric ? { marginTop: "0.5rem" } : undefined}>
          {numeric
            ? t(`risk.explain.${a.level}`, {
                five: fmtPct(a.five_year_risk),
                per: Math.round((a.five_year_risk ?? 0) * 10),
              })
            : t(`risk.refer.${a.refer_reason}`)}
        </p>
        {numeric && (
          <div className="figures">
            <div>
              <div className="figure">{fmtPct(a.lifetime_risk)}</div>
              <div className="label">{t("risk.lifetime")}</div>
              <div className="avg">{t("risk.average", { value: fmtPct(a.avg_lifetime_risk) })}</div>
            </div>
          </div>
        )}
      </section>
      <section className={visit ? "next calm" : "next"}>
        <h2>{t("risk.recommendationTitle")}</h2>
        <p>{t(`risk.rec.${a.recommendation}`)}</p>
        {visit ? (
          <>
            <p className="ratio" style={{ color: "var(--ink)" }}>
              {t("risk.booked", { date: fmtDateTime(visit.starts_at) })}
            </p>
            <Link className="btn ghost" to="/patient/visits">
              {t("next.visit.action")}
            </Link>
          </>
        ) : (
          <Link className="btn ink" to="/patient/visits">
            {t("next.book")}
          </Link>
        )}
      </section>
      <p className="note">{t("risk.modelNote")}</p>
    </>
  );
}

export function ResultPage() {
  const { t } = useTranslation();
  const { id } = useParams();
  const [a, setA] = useState<Assessment | null>(null);
  const [error, setError] = useState("");
  useEffect(() => {
    api<Assessment>(`/risk/assessments/${id}/`).then(setA, () => setError(t("common.error")));
  }, [id, t]);
  if (error) return <p className="stall error">{error}</p>;
  if (!a) return <p className="stall empty">{t("common.loading")}</p>;
  return (
    <div className="stack">
      <ResultView a={a} />
      <Link className="btn ghost" to="/patient/risk">
        <Icon name="back" />
        {t("risk.back")}
      </Link>
    </div>
  );
}

export function History({ items }: { items: Assessment[] }) {
  const { t } = useTranslation();
  if (items.length === 0) return <p className="empty">{t("common.empty")}</p>;
  return (
    <ul className="history">
      {items.map((a) => (
        <li key={a.id}>
          <Link to={`/patient/risk/${a.id}`}>
            <span>
              <b>{fmtDate(a.created_at)}</b>
              <br />
              <span className="small muted">
                {a.five_year_risk !== null ? `${t("risk.fiveYear")}: ${fmtPct(a.five_year_risk)}` : t("risk.noNumber")}
              </span>
            </span>
            <span className={`chip ${a.level}`}>{t(`risk.level.${a.level}`)}</span>
            <Icon name="chevron" />
          </Link>
        </li>
      ))}
    </ul>
  );
}
