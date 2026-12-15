import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { useTranslation } from "react-i18next";
import { api, errorText } from "../../lib/api";
import { clinicDate } from "../../lib/format";
import { useAuth } from "../../lib/auth";
import StaffShell, { PageHead } from "../../components/StaffShell";
import RegionSelect from "../../components/RegionSelect";
import "./staffAccess.css";

interface Stats {
  examinations: number;
  patients_examined: number;
  patients_total: number;
  risk_assessed: number;
  risk_levels: Record<"low" | "medium" | "high" | "refer", number>;
  high_risk_share: number | null;
  followup_referred: number;
  followup_completed: number;
  followup_completed_share: number | null;
  reports: number;
  birads: Record<string, number>;
  ai_agreement_share: number | null;
}

interface DoctorRow {
  id: number;
  full_name: string;
  specialty: string;
  phone: string;
  login: string;
  clinic_code: string;
  is_active: boolean;
}

interface ClinicRow {
  id: number;
  name: string;
  city: string;
  region: string;
  address: string;
  is_active: boolean;
  doctors_count: number;
  code: string;
  admins: { id: number; phone: string; login: string }[];
}

interface Credentials {
  clinic_code: string;
  login: string;
  password: string;
}

const pct = (v: number | null) => (v === null ? "—" : `${v}%`);
const LEVELS = ["low", "medium", "high", "refer"] as const;

export function StatsPanel({ clinicId }: { clinicId?: number }) {
  const { t } = useTranslation();
  const [from, setFrom] = useState(clinicDate(-90));
  const [to, setTo] = useState(clinicDate());
  const [s, setS] = useState<Stats | null>(null);

  useEffect(() => {
    const q = new URLSearchParams({ from, to });
    if (clinicId) q.set("clinic", String(clinicId));
    api<Stats>(`/clinic/stats/?${q}`).then(setS, () => setS(null));
  }, [from, to, clinicId]);

  const levelTotal = s ? LEVELS.reduce((sum, l) => sum + (s.risk_levels[l] ?? 0), 0) : 0;

  return (
    <section className="stall">
      <div className="stall-head">
        <h2>{t("clinic.stats")}</h2>
        <div className="period">
          <div className="field">
            <label htmlFor="st_from" className="small">
              {t("schedule.from")}
            </label>
            <input id="st_from" type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
          </div>
          <div className="field">
            <label htmlFor="st_to" className="small">
              {t("schedule.to")}
            </label>
            <input id="st_to" type="date" value={to} onChange={(e) => setTo(e.target.value)} />
          </div>
        </div>
      </div>
      {!s ? (
        <p className="empty">{t("common.loading")}</p>
      ) : (
        <>
          <div className="ledger">
            <div>
              <span className="figure">{s.examinations}</span>
              <span className="what">
                <b>{t("clinic.examinations")}</b>
                <span>{t("clinic.patientsExamined", { n: s.patients_examined })}</span>
              </span>
            </div>
            <div>
              <span className="figure">{pct(s.high_risk_share)}</span>
              <span className="what">
                <b>{t("clinic.highRiskShare")}</b>
                <span>{t("clinic.ofAssessed", { n: s.risk_assessed })}</span>
              </span>
            </div>
            <div>
              <span className="figure">{pct(s.followup_completed_share)}</span>
              <span className="what">
                <b>{t("clinic.followupDone")}</b>
                <span>{t("clinic.followupOf", { done: s.followup_completed, total: s.followup_referred })}</span>
              </span>
            </div>
            <div>
              <span className="figure">{pct(s.ai_agreement_share)}</span>
              <span className="what">
                <b>{t("clinic.aiAgreement")}</b>
                <span>{t("clinic.reports", { n: s.reports })}</span>
              </span>
            </div>
          </div>
          {levelTotal > 0 && (
            <div style={{ marginTop: "1.25rem" }}>
              <h3 style={{ marginBottom: "0.625rem" }}>{t("clinic.levels")}</h3>
              <div className="spread" role="img" aria-label={t("clinic.levels")}>
                {LEVELS.map((l) =>
                  s.risk_levels[l] ? (
                    <i key={l} className={l} style={{ width: `${(s.risk_levels[l] / levelTotal) * 100}%` }} />
                  ) : null,
                )}
              </div>
              <div className="spread-legend">
                {LEVELS.map((l) => (
                  <span key={l}>
                    <i className={l} />
                    {t(`risk.level.${l}`)} — {s.risk_levels[l] ?? 0}
                  </span>
                ))}
              </div>
            </div>
          )}
        </>
      )}
    </section>
  );
}

