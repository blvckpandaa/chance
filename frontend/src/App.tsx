import { Link, Route, Routes } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { homeFor } from "./lib/api";
import { RequireRole, useAuth } from "./lib/auth";
import { LangSwitch, Wordmark } from "./components/Brand";
import DoctorHome from "./pages/doctor/DoctorHome";
import Login from "./pages/Login";
import PatientHome from "./pages/patient/PatientHome";
import ClinicHome, { AdminHome } from "./pages/clinic/ClinicHome";

function Landing() {
  const { t } = useTranslation();
  const { user } = useAuth();
  const steps = ["answer", "learn", "remind"] as const;
  return (
    <div className="landing">
      <header className="dome">
        <div className="dome-inner">
          <div className="dome-bar">
            <Wordmark />
            <div className="right">
              <LangSwitch />
            </div>
          </div>
          <div className="landing-hero">
            <h1>{t("app.tagline")}</h1>
            <p>{t("landing.lead")}</p>
            <div className="form-actions">
              <Link className="btn ink" to={user ? homeFor(user.role) : "/login"}>
                {t("home.cta")}
              </Link>
              {!user && (
                <Link className="btn ghost" to="/login">
                  {t("landing.staff")}
                </Link>
              )}
            </div>
          </div>
        </div>
      </header>
      <ol className="steps">
        {steps.map((s, i) => (
          <li key={s}>
            <span className="ring" aria-hidden="true">
              {i + 1}
            </span>
            <h2>{t(`landing.${s}.title`)}</h2>
            <p>{t(`landing.${s}.text`)}</p>
          </li>
        ))}
      </ol>
      <footer className="page-foot">{t("app.disclaimer")}</footer>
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
