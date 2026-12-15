import { useEffect, useState, type ReactNode } from "react";
import { Link, NavLink, Route, Routes, useLocation, useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { api } from "../../lib/api";
import { useAuth } from "../../lib/auth";
import { DemoNotice, LangSwitch, Wordmark } from "../../components/Brand";
import RiskSummary from "./RiskSummary";
import Icon, { type IconName } from "../../components/Icon";
import { fmtBig, fmtDate } from "../../lib/format";
import { activeAppointment, type Appointment } from "../../lib/appointments";
import AppointmentsCard, { JourneyBar, VisitSummary } from "./Appointments";
import MyResults, { ResultItem, type MyMammogram } from "./MyResults";
import ProfileForm from "./ProfileForm";
import { History, Questionnaire, ResultPage, ResultView, type Assessment } from "./Risk";
import Reminders, { type Screening } from "./Screening";

const TABS: { to: string; key: string; icon: IconName; end?: boolean }[] = [
  { to: "/patient", key: "home", icon: "home", end: true },
  { to: "/patient/risk", key: "risk", icon: "rings" },
  { to: "/patient/visits", key: "visits", icon: "calendar" },
  { to: "/patient/profile", key: "profile", icon: "user" },
];

function Shell({ title, lead, children }: { title: string; lead?: string; children: ReactNode }) {
  const { t } = useTranslation();
  const { logout } = useAuth();
  const navigate = useNavigate();
  return (
    <>
      <header className="patient-head">
        <div className="patient-bar">
          <Wordmark to="/patient" />
          <nav className="tabbar" aria-label={t("nav.patient")}>
            {TABS.map((tab) => (
              <NavLink key={tab.key} to={tab.to} end={tab.end}>
                <Icon name={tab.icon} />
                {t(`nav.${tab.key}`)}
              </NavLink>
            ))}
          </nav>
          <div className="patient-tools">
            <LangSwitch />
            <button
              type="button"
              className="icon-btn"
              aria-label={t("nav.logout")}
              title={t("nav.logout")}
              onClick={() => {
                logout();
                navigate("/");
              }}
            >
              <Icon name="logout" />
            </button>
          </div>
        </div>
      </header>
      <main className="p-main">
        <div className="greeting">
          <DemoNotice />
          <h1>{title}</h1>
          {lead && <p>{lead}</p>}
        </div>
        {children}
        <p className="p-foot"><Icon name="info" />{t("app.disclaimer")}</p>
      </main>
    </>
  );
}

interface HomeData {
  latest: Assessment | null;
  screening: Screening | null;
  results: MyMammogram[];
  appointments: Appointment[];
}

function useHomeData(): HomeData | null {
  const [data, setData] = useState<HomeData | null>(null);
  useEffect(() => {
    const safe = <T,>(p: Promise<T>, fallback: T) => p.catch(() => fallback);
    void Promise.all([
      safe(api<{ results: Assessment[] }>("/risk/assessments/"), { results: [] }),
      safe(api<Screening | null>("/me/screening/"), null),
      safe(api<MyMammogram[]>("/me/mammograms/"), []),
      safe(api<Appointment[]>("/me/appointments/"), []),
    ]).then(([a, screening, results, appointments]) =>
      setData({
        latest: a?.results?.[0] ?? null,
        screening: screening && "next_due" in screening ? screening : null,
        results: Array.isArray(results)
          ? [...results].sort((x, y) => y.study_date.localeCompare(x.study_date))
          : [],
        appointments: Array.isArray(appointments) ? appointments : [],
      }),
    );
  }, []);
  return data;
}

type Next =
  | { kind: "profile" }
  | { kind: "risk" }
  | { kind: "followup"; referral: MyMammogram; visit?: Appointment }
  | { kind: "visit"; visit: Appointment }
  | { kind: "refer"; rec: string }
  | { kind: "talk"; date?: string }
  | { kind: "due"; date: string }
  | { kind: "wait" };

/**
 * The one thing she should do next. A doctor's finding outranks everything (even before a
 * questionnaire); a high risk without a visit means "talk to a doctor", not "wait a year".
 */
function pickNext(ready: boolean, d: HomeData): Next {
  const visit = activeAppointment(d.appointments);
  const referral = d.results.find((m) => m.followup_open);
  if (referral) {
    const linked = visit?.followup === referral.id && visit.clinic === referral.clinic;
    return { kind: "followup", referral, visit: linked ? visit : undefined };
  }
  if (!ready) return { kind: "profile" };
  if (!d.latest) return { kind: "risk" };
  if (visit) return { kind: "visit", visit };
  if (d.latest.level === "refer") return { kind: "refer", rec: d.latest.recommendation };
  if (d.latest.level === "high") return { kind: "talk", date: d.screening?.next_due ?? undefined };
  if (d.screening?.next_due) return { kind: "due", date: d.screening.next_due };
  return { kind: "wait" };
}

function NextStep({ next }: { next: Next }) {
  const { t } = useTranslation();
  switch (next.kind) {
    case "profile":
      return (
        <section className="next">
          <h2>{t("next.profile.title")}</h2>
          <p>{t("profile.fillFirst")}</p>
          <Link className="btn" to="/patient/profile">
            {t("next.profile.action")}
          </Link>
        </section>
      );
    case "risk":
      return (
        <section className="next">
          <h2>{t("next.risk.title")}</h2>
          <p>{t("next.risk.text")}</p>
          <Link className="btn" to="/patient/risk/new">
            {t("home.cta")}
          </Link>
        </section>
      );
    case "followup":
      return next.visit ? (
        <section className="next">
          <h2>{t("next.followup.title")}</h2>
          <p>{t("next.followup.booked")}:</p>
          <div className="date">{fmtBig(next.visit.starts_at)}</div>
          <VisitSummary a={next.visit} noDay />
          <p>{t("next.followup.bring")}</p>
          <Link className="btn" to="/patient/visits">
            {t("next.visit.action")}
          </Link>
        </section>
      ) : (
        <section className="next">
          <h2>{t("next.followup.title")}</h2>
          <p>{t("next.followup.text")}</p>
          <Link className="btn" to="/patient/visits" state={{ followup: next.referral.id }}>
            {t("next.book")}
          </Link>
        </section>
      );
    case "visit":
      return (
        <section className="next calm">
          <h2>{t("next.visit.title")}</h2>
          <div className="date">{fmtBig(next.visit.starts_at)}</div>
          <VisitSummary a={next.visit} noDay />
          <Link className="btn ghost" to="/patient/visits">
            {t("next.visit.action")}
          </Link>
        </section>
      );
    case "talk":
      return (
        <section className="next">
          <h2>{t("next.talk.title")}</h2>
          <p>{t("next.talk.text")}</p>
          {next.date && <p className="small">{t("next.talk.due", { date: fmtBig(next.date) })}</p>}
          <Link className="btn" to="/patient/visits">
            {t("next.book")}
          </Link>
        </section>
      );
    case "refer":
      return (
        <section className="next">
          <h2>{t("next.refer.title")}</h2>
          <p>{t(`risk.rec.${next.rec}`)}</p>
          <Link className="btn" to="/patient/visits">
            {t("next.book")}
          </Link>
        </section>
      );
    case "due":
      return (
        <section className="next">
          <h2>{t("next.due.title")}</h2>
          <div className="date">{fmtBig(next.date)}</div>
          <p>{t("next.due.text")}</p>
          <Link className="btn" to="/patient/visits">
            {t("next.book")}
          </Link>
        </section>
      );
    default:
      return (
        <section className="next calm">
          <h2>{t("next.wait.title")}</h2>
          <p>{t("screening.noSchedule")}</p>
        </section>
      );
  }
}

function RiskCard({ a }: { a: Assessment | null }) {
  const { t } = useTranslation();
  return (
    <section className="stall risk-card">
      <RiskSummary a={a} />
      {a && (
        <div className="more">
          <span className="small muted">{fmtDate(a.created_at)}</span>
          <Link to={`/patient/risk/${a.id}`}>{t("riskSummary.details")}</Link>
        </div>
      )}
    </section>
  );
}

function Home() {
  const { t } = useTranslation();
  const { user } = useAuth();
  const p = user?.profile;
  const ready = Boolean(p?.consent_given && p?.birth_date);
  const data = useHomeData();
  const title = p?.first_name ? t("patient.hello", { name: p.first_name }) : t("nav.patient");

  if (!data) {
    return (
      <Shell title={title}>
        <p className="stall empty">{t("common.loading")}</p>
      </Shell>
    );
  }
  const next = pickNext(ready, data);
  const active = activeAppointment(data.appointments);
  // a visit already shown inside the next-step card is not repeated below
  const visit = next.kind === "visit" || (next.kind === "followup" && next.visit) ? null : active;
  const lastResult = next.kind === "followup" ? next.referral : data.results[0];
  const result = lastResult && (
    <section className="stall">
      <div className="stall-head">
        <h2>{next.kind === "followup" ? t("results.title") : t("results.last")}</h2>
        <Link to="/patient/visits">{t("results.all")}</Link>
      </div>
      <ResultItem m={lastResult} visit={active} />
    </section>
  );
  const journey = ready && (
    <section className="stall">
      <h2>{t("journey.title")}</h2>
      <JourneyBar />
    </section>
  );
  const risk = ready && <RiskCard a={data.latest} />;

  // After a doctor's finding, her result and what to do about it lead; the risk estimate steps back.
  if (next.kind === "followup") {
    return (
      <Shell title={title}>
        <div className="p-home">
          <div className="col">
            <NextStep next={next} />
            {result}
            {visit && <section className="stall"><VisitSummary a={visit} withDate /></section>}
          </div>
          <div className="col">
            {journey}
            {risk}
          </div>
        </div>
      </Shell>
    );
  }
  return (
    <Shell title={title}>
      <div className="p-home">
        <div className="col">
          {risk}
          <NextStep next={next} />
        </div>
        <div className="col">
          {journey}
          {visit && (
            <section className="stall">
              <h2>{t("next.visit.title")}</h2>
              <VisitSummary a={visit} withDate />
            </section>
          )}
          {result}
        </div>
      </div>
    </Shell>
  );
}

function RiskOverview() {
  const { t } = useTranslation();
  const { user } = useAuth();
  const ready = Boolean(user?.profile?.consent_given && user?.profile?.birth_date);
  const [items, setItems] = useState<Assessment[] | null>(null);
  useEffect(() => {
    api<{ results: Assessment[] }>("/risk/assessments/").then(
      (d) => setItems(d.results),
      () => setItems([]),
    );
  }, []);
  return (
    <Shell title={t("nav.riskTitle")} lead={t("risk.pageLead")}>
      <div className="stack">
        {!ready ? (
          <NextStep next={{ kind: "profile" }} />
        ) : items === null ? (
          <p className="stall empty">{t("common.loading")}</p>
        ) : items.length === 0 ? (
          <NextStep next={{ kind: "risk" }} />
        ) : (
          <>
            <ResultView a={items[0]} />
            <section className="stall">
              <div className="stall-head">
                <h2>{t("risk.history")}</h2>
                <Link className="btn ghost sm" to="/patient/risk/new">
                  {t("risk.again")}
                </Link>
              </div>
              <History items={items} />
            </section>
          </>
        )}
      </div>
    </Shell>
  );
}

function Visits() {
  const { t } = useTranslation();
  const { state } = useLocation();
  const [results, setResults] = useState<MyMammogram[] | null>();
  const [visit, setVisit] = useState<Appointment>();
  useEffect(() => {
    api<MyMammogram[]>("/me/mammograms/").then(setResults, () => setResults(null));
  }, []);
  return (
    <Shell title={t("nav.visitsTitle")}>
      <div className="visits-layout">
        {results === undefined ? <p>{t("common.loading")}</p> : (
          <>
            <AppointmentsCard
              referrals={results?.filter((m) => m.followup_open)}
              selectedId={state?.followup}
              onVisit={setVisit}
            />
            <MyResults items={results} visit={visit} />
          </>
        )}
      </div>
    </Shell>
  );
}

function Profile() {
  const { t } = useTranslation();
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const ready = Boolean(user?.profile?.consent_given && user?.profile?.birth_date);
  // remembered at first render: only a profile completed just now leads on to the questionnaire
  const [wasReady] = useState(ready);
  return (
    <Shell title={t("profile.title")}>
      <div className="stack">
        <ProfileForm />
        {ready && !wasReady && (
          <section className="next">
            <h2>{t("profile.nextStep")}</h2>
            <Link className="btn" to="/patient/risk/new">
              {t("home.cta")}
            </Link>
          </section>
        )}
        <Reminders />
        <button
          type="button"
          className="btn danger block"
          onClick={() => {
            logout();
            navigate("/");
          }}
        >
          <Icon name="logout" />
          {t("nav.logout")}
        </button>
      </div>
    </Shell>
  );
}

export default function PatientHome() {
  const { t } = useTranslation();
  return (
    <Routes>
      <Route index element={<Home />} />
      <Route path="risk" element={<RiskOverview />} />
      <Route
        path="risk/new"
        element={
          <Shell title={t("risk.title")}>
            <Questionnaire />
          </Shell>
        }
      />
      <Route
        path="risk/:id"
        element={
          <Shell title={t("risk.resultTitle")}>
            <ResultPage />
          </Shell>
        }
      />
      <Route path="visits" element={<Visits />} />
      <Route path="profile" element={<Profile />} />
    </Routes>
  );
}
