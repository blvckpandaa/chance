import { useCallback, useEffect, useState, type FormEvent } from "react";
import { useTranslation } from "react-i18next";
import { api, errorText } from "../../lib/api";
import { useAuth } from "../../lib/auth";
import StaffShell, { PageHead } from "../../components/StaffShell";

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
  is_active: boolean;
}

interface ClinicRow {
  id: number;
  name: string;
  city: string;
  address: string;
  is_active: boolean;
  doctors_count: number;
}

const pct = (v: number | null) => (v === null ? "—" : `${v}%`);
const isoDaysAgo = (n: number) => new Date(Date.now() - n * 86400000).toISOString().slice(0, 10);
const LEVELS = ["low", "medium", "high", "refer"] as const;

export function StatsPanel({ clinicId }: { clinicId?: number }) {
  const { t } = useTranslation();
  const [from, setFrom] = useState(isoDaysAgo(90));
  const [to, setTo] = useState(isoDaysAgo(0));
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

function Doctors({ clinicId }: { clinicId?: number }) {
  const { t } = useTranslation();
  const [items, setItems] = useState<DoctorRow[] | null>(null);
  const [phone, setPhone] = useState("+998");
  const [name, setName] = useState("");
  const [error, setError] = useState("");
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
    try {
      await api(`/clinic/doctors/${query}`, {
        method: "POST",
        body: { phone, full_name: name, ...(clinicId ? { clinic: clinicId } : {}) },
      });
      setPhone("+998");
      setName("");
      await load();
    } catch (err) {
      setError(errorText(err, t("common.error")));
    }
  };

  const toggle = async (d: DoctorRow) => {
    await api(`/clinic/doctors/${d.id}/`, { method: "PATCH", body: { is_active: !d.is_active } });
    await load();
  };

  return (
    <section className="stall">
      <h2>{t("clinic.doctors")}</h2>
      {items && items.length === 0 ? (
        <p className="empty">{t("common.empty")}</p>
      ) : (
        <ul className="people">
          {(items ?? []).map((d) => (
            <li key={d.id}>
              <div className="who">
                <b>{d.full_name}</b>
                <span>
                  {d.phone}
                  {d.specialty && ` · ${d.specialty}`}
                </span>
                <span className="state small">
                  <span className={`mark ${d.is_active ? "done" : "struck"}`} aria-hidden="true" />
                  {d.is_active ? t("clinic.active") : t("clinic.inactive")}
                </span>
              </div>
              <button type="button" className={d.is_active ? "btn danger sm" : "btn ghost sm"} onClick={() => toggle(d)}>
                {d.is_active ? t("clinic.deactivate") : t("clinic.activate")}
              </button>
            </li>
          ))}
        </ul>
      )}
      <form onSubmit={add} style={{ marginTop: "1.5rem", paddingTop: "1.25rem", borderTop: "1px solid var(--line)" }}>
        <h3>{t("clinic.addDoctor")}</h3>
        <div className="fields" style={{ marginTop: "0.75rem" }}>
          <div className="field">
            <label htmlFor="doc_name">{t("clinic.fullName")}</label>
            <input id="doc_name" value={name} onChange={(e) => setName(e.target.value)} required />
          </div>
          <div className="field">
            <label htmlFor="doc_phone">{t("login.phone")}</label>
            <input id="doc_phone" type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} />
          </div>
        </div>
        <div className="form-actions">
          <button className="btn">{t("clinic.add")}</button>
        </div>
        {error && <p className="error" role="alert">{error}</p>}
      </form>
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
      items={[{ to: "/clinic", label: t("clinic.overview"), icon: "chart", end: true }]}
    >
      <PageHead title={user?.clinic_name ?? t("nav.clinic")} lead={t("clinic.lead")} />
      <div className="s-cols">
        <StatsPanel />
        <Doctors />
      </div>
    </StaffShell>
  );
}

export function AdminHome() {
  const { t } = useTranslation();
  const [clinics, setClinics] = useState<ClinicRow[]>([]);
  const [selected, setSelected] = useState<number | undefined>(undefined);
  const [name, setName] = useState("");
  const [city, setCity] = useState("");
  const [adminPhone, setAdminPhone] = useState("+998");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const load = useCallback(() => api<ClinicRow[]>("/admin/clinics/").then(setClinics, () => setClinics([])), []);
  useEffect(() => {
    void load();
  }, [load]);

  const create = async (e: FormEvent) => {
    e.preventDefault();
    setError("");
    try {
      await api("/admin/clinics/", { method: "POST", body: { name, city } });
      setName("");
      setCity("");
      await load();
    } catch (err) {
      setError(errorText(err, t("common.error")));
    }
  };

  const appoint = async (e: FormEvent) => {
    e.preventDefault();
    if (!selected) return;
    setError("");
    setMessage("");
    try {
      await api(`/admin/clinics/${selected}/admins/`, { method: "POST", body: { phone: adminPhone } });
      setMessage(t("admin.adminAdded"));
      setAdminPhone("+998");
    } catch (err) {
      setError(errorText(err, t("common.error")));
    }
  };

  const current = clinics.find((c) => c.id === selected);

  return (
    <StaffShell
      home="/admin"
      subtitle={t("nav.admin")}
      items={[{ to: "/admin", label: t("admin.clinics"), icon: "building", end: true }]}
    >
      <PageHead title={current?.name ?? t("admin.allClinics")} lead={current?.city || t("admin.lead")} />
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
            <div className="form-actions">
              <button className="btn">{t("admin.create")}</button>
            </div>
          </form>
        </div>
        <div className="s-grid">
          <StatsPanel clinicId={selected} />
          {selected && <Doctors clinicId={selected} />}
          {selected && (
            <form className="stall" onSubmit={appoint}>
              <h2>{t("admin.appointAdmin")}</h2>
              <div className="inline-form">
                <div className="field">
                  <label htmlFor="adm_phone">{t("login.phone")}</label>
                  <input id="adm_phone" type="tel" value={adminPhone} onChange={(e) => setAdminPhone(e.target.value)} />
                </div>
                <button className="btn">{t("clinic.add")}</button>
              </div>
              {message && <p className="ok" style={{ marginTop: "0.75rem" }}>{message}</p>}
            </form>
          )}
        </div>
      </div>
    </StaffShell>
  );
}