// Unmounting the selected clinic or dismissing the panel discards the password.
function IssuedCredentials({ data, dismiss }: { data: Credentials; dismiss: () => void }) {
  const { t } = useTranslation();
  const panel = useRef<HTMLDivElement>(null);
  useEffect(() => {
    panel.current?.focus();
  }, [data]);

  return (
    <div className="staff-credentials" ref={panel} tabIndex={-1} role="group" aria-label={t("staffAccess.issued")}>
      <h3>{t("staffAccess.issued")}</h3>
      <dl>
        <dt>{t("staffAccess.clinicCode")}</dt><dd>{data.clinic_code}</dd>
        <dt>{t("staffAccess.login")}</dt><dd>{data.login}</dd>
        <dt>{t("staffAccess.password")}</dt><dd>{data.password}</dd>
      </dl>
      <p className="small">{t("staffAccess.private")}</p>
      <button type="button" className="btn ghost sm" onClick={dismiss}>{t("staffAccess.hide")}</button>
    </div>
  );
}

function useStaffCredentials() {
  const { t } = useTranslation();
  const [data, setData] = useState<Credentials | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const issue = async (url: string, body?: unknown) => {
    if (busy) return false;
    setBusy(true);
    setData(null);
    setError("");
    try {
      const result = await api<{ credentials: Credentials }>(url, { method: "POST", body });
      setData(result.credentials);
      return true;
    } catch (err) {
      setError(errorText(err, t("common.error")));
      return false;
    } finally {
      setBusy(false);
    }
  };

  const reset = (url: string, login: string) => {
    if (window.confirm(t("staffAccess.confirmReset", { login }))) void issue(url);
  };

  return {
    busy, issue, reset,
    result: data ? <IssuedCredentials data={data} dismiss={() => setData(null)} />
      : error && <p role="alert" className="error">{error}</p>,
  };
}

