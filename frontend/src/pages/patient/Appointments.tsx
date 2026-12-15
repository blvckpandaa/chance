import { useCallback, useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import StateMark from "../../components/StateMark";
import { api, errorText } from "../../lib/api";
import type { MyMammogram } from "./MyResults";
import { activeAppointment, type Appointment } from "../../lib/appointments";
import { useAuth } from "../../lib/auth";
import { dayKey, fmtDate, fmtDayHeading, fmtMonth, fmtTime, fmtWeekday, toDate } from "../../lib/format";

interface Clinic {
  id: number;
  name: string;
  city: string;
  region?: string;
  address: string;
}

const JOURNEY = ["screening", "followup", "diagnosis", "treatment"] as const;

export function JourneyBar() {
  const { t } = useTranslation();
  const { user } = useAuth();
  const stage = user?.profile?.journey_stage ?? "screening";
  const current = JOURNEY.indexOf(stage as (typeof JOURNEY)[number]);
  return (
    <ol className="journey" aria-label={t("journey.title")}>
      {JOURNEY.map((s, i) => (
        <li
          key={s}
          className={i < current ? "done" : i === current ? "current" : ""}
          aria-current={i === current ? "step" : undefined}
        >
          {t(`journey.${s}`)}
        </li>
      ))}
    </ol>
  );
}

/** Day box + time, clinic, doctor and the booking state. */
export function VisitSummary({ a, withDate = false, noDay = false }: { a: Appointment; withDate?: boolean; noDay?: boolean }) {
  const { t } = useTranslation();
  const d = toDate(a.starts_at);
  return (
    <div className={noDay ? "visit no-day" : "visit"} style={{ marginTop: "0.75rem" }}>
      {!noDay && (
        <div className="day" aria-hidden={!withDate}>
          <b>{d.getDate()}</b>
          <span>{fmtWeekday(d)}</span>
        </div>
      )}
      <div>
        <h3>
          {withDate && `${fmtDate(d)}, `}
          {fmtTime(d)}
        </h3>
        <p className="muted">
          {a.clinic_name}
          {a.clinic_address && `, ${a.clinic_address}`}
        </p>
        {a.doctor_name && <p className="small muted">{a.doctor_name}</p>}
        <p className="small" style={{ marginTop: "0.375rem" }}>
          <StateMark status={a.status}>{t(`appointments.status.${a.status}`)}</StateMark>
        </p>
      </div>
    </div>
  );
}

export default function AppointmentsCard({
  referrals = [], selectedId, onVisit,
}: {
  referrals?: MyMammogram[];
  selectedId?: number;
  onVisit?: (visit?: Appointment) => void;
}) {
  const { t } = useTranslation();
  const { user } = useAuth();
  const region = user?.profile?.region;
  const [mine, setMine] = useState<Appointment[]>([]);
  const [clinics, setClinics] = useState<Clinic[]>([]);
  const selected = referrals.find((m) => m.id === selectedId);
  const [clinic, setClinic] = useState(selected ? String(selected.clinic) : "");
  const [purpose, setPurpose] = useState(selected?.id);
  const referral = referrals.find((m) => String(m.clinic) === clinic);
  const [slots, setSlots] = useState<Appointment[]>([]);
  const [day, setDay] = useState("");
  const [picked, setPicked] = useState<Appointment | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const loadMine = useCallback(
    () =>
      api<Appointment[]>("/me/appointments/").then(
        (d) => setMine(Array.isArray(d) ? d : []),
        () => setMine([]),
      ),
    [],
  );
  useEffect(() => {
    void loadMine();
    api<Clinic[]>("/clinics/").then(
      (list) => {
        setClinics(list);
        if (list.length === 1) setClinic(current => current || String(list[0].id));
      },
      () => setClinics([]),
    );
  }, [loadMine]);
  useEffect(() => {
    setPicked(null);
    setSlots([]);
    if (!clinic) return;
    let live = true;
    api<Appointment[]>(`/slots/?clinic=${clinic}`).then(
      (list) => {
        if (!live) return;
        setSlots(list);
        setDay(list.length ? dayKey(list[0].starts_at) : "");
      },
      () => { if (live) setSlots([]); },
    );
    return () => { live = false; };
  }, [clinic]);

  const days = useMemo(() => {
    const map = new Map<string, Appointment[]>();
    for (const s of slots) {
      const k = dayKey(s.starts_at);
      map.set(k, [...(map.get(k) ?? []), s]);
    }
    return [...map.entries()];
  }, [slots]);
  const times = days.find(([k]) => k === day)?.[1] ?? [];

  const active = activeAppointment(mine);
  useEffect(() => { onVisit?.(active); }, [active, onVisit]);

  const book = async () => {
    if (!picked) return;
    setError("");
    setBusy(true);
    try {
      const followup = referral?.id === purpose ? purpose : undefined;
      await api("/me/appointments/", { method: "POST", body: { slot: picked.id, followup } });
      await loadMine();
      setSlots((s) => s.filter((x) => x.id !== picked.id));
      setPicked(null);
    } catch (err) {
      setError(errorText(err, t("common.error")));
    } finally {
      setBusy(false);
    }
  };

  const cancel = async (id: number) => {
    setError("");
    try {
      await api(`/me/appointments/${id}/cancel/`, { method: "POST" });
      await loadMine();
    } catch (err) {
      setError(errorText(err, t("common.error")));
    }
  };

  if (active) {
    return (
      <section className="stall">
        <h2>{t("next.visit.title")}</h2>
        <VisitSummary a={active} withDate />
        <div className="form-actions">
          <button className="btn danger" onClick={() => cancel(active.id)}>
            {t("appointments.cancel")}
          </button>
        </div>
        {error && <p className="error">{error}</p>}
      </section>
    );
  }

  const local = region ? clinics.filter(c => c.region === region) : [];
  const other = clinics.filter(c => c.region !== region);
  const option = (c: Clinic) => (
    <option key={c.id} value={c.id}>
      {c.name}{c.city && ` (${c.city})`}
    </option>
  );

  return (
    <section className="stall">
      <h2>{t("directory.online")}</h2>
      <div className="field">
        <label htmlFor="clinic">{t("appointments.clinic")}</label>
        <select id="clinic" value={clinic} onChange={(e) => setClinic(e.target.value)}>
          <option value="">{t("appointments.chooseClinic")}</option>
          {local.length ? (
            <>
              <optgroup label={t("directory.local")}>{local.map(option)}</optgroup>
              {other.length > 0 && <optgroup label={t("directory.others")}>{other.map(option)}</optgroup>}
            </>
          ) : clinics.map(option)}
        </select>
      </div>
      {referral && (
        <label className="check">
          <input type="checkbox" checked={purpose === referral.id}
            onChange={(e) => setPurpose(e.target.checked ? referral.id : undefined)} />
          <span>{t("results.bookFollowup", { date: fmtDate(referral.study_date) })}</span>
        </label>
      )}
      {clinic && slots.length === 0 && <p className="empty">{t("appointments.noSlots")}</p>}
      {days.length > 0 && (
        <>
          <p className="label" style={{ marginTop: "1.25rem", marginBottom: "0.5rem" }}>
            {t("appointments.day")}
          </p>
          <div className="days" role="group" aria-label={t("appointments.day")}>
            {days.map(([k, list]) => (
              <button
                key={k}
                type="button"
                className="day-btn"
                aria-pressed={k === day}
                aria-label={fmtDayHeading(list[0].starts_at)}
                onClick={() => {
                  setDay(k);
                  setPicked(null);
                }}
              >
                <span>{fmtWeekday(list[0].starts_at)}</span>
                <b>{toDate(list[0].starts_at).getDate()}</b>
                <span>{fmtMonth(list[0].starts_at)}</span>
              </button>
            ))}
          </div>
          <p className="label" style={{ marginTop: "1rem" }}>
            {t("appointments.time")}
          </p>
          <div className="times">
            {times.map((s) => (
              <button
                key={s.id}
                type="button"
                className="time-btn"
                aria-pressed={picked?.id === s.id}
                onClick={() => setPicked(s)}
              >
                <b>{fmtTime(s.starts_at)}</b>
                <span>{s.doctor_name}</span>
              </button>
            ))}
          </div>
          {picked && (
            <div className="confirm-bar" aria-live="polite">
              <p>
                <b>{fmtDayHeading(picked.starts_at)}, {fmtTime(picked.starts_at)}</b>
                <br />
                {picked.clinic_name}
                {picked.doctor_name && ` · ${picked.doctor_name}`}
              </p>
              <button className="btn" disabled={busy} onClick={book}>
                {t("appointments.confirm")}
              </button>
            </div>
          )}
        </>
      )}
      {error && <p className="error" role="alert">{error}</p>}
    </section>
  );
}
