import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { Wordmark, Bloom, LangSwitch } from "../components/Brand";
import Icon from "../components/Icon";
import RegionSelect, { regionCodes } from "../components/RegionSelect";
import { api } from "../lib/api";
import { useAuth } from "../lib/auth";
import "./directory.css";

interface Listing {
  region: string;
  name: string;
  name_uz?: string;
  city: string;
  address: string;
  city_uz: string;
  address_uz: string;
  phone: string;
  service: string;
  source: string;
  doctors: { name: string; specialty: string; source: string }[];
}

export function DirectoryLink() {
  const { t } = useTranslation();
  const { user } = useAuth();
  const region = user?.profile?.region;
  return (
    <Link className="stall directory-link" to="/clinics">
      <span><Icon name="pin" /></span>
      <div>
        <strong>{t("directory.title")}</strong>
        <small>{region ? t(`regions.${region}`) : t("directory.byPhone")}</small>
      </div>
      <Icon name="forward" />
    </Link>
  );
}

function ClinicCard({ clinic }: { clinic: Listing }) {
  const { t, i18n } = useTranslation();
  const uz = i18n.language === "uz";
  const city = uz ? clinic.city_uz : clinic.city;
  const address = uz ? clinic.address_uz : clinic.address;
  const map = encodeURIComponent([clinic.name, address, city, "Uzbekistan"].join(", "));
  const phone = clinic.phone.replace(/^(\+998)(\d{2})(\d{3})(\d{2})(\d{2})$/, "$1 $2 $3 $4 $5");

  return (
    <article className="stall directory-card">
      <div className="directory-service">
        <Icon name="heart" />
        {t(`directory.services.${clinic.service}`)}
      </div>
      <h2>{uz && clinic.name_uz ? clinic.name_uz : clinic.name}</h2>
      <p className="muted">{city}, {address}</p>
      {!clinic.doctors.length && (
        <div className="directory-inquiry">
          <Icon name="doctor" />
          <small>{t("directory.askDoctor")}</small>
        </div>
      )}
      {clinic.doctors.map(d => (
        <a className="directory-doctor" href={d.source} target="_blank" rel="noreferrer" key={d.name}>
          <Icon name="doctor" />
          <span><strong>{d.name}</strong><small>{t(`directory.specialties.${d.specialty}`)}</small></span>
          <Icon name="external" />
        </a>
      ))}
      <div className="directory-contact">
        {phone && <a className="btn" href={`tel:${clinic.phone}`} aria-label={`${t("directory.call")} ${phone}`}>
          <Icon name="phone" />{phone}
        </a>}
        <div>
          <a href={`https://www.google.com/maps/search/?api=1&query=${map}`} rel="noreferrer" target="_blank">
            <Icon name="pin" />{t("directory.map")}
          </a>
          <a href={clinic.source} target="_blank" rel="noreferrer">
            {t("directory.source")}<Icon name="external" />
          </a>
        </div>
      </div>
    </article>
  );
}

// Public rosters mix Russian Cyrillic and Uzbek Latin even within one clinic.
// Fold the scripts for matching only. Keep the published spelling on the card.
const latin: Record<string, string> = {
  а: "a", б: "b", в: "v", г: "g", д: "d", е: "e", ё: "yo", ж: "j", з: "z", и: "i",
  й: "y", к: "k", л: "l", м: "m", н: "n", о: "o", п: "p", р: "r", с: "s", т: "t",
  у: "u", ф: "f", х: "x", ц: "ts", ч: "ch", ш: "sh", щ: "sh", ъ: "", ы: "i", ь: "",
  э: "e", ю: "yu", я: "ya", ў: "o", қ: "q", ғ: "g", ҳ: "h",
};

