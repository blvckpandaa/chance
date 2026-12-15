import { useEffect, useState, type ReactNode } from "react";
import { Link, Navigate, NavLink, Route, Routes, useLocation } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { api } from "../../lib/api";
import { useAuth } from "../../lib/auth";
import { AccountMenu } from "../../components/Account";
import { readStart, startPath } from "../../lib/start";
import { Bloom, DemoNotice, Wordmark } from "../../components/Brand";
import RiskSummary from "./RiskSummary";
import Icon, { type IconName } from "../../components/Icon";
import { fmtBig, fmtDate, fmtDayHeading, fmtMonthDay, fmtTime } from "../../lib/format";
import { activeAppointment, type Appointment } from "../../lib/appointments";
import AppointmentsCard, { JourneyBar, VisitSummary } from "./Appointments";
import MyResults, { ResultItem, type MyMammogram } from "./MyResults";
import ProfileForm from "./ProfileForm";
import { History, Questionnaire, ResultPage, ResultView, type Assessment } from "./Risk";
import Reminders, { type Screening } from "./Screening";
import { DirectoryLink } from "../Directory";

const TABS: { to: string; key: string; icon: IconName; end?: boolean }[] = [
  { to: "/patient", key: "home", icon: "home", end: true },
  { to: "/patient/risk", key: "risk", icon: "heart" },
  { to: "/patient/visits", key: "visits", icon: "calendar" },
  { to: "/patient/profile", key: "profile", icon: "user" },
];

function Shell({ title, lead, children, home = false, demoInPlan = false }: {
  title: string; lead?: string; children: ReactNode; home?: boolean; demoInPlan?: boolean;
}) {
  const { t } = useTranslation();
  return (
    <div className={home ? "patient patient-home" : "patient"}>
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
            <Link className="reminder-link" to="/patient/profile/reminders" aria-label={t("patient.plan.bell")}>
              <Icon name="bell" />
            </Link>
            <AccountMenu />
          </div>
        </div>
      </header>
      <main className="p-main">
        <div className="greeting">
          <div>
            {title !== t("nav.patient") && <span className="patient-label">{t("nav.patient")}</span>}
            <h1>{title}</h1>
            {lead && <p>{lead}</p>}
            {home && !demoInPlan && <DemoNotice />}
          </div>
          {home && <Bloom />}
        </div>
        {!home && <DemoNotice />}
        {children}
        <p className="p-foot"><Icon name="info" />{t("app.disclaimer")}</p>
      </main>
    </div>
  );
}

interface HomeData {
  latest: Assessment | null;
  screening: Screening | null;
  results: MyMammogram[];
  appointments: Appointment[];
}

