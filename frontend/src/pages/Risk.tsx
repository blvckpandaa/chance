import { useEffect, useState, type FormEvent } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { api, errorText } from "../api";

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

function NumberOrUnknown({
  id,
  label,
  value,
  onChange,
  min,
  max,
}: {
  id: string;
  label: string;
  value: number | null;
  onChange: (v: number | null) => void;
  min: number;
  max: number;
}) {
  const { t } = useTranslation();
  const unknown = value === null;
  return (
    <div>
      <label htmlFor={id}>{label}</label>
      <div className="row tight">
        <input
          id={id}
          type="number"
          min={min}
          max={max}
          disabled={unknown}
          value={unknown ? "" : value}
          onChange={(e) => onChange(e.target.value === "" ? min : Number(e.target.value))}
          required={!unknown}
        />
        <label className="check inline">
          <input
            type="checkbox"
            checked={unknown}
            onChange={(e) => onChange(e.target.checked ? null : min)}
          />
          <span>{t("risk.dontKnow")}</span>
        </label>
      </div>
    </div>
  );
}

function Choice<T extends string>({
  name,
  label,
  value,
  options,
  onChange,
}: {
  name: string;
  label: string;
  value: T;
  options: { value: T; label: string }[];
  onChange: (v: T) => void;
}) {
  return (
    <fieldset className="choice">
      <legend>{label}</legend>
      {options.map((o) => (
        <label key={o.value} className="check inline">
          <input
            type="radio"
            name={name}
            checked={value === o.value}
            onChange={() => onChange(o.value)}
          />
          <span>{o.label}</span>
        </label>
      ))}
    </fieldset>
  );
}

export function Questionnaire() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [hadCancer, setHadCancer] = useState<"yes" | "no">("no");
  const [brca, setBrca] = useState<YNU>("no");
  const [menarche, setMenarche] = useState<number | null>(13);
  const [firstBirth, setFirstBirth] = useState<"age" | "none" | "unknown">("age");
  const [ageFirstBirth, setAgeFirstBirth] = useState(24);
  const [relatives, setRelatives] = useState<number | null>(0);
  const [biopsies, setBiopsies] = useState<number | null>(0);
  const [hyperplasia, setHyperplasia] = useState<YNU>("unknown");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const ynu = (["yes", "no", "unknown"] as const).map((v) => ({ value: v, label: t(`risk.${v}`) }));

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const res = await api<Assessment>("/risk/assessments/", {
        method: "POST",
        body: {
          had_breast_cancer: hadCancer === "yes",
          brca,
          age_menarche: menarche,
          first_birth: firstBirth,
          age_first_birth: firstBirth === "age" ? ageFirstBirth : null,
          relatives,
          biopsies,
          hyperplasia: biopsies ? hyperplasia : "unknown",
        },
      });
      navigate(`/patient/risk/${res.id}`);
    } catch (err) {
      setError(errorText(err, t("common.error")));
    } finally {
      setBusy(false);
    }
  };

  return (
    <form className="card" onSubmit={submit}>
      <h1>{t("risk.title")}</h1>
      <p className="muted">{t("risk.intro")}</p>
      <Choice
        name="had_cancer"
        label={`1. ${t("risk.q.history")}`}
        value={hadCancer}
        options={[
          { value: "yes", label: t("risk.yes") },
          { value: "no", label: t("risk.no") },
        ]}
        onChange={setHadCancer}
      />
      <Choice name="brca" label={`2. ${t("risk.q.brca")}`} value={brca} options={ynu} onChange={setBrca} />
      <NumberOrUnknown
        id="menarche"
        label={`3. ${t("risk.q.menarche")}`}
        value={menarche}
        onChange={setMenarche}
        min={7}
        max={20}
      />
      <Choice
        name="first_birth"
        label={`4. ${t("risk.q.firstBirth")}`}
        value={firstBirth}
        options={[
          { value: "age", label: t("risk.firstBirthAge") },
          { value: "none", label: t("risk.noBirths") },
          { value: "unknown", label: t("risk.dontKnow") },
        ]}
        onChange={setFirstBirth}
      />
      {firstBirth === "age" && (
        <>
          <label htmlFor="afb">{t("risk.q.firstBirthAge")}</label>
          <input
            id="afb"
            type="number"
            min={10}
            max={60}
            value={ageFirstBirth}
            onChange={(e) => setAgeFirstBirth(Number(e.target.value))}
            required
          />
        </>
      )}
      <NumberOrUnknown
        id="relatives"
        label={`5. ${t("risk.q.relatives")}`}
        value={relatives}
        onChange={setRelatives}
        min={0}
        max={10}
      />
      <NumberOrUnknown
        id="biopsies"
        label={`6. ${t("risk.q.biopsies")}`}
        value={biopsies}
        onChange={setBiopsies}
        min={0}
        max={20}
      />
      {Boolean(biopsies) && (
        <Choice
          name="hyperplasia"
          label={`7. ${t("risk.q.hyperplasia")}`}
          value={hyperplasia}
          options={ynu}
          onChange={setHyperplasia}
        />
      )}
      <p className="muted small">{t("risk.ageFromProfile")}</p>
      <button className="btn" disabled={busy}>
        {t("risk.calculate")}
      </button>
      {error && <p className="error">{error}</p>}
    </form>
  );
}