function Doctors({ clinicId }: { clinicId?: number }) {
  const { t } = useTranslation();
  const [items, setItems] = useState<DoctorRow[] | null>(null);
  const [phone, setPhone] = useState("+998");
  const [name, setName] = useState("");
  const [error, setError] = useState("");
  const access = useStaffCredentials();
  const query = clinicId ? `?clinic=${clinicId}` : "";

  const load = useCallback(
    () => api<DoctorRow[]>(`/clinic/doctors/${query}`).then(setItems, () => setItems([])),
    [query],
  );
  useEffect(() => {
    void load();
  }, [load]);

  const add = async (e: FormEvent) => {
    e.preventDefault();
    setError("");
    const added = await access.issue(`/clinic/doctors/${query}`, {
      phone, full_name: name, ...(clinicId ? { clinic: clinicId } : {}),
    });
    if (added) {
      setPhone("+998");
      setName("");
      await load();
    }
  };

  const toggle = async (d: DoctorRow) => {
    setError("");
    try {
      await api(`/clinic/doctors/${d.id}/`, { method: "PATCH", body: { is_active: !d.is_active } });
      await load();
    } catch (err) {
      setError(errorText(err, t("common.error")));
    }
  };

  return (
    <section className="stall">
      <h2>{t("clinic.doctors")}</h2>
      {items && items.length === 0 ? (
        <p className="empty">{t("common.empty")}</p>
      ) : (
        <ul className="people staff-members">
          {(items ?? []).map((d) => (
            <li key={d.id}>
              <div className="who">
                <b>{d.full_name}</b>
                <span>
                  {d.phone}
                  {d.specialty && ` · ${d.specialty}`}
                </span>
                <span>{t("staffAccess.login")} <b>{d.login}</b></span>
                <span>{t("staffAccess.clinicCode")} <b>{d.clinic_code}</b></span>
                <span className="state small">
                  <span className={`mark ${d.is_active ? "done" : "struck"}`} aria-hidden="true" />
                  {d.is_active ? t("clinic.active") : t("clinic.inactive")}
                </span>
              </div>
              <div className="staff-member-actions">
                {d.is_active && (
                  <button type="button" className="btn ghost sm" disabled={access.busy}
                    onClick={() => access.reset(`/clinic/doctors/${d.id}/reset-password/`, d.login)}>
                    {t("staffAccess.reset")}
                  </button>
                )}
                <button type="button" className={d.is_active ? "btn danger sm" : "btn ghost sm"}
                  disabled={access.busy} onClick={() => toggle(d)}>
                  {d.is_active ? t("clinic.deactivate") : t("clinic.activate")}
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
      <form onSubmit={add} className="staff-add">
        <h3>{t("clinic.addDoctor")}</h3>
        <p className="muted small">{t("staffAccess.generated")}</p>
        <div className="fields" style={{ marginTop: "0.75rem" }}>
          <div className="field">
            <label htmlFor="doc_name">{t("clinic.fullName")}</label>
            <input id="doc_name" value={name} onChange={(e) => setName(e.target.value)} required />
          </div>
          <div className="field">
            <label htmlFor="doc_phone">{t("staffAccess.contact")}</label>
            <input id="doc_phone" type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} required />
          </div>
        </div>
        <div className="form-actions">
          <button className="btn" disabled={access.busy}>{t("clinic.add")}</button>
        </div>
        {error && <p className="error" role="alert">{error}</p>}
      </form>
      {access.result}
    </section>
  );
}

export default function ClinicHome() {
  const { t } = useTranslation();
  const { user } = useAuth();
  return (
    <StaffShell
      home="/clinic"
      subtitle={user?.clinic_name ?? t("nav.clinic")}
      items={[{ to: "/clinic", label: t("clinic.overview"), end: true }]}
    >
      <PageHead title={user?.clinic_name ?? t("nav.clinic")} lead={t("clinic.lead")} />
      <div className="s-cols">
        <StatsPanel />
        <Doctors />
      </div>
    </StaffShell>
  );
}

function Administrators({ clinic, reload }: { clinic: ClinicRow; reload: () => Promise<void> }) {
  const { t } = useTranslation();
  const [phone, setPhone] = useState("+998");
  const access = useStaffCredentials();
  const path = `/admin/clinics/${clinic.id}/admins/`;

  const appoint = async (e: FormEvent) => {
    e.preventDefault();
    if (await access.issue(path, { phone })) {
      setPhone("+998");
      await reload();
    }
  };

  return (
    <section className="stall">
      <h2>{t("staffAccess.admins")}</h2>
      <ul className="people staff-members">
        {clinic.admins.map((admin) => (
          <li key={admin.id}>
            <div className="who">
              <b>{admin.phone}</b>
              <span>{t("staffAccess.login")} <b>{admin.login}</b></span>
              <span>{t("staffAccess.clinicCode")} <b>{clinic.code}</b></span>
            </div>
            <button type="button" className="btn ghost sm" disabled={access.busy}
              onClick={() => access.reset(`${path}${admin.id}/reset-password/`, admin.login)}>
              {t("staffAccess.reset")}
            </button>
          </li>
        ))}
      </ul>
      <form onSubmit={appoint} className="staff-add">
        <h3>{t("admin.appointAdmin")}</h3>
        <p className="muted small">{t("staffAccess.generated")}</p>
        <div className="inline-form">
          <div className="field">
            <label htmlFor="adm_phone">{t("staffAccess.contact")}</label>
            <input id="adm_phone" type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} required />
          </div>
          <button className="btn" disabled={access.busy}>{t("clinic.add")}</button>
        </div>
      </form>
      {access.result}
    </section>
  );
}

function ClinicRegion({ clinic, reload }: { clinic: ClinicRow; reload: () => Promise<void> }) {
  const { t } = useTranslation();
  const [region, setRegion] = useState(clinic.region ?? "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const save = async (event: FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      await api(`/admin/clinics/${clinic.id}/region/`, { method: "PATCH", body: { region } });
      await reload();
    } catch (err) {
      setError(errorText(err, t("common.error")));
    } finally {
      setBusy(false);
    }
  };

  return (
    <form className="stall" onSubmit={save}>
      <h2>{clinic.name}</h2>
      <RegionSelect value={region} onChange={setRegion} optional />
      <div className="form-actions">
        <button className="btn" disabled={busy || region === (clinic.region ?? "")}>{t("common.save")}</button>
      </div>
      {error && <p className="error" role="alert">{error}</p>}
    </form>
  );
}

export function AdminHome() {
  const { t } = useTranslation();
  const [clinics, setClinics] = useState<ClinicRow[]>([]);
  const [selected, setSelected] = useState<number | undefined>(undefined);
  const [name, setName] = useState("");
  const [city, setCity] = useState("");
  const [region, setRegion] = useState("");
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    try {
      setClinics(await api<ClinicRow[]>("/admin/clinics/"));
    } catch (err) {
      setError(errorText(err, t("common.error")));
    }
  }, [t]);
  useEffect(() => {
    void load();
  }, [load]);

  const create = async (e: FormEvent) => {
    e.preventDefault();
    setError("");
    try {
      await api("/admin/clinics/", { method: "POST", body: { name, city, region } });
      setName("");
      setCity("");
      setRegion("");
      await load();
    } catch (err) {
      setError(errorText(err, t("common.error")));
    }
  };

  const current = clinics.find((c) => c.id === selected);

  return (
    <StaffShell
      home="/admin"
      subtitle={t("nav.admin")}
      items={[
        { to: "/admin", label: t("admin.clinics"), end: true },
        { to: "/clinics", label: t("directory.title") },
      ]}
    >
      <PageHead title={current?.name ?? t("admin.allClinics")} lead={current ? current.city : t("admin.lead")}>
        {current && <span>{t("staffAccess.clinicCode")} <strong>{current.code}</strong></span>}
      </PageHead>
      {error && <p className="error" role="alert" style={{ marginBottom: "1rem" }}>{error}</p>}
      <div className="s-cols side">
        <div className="s-grid">
          <section className="stall">
            <h2>{t("admin.clinics")}</h2>
            <ul className="clinic-list">
              <li>
                <button type="button" aria-pressed={selected === undefined} onClick={() => setSelected(undefined)}>
                  {t("admin.allClinics")}
                </button>
              </li>
              {clinics.map((c) => (
                <li key={c.id}>
                  <button type="button" aria-pressed={selected === c.id} onClick={() => setSelected(c.id)}>
                    <span>
                      {c.name}
                      {c.city && (
                        <>
                          <br />
                          <small>{c.city}</small>
                        </>
                      )}
                    </span>
                    <small>{t("admin.doctorsCount", { n: c.doctors_count })}</small>
                  </button>
                </li>
              ))}
            </ul>
          </section>
          {current && <ClinicRegion key={current.id} clinic={current} reload={load} />}
          <form className="stall" onSubmit={create}>
            <h2>{t("admin.newClinic")}</h2>
            <div className="field">
              <label htmlFor="cl_name">{t("admin.clinicName")}</label>
              <input id="cl_name" value={name} onChange={(e) => setName(e.target.value)} required />
            </div>
            <div className="field">
              <label htmlFor="cl_city">{t("admin.city")}</label>
              <input id="cl_city" value={city} onChange={(e) => setCity(e.target.value)} />
            </div>
            <RegionSelect value={region} onChange={setRegion} optional />
            <div className="form-actions">
              <button className="btn">{t("admin.create")}</button>
            </div>
          </form>
        </div>
        <div className="s-grid" key={selected ?? "all"}>
          <StatsPanel clinicId={selected} />
          {current && <Doctors clinicId={current.id} />}
          {current && <Administrators clinic={current} reload={load} />}
        </div>
      </div>
    </StaffShell>
  );
}
