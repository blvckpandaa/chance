import { Link, Route, Routes } from "react-router-dom";
import { Trans, useTranslation } from "react-i18next";
import { homeFor } from "./lib/api";
import { RequireRole, useAuth } from "./lib/auth";
import { Embrace, LangSwitch, Wordmark } from "./components/Brand";
import Icon from "./components/Icon";
import DoctorHome from "./pages/doctor/DoctorHome";
import Login from "./pages/Login";
import PatientHome from "./pages/patient/PatientHome";
import ClinicHome, { AdminHome } from "./pages/clinic/ClinicHome";

function Landing() {
  const { t } = useTranslation();
  const { user } = useAuth();
  const steps = ["answer", "learn", "remind"] as const;
  const destination = user ? homeFor(user.role) : "/login";
  return (
    <div className="landing">
      <header className="public-head">
        <nav className="public-bar">
          <Wordmark />
          <a className="how-link" href="#steps">{t("landing.how")}</a>
          {!user && <Link className="staff-link" to="/login">{t("landing.staff")}</Link>}
          <LangSwitch />
          {!user && (
            <Link className="btn ghost sign-in" to="/login">
              <Icon name="login" />
              {t("nav.login")}
            </Link>
          )}
        </nav>
      </header>
      <main>
        <div className="landing-hero">
          <div className="hero-copy">
            <h1><Trans i18nKey="app.tagline" /></h1>
            <p>{t("landing.lead")}</p>
            <div className="form-actions">
              <Link className="btn start" to={destination}>
                {user ? t("landing.cabinet") : t("home.cta")}
                <Icon name="forward" />
              </Link>
              {!user && <span className="duration"><Icon name="clock" />{t("landing.duration")}</span>}
            </div>
          </div>
          <Embrace />
        </div>
        <section id="steps" className="how">
          <h2>{t("landing.how")}</h2>
          <ol className="steps">
            {steps.map((s, i) => (
              <li key={s}>
                <span className="step-number" aria-hidden="true">{i + 1}</span>
                <h3>{t(`landing.${s}.title`)}</h3>
                <p>{t(`landing.${s}.text`)}</p>
              </li>
            ))}
          </ol>
        </section>
      </main>
      <footer className="page-foot">
        {!user && <Link to="/login" className="mobile-staff">{t("landing.staff")}</Link>}
        <p>{t("app.disclaimer")}</p>
      </footer>
    </div>
  );
}

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<Landing />} />
      <Route path="/login" element={<Login />} />
      <Route
        path="/patient/*"
        element={
          <RequireRole roles={["patient"]}>
            <PatientHome />
          </RequireRole>
        }
      />
      <Route
        path="/doctor/*"
        element={
          <RequireRole roles={["doctor"]}>
            <DoctorHome />
          </RequireRole>
        }
      />
      <Route
        path="/clinic/*"
        element={
          <RequireRole roles={["clinic_admin"]}>
            <ClinicHome />
          </RequireRole>
        }
      />
      <Route
        path="/admin/*"
        element={
          <RequireRole roles={["superadmin"]}>
            <AdminHome />
          </RequireRole>
        }
      />
    </Routes>
  );
}