export function ResultView({ a }: { a: Assessment }) {
  const { t } = useTranslation();
  return (
    <section className="card">
      <p className="muted small">{new Date(a.created_at).toLocaleDateString()}</p>
      <h1>
        {t("risk.yourLevel")}: <span className={`badge ${a.level}`}>{t(`risk.level.${a.level}`)}</span>
      </h1>
      {a.level === "refer" ? (
        <p>{t(`risk.refer.${a.refer_reason}`)}</p>
      ) : (
        <>
          <div className="grid stats">
            <div>
              <div className="stat">{a.five_year_risk}%</div>
              <div className="muted">{t("risk.fiveYear")}</div>
              <div className="small muted">
                {t("risk.average", { value: a.avg_five_year_risk })}
              </div>
            </div>
            <div>
              <div className="stat">{a.lifetime_risk}%</div>
              <div className="muted">{t("risk.lifetime")}</div>
              <div className="small muted">
                {t("risk.average", { value: a.avg_lifetime_risk })}
              </div>
            </div>
          </div>
          <p>{t(`risk.explain.${a.level}`, { five: a.five_year_risk, per: Math.round((a.five_year_risk ?? 0) * 10) })}</p>
        </>
      )}
      <h2>{t("risk.recommendationTitle")}</h2>
      <p>{t(`risk.rec.${a.recommendation}`)}</p>
      <p className="muted small">{t("risk.modelNote")}</p>
    </section>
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
  if (error) return <p className="error">{error}</p>;
  if (!a) return <p>{t("common.loading")}</p>;
  return (
    <>
      <ResultView a={a} />
      <Link to="/patient">{t("risk.back")}</Link>
    </>
  );
}

export function History() {
  const { t } = useTranslation();
  const [items, setItems] = useState<Assessment[] | null>(null);
  useEffect(() => {
    api<{ results: Assessment[] }>("/risk/assessments/").then(
      (d) => setItems(d.results),
      () => setItems([]),
    );
  }, []);
  if (!items) return null;
  return (
    <section className="card">
      <h2>{t("risk.history")}</h2>
      {items.length === 0 ? (
        <p className="muted">{t("common.empty")}</p>
      ) : (
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>{t("risk.date")}</th>
                <th>{t("risk.levelCol")}</th>
                <th>{t("risk.fiveYear")}</th>
                <th>{t("risk.lifetime")}</th>
              </tr>
            </thead>
            <tbody>
              {items.map((a) => (
                <tr key={a.id}>
                  <td>
                    <Link to={`/patient/risk/${a.id}`}>
                      {new Date(a.created_at).toLocaleDateString()}
                    </Link>
                  </td>
                  <td>
                    <span className={`badge ${a.level}`}>{t(`risk.level.${a.level}`)}</span>
                  </td>
                  <td>{a.five_year_risk ?? "—"}{a.five_year_risk !== null && "%"}</td>
                  <td>{a.lifetime_risk ?? "—"}{a.lifetime_risk !== null && "%"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
