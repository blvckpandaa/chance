import { useCallback, useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { api, errorText } from "../api";
import { useAuth } from "../auth";

export interface Appointment {
  id: number;
  clinic: number;
  clinic_name: string;
  clinic_address: string;
  doctor_name: string;
  starts_at: string;
  duration_minutes: number;
  status: string;
  reason: string;
  patient_phone: string | null;
}

interface Clinic {
  id: number;
  name: string;
  city: string;
  address: string;
}

export const fmtDateTime = (d: string) =>
  new Date(d).toLocaleString([], { dateStyle: "medium", timeStyle: "short" });

const JOURNEY = ["screening", "followup", "diagnosis", "treatment"] as const;

export function JourneyBar() {
  const { t } = useTranslation();
  const { user } = useAuth();
  const stage = user?.profile?.journey_stage ?? "screening";
  const current = JOURNEY.indexOf(stage as (typeof JOURNEY)[number]);
  return (
    <ol className="journey" aria-label={t("journey.title")}>
      {JOURNEY.map((s, i) => (
        <li key={s} className={i < current ? "done" : i === current ? "current" : ""}>
          {t(`journey.${s}`)}
        </li>
      ))}
    </ol>
  );
}

export default function AppointmentsCard() {
  const { t } = useTranslation();
  const [mine, setMine] = useState<Appointment[]>([]);
  const [clinics, setClinics] = useState<Clinic[]>([]);
  const [clinic, setClinic] = useState<string>("");
  const [slots, setSlots] = useState<Appointment[]>([]);
  const [error, setError] = useState("");

  const loadMine = useCallback(() => api<Appointment[]>("/me/appointments/").then(setMine), []);
  useEffect(() => {
    void loadMine();
    api<Clinic[]>("/clinics/").then(setClinics);
  }, [loadMine]);
  useEffect(() => {
    if (!clinic) return;
    api<Appointment[]>(`/slots/?clinic=${clinic}`).then(setSlots);
  }, [clinic]);

  const active = mine.find(
    (a) => ["booked", "confirmed"].includes(a.status) && new Date(a.starts_at) > new Date(),
  );

  const book = async (slot: number) => {
    setError("");
    try {
      await api("/me/appointments/", { method: "POST", body: { slot } });
      await loadMine();
      setSlots((s) => s.filter((x) => x.id !== slot));
    } catch (err) {
      setError(errorText(err, t("common.error")));
    }
  };

  const cancel = async (id: number) => {
    await api(`/me/appointments/${id}/cancel/`, { method: "POST" });
    await loadMine();
  };

  return (
    <section className="card">
      <h2>{t("appointments.title")}</h2>
      {active ? (
        <div>
          <p>
            <strong>{fmtDateTime(active.starts_at)}</strong> · {active.clinic_name}
            {active.clinic_address && `, ${active.clinic_address}`} · {active.doctor_name}
          </p>
          <p className="muted">{t(`appointments.status.${active.status}`)}</p>
          <button className="btn secondary" onClick={() => cancel(active.id)}>
            {t("appointments.cancel")}
          </button>
        </div>
      ) : (
        <>
          <label htmlFor="clinic">{t("appointments.clinic")}</label>
          <select id="clinic" value={clinic} onChange={(e) => setClinic(e.target.value)}>
            <option value="">{t("appointments.chooseClinic")}</option>
            {clinics.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
                {c.city && ` (${c.city})`}
              </option>
            ))}
          </select>
          {clinic && slots.length === 0 && <p className="muted">{t("appointments.noSlots")}</p>}
          <div className="slots">
            {slots.map((s) => (
              <button key={s.id} className="slot" onClick={() => book(s.id)}>
                {fmtDateTime(s.starts_at)}
                <span className="muted small">{s.doctor_name}</span>
              </button>
            ))}
          </div>
        </>
      )}
      {error && <p className="error">{error}</p>}
    </section>
  );
}