function useHomeData(consent: boolean): HomeData | null {
  const [data, setData] = useState<HomeData | null>(null);
  useEffect(() => {
    const safe = <T,>(p: Promise<T>, fallback: T) => p.catch(() => fallback);
    void Promise.all([
      consent ? safe(api<{ results: Assessment[] }>("/risk/assessments/"), { results: [] }) : null,
      consent ? safe(api<Screening | null>("/me/screening/"), null) : null,
      safe(api<MyMammogram[]>("/me/mammograms/"), []),
      consent ? safe(api<Appointment[]>("/me/appointments/"), []) : [],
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
  }, [consent]);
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
  if (visit) return { kind: "visit", visit };
  if (!ready) return { kind: "profile" };
  if (!d.latest) return { kind: "risk" };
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
    case "visit": {
      const a = next.visit;
      const confirmed = a.status === "confirmed";
      return (
        <section className="next booked-visit">
          <div className="visit-status">
            <Icon name={confirmed ? "check" : "clock"} />
            {t(confirmed ? "patient.plan.confirmed" : "patient.plan.booked")}
          </div>
          <h2>
            <time dateTime={a.starts_at}>
              {t("patient.plan.when", { day: fmtMonthDay(a.starts_at), time: fmtTime(a.starts_at) })}
            </time>
          </h2>
          <p>{a.clinic_name}{a.clinic_address && `, ${a.clinic_address}`}</p>
          <Link className="btn" to="/patient/visits">
            {t("patient.plan.details")}<Icon name="forward" />
          </Link>
        </section>
      );
    }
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

type Step = { title: string; text: string; icon: IconName; to?: string; followup?: number; state?: "done" | "current" };

function Plan({ data, visit, referral }: {
  data: HomeData; visit?: Appointment; referral?: MyMammogram;
}) {
  const { t } = useTranslation();
  const { user } = useAuth();
  const lastVisit = data.appointments.find((a) => a.status === "completed");
  const steps: Step[] = [
    data.latest
      ? { title: t("patient.plan.done"), text: t("patient.plan.risk"), icon: "check", state: "done", to: "/patient/risk" }
      : { title: t("patient.plan.start"), text: t("landing.actions.risk.hint"), icon: "heart", to: startPath(user, "risk") },
    {
      title: t(visit || !lastVisit ? "patient.plan.visit" : "patient.plan.attended"),
      text: visit ? fmtDayHeading(visit.starts_at) : lastVisit ? fmtDate(lastVisit.starts_at) : t("patient.plan.choose"),
      icon: !visit && lastVisit ? "check" : "calendar",
      state: visit ? "current" : lastVisit ? "done" : undefined,
      to: startPath(user, "visit"),
    },
    {
      title: t("patient.plan.complete"),
      text: t(data.results.length ? "patient.plan.results" : "patient.plan.later"),
      icon: "file",
      state: data.results.length ? "done" : undefined,
      to: data.results.length ? "/patient/visits/results" : undefined,
    },
  ];
  if (referral) {
    const linked = visit?.followup === referral.id && visit.clinic === referral.clinic;
    steps.push({
      title: t("patient.plan.again"), icon: "doctorVisit", state: "current",
      text: linked ? t("patient.plan.details") : t("next.book"), to: "/patient/visits", followup: referral.id,
    });
  }
  return (
    <section className="care-plan">
      <h2>{t("patient.plan.title")}</h2>
      <ol>
        {steps.map(({ title, text, icon, to, state, followup }) => {
          const content = (
            <>
              <span className="step-icon"><Icon name={icon} /></span>
              <span className="step-info"><b>{title}</b><small>{text}</small></span>
              {to && <Icon name="chevron" />}
            </>
          );
          return (
            <li key={title} className={state}>
              {to ? (
                <Link to={to} state={followup ? { followup } : undefined}>{content}</Link>
              ) : <div>{content}</div>}
            </li>
          );
        })}
      </ol>
    </section>
  );
}

function Home() {
  const { t } = useTranslation();
  const { user } = useAuth();
  const p = user?.profile;
  const ready = Boolean(p?.consent_given && p?.birth_date);
  const data = useHomeData(Boolean(p?.consent_given));
  const title = p?.first_name ? t("patient.hello", { name: p.first_name }) : t("nav.patient");
  const action = data && pickNext(ready, data);
  const visit = data ? activeAppointment(data.appointments) : undefined;
  const referral = action?.kind === "followup" ? action.referral : undefined;
  const last = referral ?? data?.results[0];
  const separateVisit = visit && action?.kind !== "visit" && !(action?.kind === "followup" && action.visit);
  return (
    <Shell title={title} lead={t("patient.plan.lead")} home demoInPlan={action?.kind === "visit"}>
      {!data || !action ? <p className="stall empty">{t("common.loading")}</p> : (
        <div className="p-home">
          <div className="col plan-col">
            <NextStep next={action} />
            {separateVisit && <section className="stall"><VisitSummary a={visit} withDate /></section>}
            <Plan data={data} visit={visit} referral={referral} />
            {action.kind === "visit" && <DemoNotice />}
          </div>
          <div className="col info-col">
            <DirectoryLink />
            {last && (
              <section className="stall">
                <div className="stall-head">
                  <h2>{t(referral ? "results.title" : "results.last")}</h2>
                  <Link to="/patient/visits/results">{t("results.all")}</Link>
                </div>
                <ResultItem m={last} visit={visit} />
              </section>
            )}
            {ready && data.latest && <RiskCard a={data.latest} />}
            {ready && (
              <section className="stall">
                <h2>{t("journey.title")}</h2>
                <JourneyBar />
              </section>
            )}
          </div>
        </div>
      )}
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

function Visits({ resultsFirst = false }: { resultsFirst?: boolean }) {
  const { t } = useTranslation();
  const { user } = useAuth();
  const { state } = useLocation();
  const [results, setResults] = useState<MyMammogram[] | null>();
  const [visit, setVisit] = useState<Appointment>();
  useEffect(() => {
    api<MyMammogram[]>("/me/mammograms/").then(setResults, () => setResults(null));
  }, []);
  const booking = user?.profile?.consent_given ? (
    <AppointmentsCard
      key="booking" referrals={results?.filter((m) => m.followup_open)}
      selectedId={state?.followup} onVisit={setVisit}
    />
  ) : (
    <section key="consent" className="next">
      <h2>{t("next.profile.title")}</h2>
      <p>{t("profile.fillFirst")}</p>
      <Link className="btn" to="/patient/profile?start=visit">{t("next.profile.action")}</Link>
    </section>
  );
  const reports = results !== undefined && <MyResults key="reports" items={results} visit={visit} />;
  return (
    <Shell title={t(resultsFirst ? "landing.actions.results.title" : "nav.visitsTitle")}>
      {!resultsFirst && !state?.followup && <DirectoryLink />}
      <div className="visits-layout">
        {results === undefined ? <p>{t("common.loading")}</p> : resultsFirst ? [reports, booking] : [booking, reports]}
      </div>
    </Shell>
  );
}

function Profile() {
  const { t } = useTranslation();
  const { user, logout } = useAuth();
  const ready = Boolean(user?.profile?.consent_given && user?.profile?.birth_date);
  // remembered at first render: only a profile completed just now leads on to the questionnaire
  const [wasReady] = useState(ready);
  const task = readStart(useLocation().search);
  if (task && user && (ready || (task === "visit" && user.profile?.consent_given))) {
    return <Navigate to={startPath(user, task)} replace />;
  }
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
        {user?.profile?.consent_given && <Reminders />}
        <button
          type="button"
          className="btn danger block"
          onClick={logout}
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
  const { user } = useAuth();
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
      <Route path="visits/results" element={<Visits resultsFirst />} />
      <Route path="profile/reminders" element={
        user?.profile?.consent_given
          ? <Shell title={t("patient.plan.bell")}><Reminders /></Shell>
          : <Navigate to="/patient/profile" replace />
      } />
      <Route path="profile" element={<Profile />} />
    </Routes>
  );
}
