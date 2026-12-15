import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { LanguageMenu } from "../components/Account";
import { Tulip, Wordmark } from "../components/Brand";
import Icon from "../components/Icon";
import { startPath } from "../lib/start";
import { useInViewOnce } from "../lib/useInViewOnce";
import { useAuth } from "../lib/auth";
import consultation from "../assets/consultation.webp";
import consultationSmall from "../assets/consultation-small.webp";
import LandingTour from "./LandingTour";

const navigation = [
  ["steps", "how"],
  ["questions", "questions"],
] as const;

function LandingHeader({ destination }: { destination: string }) {
  const { t } = useTranslation();
  const { user } = useAuth();
  const [open, setOpen] = useState(false);
  const menuButton = useRef<HTMLButtonElement>(null);
  const menu = useRef<HTMLElement>(null);

  useEffect(() => {
    if (!open) return;
    menu.current?.querySelector("a")?.focus({ preventScroll: true });
    const dismiss = (event: Event) => {
      const target = event.target as Node;
      if (!menu.current?.contains(target) && !menuButton.current?.contains(target)) setOpen(false);
    };
    const escape = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpen(false);
        menuButton.current?.focus();
      }
    };
    document.addEventListener("pointerdown", dismiss);
    document.addEventListener("focusin", dismiss);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("pointerdown", dismiss);
      document.removeEventListener("focusin", dismiss);
      document.removeEventListener("keydown", escape);
    };
  }, [open]);

  return (
    <header className="public-head">
      <div className="public-bar">
        <Wordmark to="#top" />
        <nav id="landing-nav" ref={menu} className={open ? "is-open" : ""} aria-label={t("landing.menu")}>
          {navigation.map(([id, key]) => (
            <a key={id} href={`#${id}`} onClick={() => setOpen(false)}>{t(`landing.nav.${key}`)}</a>
          ))}
          {!user && <Link className="nav-staff" to="/login">{t("landing.staff")}</Link>}
        </nav>
        <LanguageMenu />
        <Link className="btn sign-in" to={destination}>
          {user ? t("landing.cabinet") : t("nav.login")}
          <Icon name="forward" />
        </Link>
        <button
          type="button" ref={menuButton} className="menu-trigger"
          aria-controls="landing-nav" aria-expanded={open}
          aria-label={t("landing.menu")} onClick={() => setOpen(!open)}
        >
          <span /><span />
        </button>
      </div>
    </header>
  );
}

const tasks = [
  ["risk", "heart"],
  ["visit", "calendar"],
  ["results", "file"],
] as const;

function StartChoices({ showStep }: { showStep: (step: number) => void }) {
  const { t } = useTranslation();
  const { user } = useAuth();
  const staff = user && user.role !== "patient";
  return (
    <section className="hero-stage" aria-labelledby="welcome">
      <div className="landing-hero">
        <Tulip />
        <div className="hero-copy">
          <h1 id="welcome">{t("landing.startTitle")}</h1>
          <p>{t("landing.lead")}</p>
          <div className="start-choices">
            {tasks.map(([key, icon]) => {
              const contents = (
                <>
                  <span className="choice-icon"><Icon name={icon} /></span>
                  <span className="choice-text">
                    <b>{t(`landing.actions.${key}.title`)}</b>
                    <small>{t(`landing.actions.${key}.hint`)}</small>
                  </span>
                  <span className="choice-go"><Icon name="forward" /></span>
                </>
              );
              // Staff can inspect the patient walkthrough without leaving their own session.
              return staff ? (
                <a key={key} href={key === "results" ? "#results" : "#steps"}
                  onClick={() => showStep(key === "visit" ? 1 : 0)}>
                  {contents}
                </a>
              ) : (
                <Link key={key} to={startPath(user, key)}>{contents}</Link>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}

function Consultation() {
  const { t } = useTranslation();
  const [list, seen] = useInViewOnce<HTMLUListElement>();
  return (
    <section className="consultation landing-width" id="results" aria-labelledby="results-title">
      <img
        src={consultation} srcSet={`${consultationSmall} 540w, ${consultation} 1040w`}
        sizes="(max-width: 48rem) min(86vw, 24rem), min(42vw, 32rem)"
        width="1040" height="833" alt="" loading="lazy" decoding="async"
      />
      <div>
        <h2 id="results-title">{t("landing.reportTitle")}</h2>
        <p>{t("landing.reportLead")}</p>
        <ul ref={list} data-seen={seen}>
          {(["image", "followup"] as const).map((key) => (
            <li key={key}>
              <Icon name={key === "image" ? "file" : "calendar"} />
              <div>
                <h3>{t(`landing.${key}.title`)}</h3>
                <p>{t(`landing.${key}.text`)}</p>
              </div>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

const topics = ["start", "data", "model", "answers", "booking", "reminders", "clinic"] as const;

function Questions() {
  const { t } = useTranslation();
  const [expanded, setExpanded] = useState<string | null>("start");
  return (
    <section className="questions landing-width" id="questions" aria-labelledby="faq-title">
      <div>
        <h2 id="faq-title">{t("landing.questions")}</h2>
        <p>{t("app.disclaimer")}</p>
      </div>
      <div className="answers">
        {topics.map((key) => {
          const open = expanded === key;
          return (
            <div className="answer" key={key}>
              <h3>
                <button
                  id={`ask-${key}`} type="button" aria-expanded={open}
                  aria-controls={`reply-${key}`} onClick={() => setExpanded(open ? null : key)}
                >
                  {t(`landing.faq.${key}.q`)}
                  <Icon name="plus" />
                </button>
              </h3>
              <div id={`reply-${key}`} className="answer-body" aria-hidden={!open}>
                <div>
                  <p>{t(`landing.faq.${key}.a`)}</p>
                  {key === "model" && (
                    <a tabIndex={open ? 0 : -1} href="https://bcrisktool.cancer.gov/about.html"
                      target="_blank" rel="noopener noreferrer">
                      {t("landing.source")}<Icon name="forward" />
                    </a>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}

function InvitationRibbon() {
  const [line, seen] = useInViewOnce<SVGSVGElement>();
  return (
    <svg viewBox="0 0 360 100" className="invitation-ribbon" fill="none" aria-hidden="true"
      ref={line} data-seen={seen}>
      <path pathLength="1" d="M2 56C80 14 95 121 172 73C252 24 190 -16 163 28C141 63 234 120 293 65Q322 39 358 46" />
    </svg>
  );
}

export default function Landing() {
  const { t } = useTranslation();
  const { user } = useAuth();
  const [step, setStep] = useState(0);
  const destination = startPath(user, null);
  return (
    <div className="landing" id="top">
      <LandingHeader destination={destination} />
      <main>
        <StartChoices showStep={setStep} />
        <LandingTour index={step} setIndex={setStep} />
        <Consultation />
        <Questions />
        <section className="invitation" aria-labelledby="invitation-title">
          <div className="landing-width">
            <h2 id="invitation-title">{user ? t("landing.returnTitle") : t("landing.begin")}</h2>
            <InvitationRibbon />
            <Link className="btn start" to={user ? destination : startPath(null, "risk")}>
              {user ? t("landing.return") : t("landing.beginAction")}<Icon name="forward" />
            </Link>
          </div>
        </section>
      </main>
      <footer className="landing-foot landing-width">
        <img alt="Chance" src="/chance.svg" width="356" height="73" />
        <p>{t("app.disclaimer")}</p>
        {!user && <Link to="/login" className="staff-link">{t("landing.staff")}</Link>}
        <a className="to-top" href="#top">{t("landing.top")}<Icon name="forward" /></a>
      </footer>
    </div>
  );
}
