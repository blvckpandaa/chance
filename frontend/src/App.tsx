import { Link, Route, Routes, useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { homeFor } from "./api";
import { RequireRole, useAuth } from "./auth";
import { LANGS, setLang } from "./i18n";
import DoctorHome from "./pages/doctor/DoctorHome";
import Login from "./pages/Login";
import PatientHome from "./pages/PatientHome";
import StaffHome from "./pages/StaffHome";

function Home() {
  const { t } = useTranslation();
  const { user } = useAuth();
  return (
    <section className="hero">
      <h1>{t("app.name")}</h1>
      <p>{t("app.tagline")}</p>
      <Link className="btn" to={user ? homeFor(user.role) : "/login"}>
        {t("home.cta")}
      </Link>
    </section>
  );
}

function TopBar() {
  const { t, i18n } = useTranslation();
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  return (
    <header className="topbar">
      <Link to="/" className="brand">
        {t("app.name")}
      </Link>
      <nav className="nav">
        {user ? (
          <>
            <Link to={homeFor(user.role)}>{t(`nav.${user.role === "clinic_admin" ? "clinic" : user.role === "superadmin" ? "admin" : user.role}`)}</Link>
            <button
              className="linklike"
              onClick={() => {
                logout();
                navigate("/");
              }}
            >
              {t("nav.logout")}
            </button>
          </>
        ) : (
          <Link to="/login">{t("nav.login")}</Link>
        )}
        <div className="langs">
          {LANGS.map((l) => (
            <button
              key={l}
              className={i18n.language === l ? "lang active" : "lang"}
              onClick={() => setLang(l)}
            >
              {l.toUpperCase()}
            </button>
          ))}
        </div>
      </nav>
    </header>
  );
}

export default function App() {
  const { t } = useTranslation();
  return (
    <div className="layout">
      <TopBar />
      <main className="content">
        <Routes>
          <Route path="/" element={<Home />} />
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
              <RequireRole roles={["clinic_admin", "superadmin"]}>
                <StaffHome titleKey="nav.clinic" />
              </RequireRole>
            }
          />
          <Route
            path="/admin/*"
            element={
              <RequireRole roles={["superadmin"]}>
                <StaffHome titleKey="nav.admin" />
              </RequireRole>
            }
          />
        </Routes>
      </main>
      <footer className="footer muted">{t("app.disclaimer")}</footer>
    </div>
  );
}
