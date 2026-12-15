import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { LANGS, setLang } from "../lib/i18n";
import embrace from "../assets/embrace.webp";
import embraceSmall from "../assets/embrace-small.webp";

export function Wordmark({ to = "/" }: { to?: string }) {
  return (
    <Link to={to} className="wordmark" aria-label="chance">
      <img src="/favicon.svg" alt="" width="157" height="298" />
      <img src="/chance.svg" alt="" width="356" height="73" />
    </Link>
  );
}

export function Embrace() {
  return (
    <img
      className="embrace"
      src={embrace}
      srcSet={`${embraceSmall} 540w, ${embrace} 1080w`}
      sizes="(max-width: 48rem) 72vw, (max-width: 78rem) 42vw, 33rem"
      width="1080"
      height="1080"
      alt=""
    />
  );
}

export function DemoNotice() {
  const { t } = useTranslation();
  return import.meta.env.VITE_DEMO === "1" ? <div className="demo-notice">{t("app.demo")}</div> : null;
}

export function LangSwitch() {
  const { i18n } = useTranslation();
  return (
    <div className="langs" role="group" aria-label="Til / Язык">
      {LANGS.map((l) => (
        <button
          key={l}
          type="button"
          className={i18n.language === l ? "lang active" : "lang"}
          aria-pressed={i18n.language === l}
          lang={l}
          onClick={() => setLang(l)}
        >
          {l.toUpperCase()}
        </button>
      ))}
    </div>
  );
}
