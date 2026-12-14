import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { LANGS, setLang } from "../lib/i18n";

export function Wordmark({ to = "/" }: { to?: string }) {
  return (
    <Link to={to} className="wordmark" aria-label="chance">
      chance
    </Link>
  );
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