function normalize(value: string) {
  return value.toLowerCase().trim()
    .replace(/[а-яёўқғҳ]/g, letter => latin[letter])
    .replace(/['‘’ʻʼ\u0060]/g, "")
    .replace(/kh/g, "x");
}

export default function Directory() {
  const { t } = useTranslation();
  const { user, loading } = useAuth();
  const [params] = useSearchParams();
  const requested = params.get("region")?.toUpperCase() ?? "";
  const [choice, setChoice] = useState<string | null>(null);
  const region = choice ?? (regionCodes.includes(requested) ? requested : user?.profile?.region ?? "");
  const [service, setService] = useState("");
  const [search, setSearch] = useState("");
  const [showFilters, setShowFilters] = useState(false);
  const [list, setList] = useState<Listing[]>();
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let current = true;
    api<Listing[]>("/clinics/directory/", { anonymous: true, retry: false }).then(data => {
      if (current) {
        if (Array.isArray(data)) setList(data);
        else setFailed(true);
      }
    }, () => { if (current) setFailed(true); });
    return () => { current = false; };
  }, [attempt]);

  const query = normalize(search);
  const filtered = (list ?? []).filter(c =>
    (!region || c.region === region) && (!service || c.service === service) &&
    (!query || normalize([
      c.name, c.name_uz, c.city, c.city_uz, c.address, c.address_uz,
      t(`regions.${c.region}`), t(`directory.services.${c.service}`),
      ...c.doctors.flatMap(d => [d.name, t(`directory.specialties.${d.specialty}`)]),
    ].join(" ")).includes(query))
  );
  const doctors = filtered.reduce((sum, c) => sum + c.doctors.length, 0);
  const patient = user?.role === "patient";
  const admin = user?.role === "superadmin";
  const back = patient ? "/patient/visits" : admin ? "/admin" : "/";
  const canReset = Boolean(search || service || region);

  return (
    <div className="directory">
      <header className="patient-head">
        <div className="patient-bar">
          <Wordmark to={patient ? "/patient" : admin ? "/admin" : "/"} />
          <LangSwitch />
        </div>
      </header>
      <main className="p-main">
        <div className="greeting">
          <div>
            <Link to={back}><Icon name="back" />{t(patient ? "directory.backVisits" : admin ? "directory.backAdmin" : "directory.back")}</Link>
            <h1>{t("directory.title")}</h1>
            <p>{t("directory.lead")}</p>
          </div>
          <Bloom />
        </div>
        <div className="stall directory-filters">
          <RegionSelect value={region} onChange={setChoice} />
          <button className="directory-toggle" type="button" aria-controls="more-filters"
            aria-expanded={showFilters} onClick={() => setShowFilters(!showFilters)}>
            <Icon name="search" />{t("directory.moreFilters")}
            {Boolean(search || service) && ` (${Number(Boolean(search)) + Number(Boolean(service))})`}
            <Icon name="down" />
          </button>
          <div className="fields" id="more-filters">
            <div className="field">
              <label htmlFor="specialty">{t("directory.service")}</label>
              <select id="specialty" value={service} onChange={e => setService(e.target.value)}>
                <option value="">{t("directory.allServices")}</option>
                {["mammology", "mammography", "breast_ultrasound", "oncology"].map(value =>
                  <option key={value} value={value}>{t(`directory.services.${value}`)}</option>
                )}
              </select>
            </div>
            <div className="field">
              <label htmlFor="find">{t("directory.search")}</label>
              <input id="find" type="search" placeholder={t("directory.placeholder")}
                value={search} onChange={e => setSearch(e.target.value)} />
            </div>
          </div>
        </div>
        <p className="directory-note"><Icon name="info" />{t("directory.instructions")}</p>
        {failed ? (
          <div className="empty">
            <p role="alert">{t("directory.failed")}</p>
            <button className="btn ghost" onClick={() => { setFailed(false); setAttempt(attempt + 1); }}>{t("common.retry")}</button>
          </div>
        ) : !list || loading ? <p className="empty" role="status">{t("common.loading")}</p> : (
          <>
            <div className="directory-count">
              <strong role="status">{filtered.length ? t("directory.total", { clinics: filtered.length, doctors }) : t("directory.empty")}</strong>
              {canReset && <button className="linklike" onClick={() => {
                setChoice(""); setSearch(""); setService("");
              }}>{t("directory.reset")}</button>}
            </div>
            <div className="directory-grid">
              {filtered.map(c => <ClinicCard key={c.region + c.name} clinic={c} />)}
            </div>
          </>
        )}
      </main>
    </div>
  );
}
