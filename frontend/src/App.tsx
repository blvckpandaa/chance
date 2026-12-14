import { Link, Route, Routes } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { LANGS, setLang } from "./i18n";

function Placeholder({ titleKey }: { titleKey: string }) {
  const { t } = useTranslation();
  return (
    <section className="card">
      <h1>{t(titleKey)}</h1>
      <p className="muted">{t("pages.placeholder")}</p>
    </section>
  );
}

function Home() {
  const { t } = useTranslation();
  return (
    <section className="hero">
      <h1>{t("app.name")}</h1>
      <p>{t("app.tagline")}</p>
      <Link className="btn" to="/login">
        {t("home.cta")}
      </Link>
    </section>
  );
}

export default function App() {
  const { t, i18n } = useTranslation();
  return (
    <div className="layout">
      <header className="topbar">
        <Link to="/" className="brand">
          {t("app.name")}
        </Link>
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
      </header>
      <main className="content">
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/login" element={<Placeholder titleKey="nav.login" />} />
          <Route path="/patient" element={<Placeholder titleKey="nav.patient" />} />
          <Route path="/doctor" element={<Placeholder titleKey="nav.doctor" />} />
          <Route path="/clinic" element={<Placeholder titleKey="nav.clinic" />} />
          <Route path="/admin" element={<Placeholder titleKey="nav.admin" />} />
        </Routes>
      </main>
      <footer className="footer muted">{t("app.disclaimer")}</footer>
    </div>
  );
}
