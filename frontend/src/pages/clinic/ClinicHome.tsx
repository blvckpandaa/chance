import { useCallback, useEffect, useState, type FormEvent } from "react";
import { useTranslation } from "react-i18next";
import { api, errorText } from "../../api";
import { useAuth } from "../../auth";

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

  return (
    <section className="card">
      <h2>{t("clinic.stats")}</h2>
      <div className="row tight">
        <label htmlFor="st_from">{t("schedule.from")}</label>
        <input id="st_from" type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
        <label htmlFor="st_to">{t("schedule.to")}</label>
        <input id="st_to" type="date" value={to} onChange={(e) => setTo(e.target.value)} />
      </div>
      {s && (
        <div className="grid stats">
          <div>
            <div className="stat">{s.examinations}</div>
            <div className="muted">{t("clinic.examinations")}</div>
            <div className="small muted">{t("clinic.patientsExamined", { n: s.patients_examined })}</div>
          </div>
          <div>
            <div className="stat">{pct(s.high_risk_share)}</div>
            <div className="muted">{t("clinic.highRiskShare")}</div>
            <div className="small muted">{t("clinic.ofAssessed", { n: s.risk_assessed })}</div>
          </div>
          <div>
            <div className="stat">{pct(s.followup_completed_share)}</div>
            <div className="muted">{t("clinic.followupDone")}</div>
            <div className="small muted">
              {t("clinic.followupOf", { done: s.followup_completed, total: s.followup_referred })}
            </div>
          </div>
          <div>
            <div className="stat">{pct(s.ai_agreement_share)}</div>
            <div className="muted">{t("clinic.aiAgreement")}</div>
            <div className="small muted">{t("clinic.reports", { n: s.reports })}</div>
          </div>
        </div>
      )}
      {s && (
        <p className="small muted">
          {t("clinic.levels")}: {(["low", "medium", "high", "refer"] as const)
            .map((l) => `${t(`risk.level.${l}`)} — ${s.risk_levels[l]}`)
            .join(" · ")}
        </p>
      )}
    </section>
  );
}

function Doctors({ clinicId }: { clinicId?: number }) {
  const { t } = useTranslation();
  const [items, setItems] = useState<DoctorRow[]>([]);
  const [phone, setPhone] = useState("+998");
  const [name, setName] = useState("");
  const [error, setError] = useState("");
  const query = clinicId ? `?clinic=${clinicId}` : "";

  const load = useCallback(() => api<DoctorRow[]>(`/clinic/doctors/${query}`).then(setItems), [query]);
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
    <section className="card">
      <h2>{t("clinic.doctors")}</h2>
      <div className="table-wrap">
        <table>
          <tbody>
            {items.map((d) => (
              <tr key={d.id}>
                <td>{d.full_name}</td>
                <td>{d.specialty}</td>
                <td>{d.phone}</td>
                <td>{d.is_active ? t("clinic.active") : t("clinic.inactive")}</td>
                <td>
                  <button className="linklike" onClick={() => toggle(d)}>
                    {d.is_active ? t("clinic.deactivate") : t("clinic.activate")}
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <form onSubmit={add}>
        <h2>{t("clinic.addDoctor")}</h2>
        <div className="grid">
          <div>
            <label htmlFor="doc_name">{t("clinic.fullName")}</label>
            <input id="doc_name" value={name} onChange={(e) => setName(e.target.value)} required />
          </div>
          <div>
            <label htmlFor="doc_phone">{t("login.phone")}</label>
            <input id="doc_phone" value={phone} onChange={(e) => setPhone(e.target.value)} />
          </div>
        </div>
        <button className="btn">{t("clinic.add")}</button>
        {error && <p className="error">{error}</p>}
      </form>
    </section>
  );
}

export default function ClinicHome() {
  const { t } = useTranslation();
  const { user } = useAuth();
  return (
    <>
      <section className="card">
        <h1>{t("nav.clinic")}</h1>
        {user?.clinic_name && <p className="muted">{user.clinic_name}</p>}
      </section>
      <StatsPanel />
      <Doctors />
    </>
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

  const load = useCallback(() => api<ClinicRow[]>("/admin/clinics/").then(setClinics), []);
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

  return (
    <>
      <section className="card">
        <h1>{t("nav.admin")}</h1>
        <label htmlFor="adm_clinic">{t("appointments.clinic")}</label>
        <select
          id="adm_clinic"
          value={selected ?? ""}
          onChange={(e) => setSelected(e.target.value ? Number(e.target.value) : undefined)}
        >
          <option value="">{t("admin.allClinics")}</option>
          {clinics.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name} ({t("admin.doctorsCount", { n: c.doctors_count })})
            </option>
          ))}
        </select>
      </section>
      <StatsPanel clinicId={selected} />
      {selected && <Doctors clinicId={selected} />}
      {selected && (
        <form className="card" onSubmit={appoint}>
          <h2>{t("admin.appointAdmin")}</h2>
          <label htmlFor="adm_phone">{t("login.phone")}</label>
          <div className="row tight">
            <input id="adm_phone" value={adminPhone} onChange={(e) => setAdminPhone(e.target.value)} />
            <button className="btn">{t("clinic.add")}</button>
          </div>
          {message && <p className="ok">{message}</p>}
        </form>
      )}
      <form className="card" onSubmit={create}>
        <h2>{t("admin.newClinic")}</h2>
        <div className="grid">
          <div>
            <label htmlFor="cl_name">{t("admin.clinicName")}</label>
            <input id="cl_name" value={name} onChange={(e) => setName(e.target.value)} required />
          </div>
          <div>
            <label htmlFor="cl_city">{t("admin.city")}</label>
            <input id="cl_city" value={city} onChange={(e) => setCity(e.target.value)} />
          </div>
        </div>
        <button className="btn">{t("admin.create")}</button>
      </form>
      {error && <p className="error">{error}</p>}
    </>
  );
}
