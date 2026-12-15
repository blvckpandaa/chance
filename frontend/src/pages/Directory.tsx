import { lazy, Suspense, useEffect, useMemo, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { Wordmark, Bloom, LangSwitch } from "../components/Brand";
import Icon from "../components/Icon";
import RegionSelect, { regionCodes } from "../components/RegionSelect";
import { api } from "../lib/api";
import { useAuth } from "../lib/auth";
import { formatKm, localName, rankClinics, requestPosition, type Listing, type Point } from "../lib/clinicMap";
import "./directory.css";

const ClinicMap = lazy(() => import("./ClinicMap").catch(() => ({ default: MapFallback })));

function MapFallback() {
  const { t } = useTranslation();
  return <p role="alert" className="empty">{t("atlas.offline")}</p>;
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

function ClinicCard({ clinic, distance, onMap }: {
  clinic: Listing; distance: number | null; onMap?: () => void;
}) {
  const { t, i18n } = useTranslation();
  const uz = i18n.language === "uz";
  const city = uz ? clinic.city_uz : clinic.city;
  const address = uz ? clinic.address_uz : clinic.address;
  const destination = clinic.location ? `${clinic.location.lat},${clinic.location.lon}`
    : [clinic.name, address, city, "Uzbekistan"].join(", ");
  const phone = clinic.phone.replace(/^(\+998)(\d{2})(\d{3})(\d{2})(\d{2})$/, "$1 $2 $3 $4 $5");

  return (
    <article className="stall directory-card">
      <div className="directory-service">
        <Icon name="heart" />
        {t(`directory.services.${clinic.service}`)}
        {distance !== null && <strong className="atlas-distance">{formatKm(distance, i18n.language)}</strong>}
      </div>
      <h2>{uz && clinic.name_uz ? clinic.name_uz : clinic.name}</h2>
      <p className="muted">{city}, {address}</p>
      {clinic.confirmOperating && <p className="note alert">{t("atlas.confirm")}</p>}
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
          {onMap && <button className="linklike" onClick={onMap}>
            <Icon name="pin" />{t("directory.map")}
          </button>}
          <a href={`https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(destination)}`} rel="noreferrer" target="_blank">
            <Icon name="send" />{t("atlas.route")}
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

function DirectoryResults({ listings, doctors, canReset, reset, allRegions }: {
  listings: Listing[];
  doctors: number;
  canReset: boolean;
  reset: () => void;
  allRegions: () => void;
}) {
  const { t, i18n } = useTranslation();
  const [mapMode, setMapMode] = useState(true);
  const [selected, setSelected] = useState<Listing>();
  const [origin, setOrigin] = useState<Point | null>(null);
  const [status, setStatus] = useState<"idle" | "waiting" | "failed" | "pick">("idle");
  const pending = useRef<AbortController>();
  const details = useRef<HTMLDivElement>(null);

  useEffect(() => () => pending.current?.abort(), []);
  useEffect(() => {
    if (selected && !listings.includes(selected)) setSelected(undefined);
  }, [selected, listings]);

  const ranked = useMemo(() => rankClinics(listings, origin), [listings, origin]);
  const mapped = useMemo(() => ranked.map(r => r.clinic).filter(c => c.location), [ranked]);
  const current = selected && ranked.find(r => r.clinic === selected);
  const activeClinic = current?.clinic;
  const picking = status === "pick";
  const locating = status === "waiting";
  const mapVisible = mapMode && mapped.length > 0;

  const clear = () => {
    pending.current?.abort();
    setStatus("idle");
    setSelected(undefined);
    setOrigin(null);
    reset();
  };
  const nearby = (p: Point) => {
    allRegions();
    setStatus("idle");
    setOrigin(p);
    setSelected(undefined);
  };
  const locate = async () => {
    pending.current?.abort();
    const job = new AbortController();
    pending.current = job;
    setStatus("waiting");
    try {
      const point = await requestPosition(job.signal);
      if (!job.signal.aborted) nearby(point);
    } catch {
      if (!job.signal.aborted) setStatus("failed");
    }
  };

  const select = (clinic: Listing) => {
    pending.current?.abort();
    setStatus("idle");
    setSelected(clinic);
    setMapMode(true);
  };
  const backToResults = () => {
    const index = ranked.findIndex(r => r.clinic === selected);
    setSelected(undefined);
    requestAnimationFrame(() => {
      const row = details.current?.querySelectorAll<HTMLButtonElement>(".atlas-row")[index];
      row?.focus({ preventScroll: true });
      row?.scrollIntoView({ block: "nearest" });
    });
  };
  useEffect(() => {
    if (!activeClinic || !mapVisible) return;
    // Bring the selected contact into view even on a small Telegram webview.
    const panel = details.current;
    if (panel) {
      panel.scrollTop = 0;
      panel.querySelector<HTMLElement>(".atlas-back")?.focus({ preventScroll: true });
      panel.scrollIntoView?.({ block: "nearest" });
    }
  }, [mapVisible, activeClinic]);

  return (
    <>
      {mapped.length > 0 && (
        <div className="atlas-bar">
          <div className="atlas-switch" role="group" aria-label={t("atlas.view")}>
            <button aria-pressed={mapMode} onClick={() => setMapMode(true)}>
              <Icon name="map" />{t("atlas.map")}
            </button>
            <button aria-pressed={!mapMode} onClick={() => {
              setMapMode(false); setSelected(undefined);
              if (picking) setStatus("idle");
            }}>
              <Icon name="list" />{t("atlas.list")}
            </button>
          </div>
          <button className="btn atlas-locate" disabled={locating} onClick={locate}>
            <Icon name="locate" />{t(locating ? "atlas.wait" : "atlas.near")}
          </button>
          {mapVisible && (
            <button className="atlas-choose" aria-pressed={picking} onClick={() => {
              pending.current?.abort();
              setStatus(picking ? "idle" : "pick");
            }}>
              <Icon name="pin" />{t(picking ? "atlas.cancel" : "atlas.manual")}
            </button>
          )}
          {(origin || canReset || status !== "idle" || selected) &&
            <button className="linklike atlas-all" onClick={clear}>{t("atlas.all")}</button>}
        </div>
      )}
      {status === "failed" && <p className="note" role="alert">{t("atlas.failed")}</p>}
      {picking && mapVisible && <p className="note" role="status">{t("atlas.tap")}</p>}
      <div className="directory-count">
        <strong role="status">{ranked.length ? t("directory.total", { clinics: ranked.length, doctors }) : t("directory.empty")}</strong>
        {origin && ranked.length > 0 && <span className="muted small">{t("atlas.straight")}</span>}
        {canReset && !mapped.length && <button className="linklike" onClick={clear}>{t("directory.reset")}</button>}
      </div>
      {mapVisible ? (
        <div className="atlas-layout">
          <Suspense fallback={<p role="status" className="atlas-surface empty">{t("common.loading")}</p>}>
            <ClinicMap clinics={mapped} selected={current?.clinic} origin={origin}
              picking={picking} onPick={nearby} onSelect={select} />
          </Suspense>
          <div className="atlas-results" ref={details}>
            {current ? (
              <>
                <button className="atlas-back" onClick={backToResults}>
                  <Icon name="back" />{t("atlas.results")}
                </button>
                <ClinicCard {...current} />
              </>
            ) : ranked.map(({ clinic, distance }) => (
              <button className="atlas-row" key={clinic.region + clinic.name} onClick={() => select(clinic)}>
                <span className="atlas-meta">
                  {t(`directory.services.${clinic.service}`)}
                  {distance !== null && <strong className="atlas-distance">{formatKm(distance, i18n.language)}</strong>}
                </span>
                <strong>{localName(clinic, i18n.language)}</strong>
                <span>{i18n.language === "uz" ? `${clinic.city_uz}, ${clinic.address_uz}` : `${clinic.city}, ${clinic.address}`}</span>
                {clinic.confirmOperating && <span className="atlas-caution">{t("atlas.confirm")}</span>}
                <Icon name="chevron" />
              </button>
            ))}
          </div>
        </div>
      ) : (
        <div className="directory-grid">
          {ranked.map(r => <ClinicCard key={r.clinic.region + r.clinic.name} {...r}
            onMap={r.clinic.location ? () => select(r.clinic) : undefined} />)}
        </div>
      )}
      <p className="directory-note"><Icon name="info" />{t("directory.instructions")}</p>
    </>
  );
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
            <Icon name="search" /><span className="sr-only">{t("directory.moreFilters")}</span>
            {Boolean(search || service) && ` (${Number(Boolean(search)) + Number(Boolean(service))})`}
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
        {failed ? (
          <div className="empty">
            <p role="alert">{t("directory.failed")}</p>
            <button className="btn ghost" onClick={() => { setFailed(false); setAttempt(attempt + 1); }}>{t("common.retry")}</button>
          </div>
        ) : !list || loading ? <p className="empty" role="status">{t("common.loading")}</p> : (
          <DirectoryResults listings={filtered} doctors={doctors} canReset={canReset}
            allRegions={() => setChoice("")}
            reset={() => { setChoice(""); setSearch(""); setService(""); }} />
        )}
      </main>
    </div>
  );
}
