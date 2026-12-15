import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { api, errorText } from "../../lib/api";
import { PageHead } from "../../components/StaffShell";
import { clinicDate, dayKey, fmtBig, fmtTime } from "../../lib/format";
import Icon from "../../components/Icon";
import type { Appointment } from "../../lib/appointments";

const ACTIONS: Record<string, string[]> = {
  free: ["cancel"],
  booked: ["confirm", "cancel"],
  confirmed: ["complete", "no_show", "cancel"],
};
const BUSY = ["booked", "confirmed", "completed", "no_show"];

const filters = ["all", "pending", "open"] as const;
type Filter = typeof filters[number];

function ScheduleDetails({ slot, busy, act }: {
  slot: Appointment; busy: boolean; act: (a: Appointment, action: string) => void;
}) {
  const { t } = useTranslation();
  const name = slot.patient_name || slot.patient_phone;
  const free = slot.status === "free";
  const status = slot.status === "booked" ? "schedule.desk.waiting" : `appointments.status.${slot.status}`;
  return (
    <>
      <section className="stall slot-details">
        <div className="slot-date">
          <span>{fmtBig(slot.starts_at)}</span>
          <b>{fmtTime(slot.starts_at)}</b>
        </div>
        <h2>{name || t(free ? "schedule.desk.free" : status)}</h2>
        <p className="slot-state">
          <Icon name={slot.status === "confirmed" ? "check" : "clock"} />
          {name ? t(status) : t("schedule.desk.duration", { n: slot.duration_minutes })}
        </p>
        {slot.patient_name && slot.patient_phone && <p className="muted">{slot.patient_phone}</p>}
        {slot.reason && <p>{slot.reason}</p>}
        {slot.status === "booked" && <p>{t("schedule.desk.explain")}</p>}
        {(ACTIONS[slot.status] ?? []).map((action, index) => (
          <button key={action} type="button" disabled={busy} onClick={() => act(slot, action)}
            className={`btn block ${index === 0 && !free ? "approve" : action === "cancel" ? "quiet" : "ghost"}`}>
            {t(free ? "schedule.action.remove" : action === "confirm" || action === "cancel"
              ? `schedule.desk.${action}` : `schedule.action.${action}`)}
            {action === "confirm" && <Icon name="forward" />}
          </button>
        ))}
      </section>
      {slot.patient_phone && (
        <Link className="patient-record" to="/doctor/patients" state={{ phone: slot.patient_phone }}>
          <span className="slot-avatar"><Icon name="folder" /></span>
          {t("schedule.desk.card")}<Icon name="forward" />
        </Link>
      )}
    </>
  );
}

function SlotList({ slots, active, choose }: {
  slots: Appointment[]; active?: number; choose: (id: number) => void;
}) {
  const { t } = useTranslation();
  return (
    <ul className="slot-list">
      {slots.map((slot) => {
        const name = slot.patient_name || slot.patient_phone;
        const initials = slot.patient_name?.trim().split(/\s+/).slice(0, 2).map(n => n[0]).join("").toUpperCase();
        const status = slot.status === "booked" ? "schedule.desk.waiting"
          : slot.status === "confirmed" ? "schedule.desk.approved"
          : slot.status === "free" ? "schedule.desk.available" : `appointments.status.${slot.status}`;
        return (
          <li key={slot.id}>
            <button type="button" aria-pressed={slot.id === active} aria-controls="slot-details"
              onClick={() => choose(slot.id)} className={slot.status}>
              <time dateTime={slot.starts_at}>{fmtTime(slot.starts_at)}</time>
              <span className="slot-avatar" aria-hidden="true">
                {initials || <Icon name={name ? "user" : "clock"} />}
              </span>
              <span className="slot-name">
                <b>{name || t(slot.status === "free" ? "schedule.desk.free" : status)}</b>
                <small>{!name && slot.status !== "free"
                  ? t("schedule.desk.duration", { n: slot.duration_minutes }) : t(status)}</small>
              </span>
              <Icon name="chevron" />
            </button>
          </li>
        );
      })}
    </ul>
  );
}

export default function Schedule() {
  const { t } = useTranslation();
  const [items, setItems] = useState<Appointment[] | null>(null);
  const [day, setDay] = useState("");
  const [filter, setFilter] = useState<Filter>("all");
  const [choice, setChoice] = useState<number>();
  const [adding, setAdding] = useState(false);
  const [date, setDate] = useState(clinicDate(1));
  const [start, setStart] = useState("09:00");
  const [end, setEnd] = useState("13:00");
  const [duration, setDuration] = useState(20);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const details = useRef<HTMLDivElement>(null);

  const load = useCallback(async () => {
    setError("");
    try {
      setItems(await api<Appointment[]>("/doctor/slots/"));
    } catch (err) {
      setError(errorText(err, t("common.error")));
    }
  }, [t]);

  useEffect(() => { void load(); }, [load]);

  const days = useMemo(() => {
    const map = new Map<string, Appointment[]>();
    const sorted = [...(items ?? [])].sort((a, b) => Date.parse(a.starts_at) - Date.parse(b.starts_at));
    for (const slot of sorted) {
      const key = dayKey(slot.starts_at);
      const daySlots = map.get(key);
      if (daySlots) daySlots.push(slot);
      else map.set(key, [slot]);
    }
    return map;
  }, [items]);

  const dates = [...days.keys()];
  const today = clinicDate();
  const current = days.has(day) ? day : dates.find(key => key >= today) ?? dates[0];
  const position = dates.indexOf(current);
  const list = days.get(current) ?? [];
  const groups = {
    all: list,
    pending: list.filter(a => a.status === "booked"),
    open: list.filter(a => a.status === "free"),
  };
  const visible = groups[filter];
  const selected = visible.find(a => a.id === choice) ?? visible.find(a => a.status === "booked") ?? visible[0];
  const changeDay = (value: string) => {
    setDay(value);
    setChoice(undefined);
    setNotice("");
  };

  const create = async (e: FormEvent) => {
    e.preventDefault();
    setError("");
    setNotice("");
    setBusy(true);
    try {
      const created = await api<Appointment[]>("/doctor/slots/", {
        method: "POST", body: { date, start, end, duration_minutes: duration },
      });
      await load();
      setFilter("all");
      setDay(date);
      setChoice(created[0]?.id);
      setAdding(false);
      setNotice(t(created.length ? "schedule.desk.created" : "schedule.desk.unchanged"));
    } catch (err) {
      setError(errorText(err, t("common.error")));
    } finally {
      setBusy(false);
    }
  };

  const act = async (a: Appointment, action: string) => {
    if (a.patient_phone && (action === "cancel" || action === "no_show")) {
      const who = a.patient_name || a.patient_phone;
      if (!window.confirm(t(`schedule.ask.${action}`, { who, time: fmtTime(a.starts_at) }))) return;
    }
    setError("");
    setNotice("");
    setBusy(true);
    try {
      const updated = await api<Appointment>(`/doctor/appointments/${a.id}/${action}/`, { method: "POST" });
      setItems(old => old && old.map(slot => slot.id === a.id ? updated : slot));
      setFilter("all");
      setChoice(a.id);
      setNotice(t("schedule.desk.changed"));
    } catch (err) {
      setError(errorText(err, t("common.error")));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="schedule">
      <PageHead title={t("schedule.desk.title")}>
        {dates.length > 0 && (
          <div className="date-picker">
            <button className="icon-btn" type="button" aria-label={t("schedule.desk.prev")}
              disabled={position <= 0} onClick={() => changeDay(dates[position - 1])}>
              <Icon name="prev" />
            </button>
            <select aria-label={t("schedule.date")} value={current} onChange={e => changeDay(e.target.value)}>
              {dates.map(key => <option key={key} value={key}>{fmtBig(key)}</option>)}
            </select>
            <button className="icon-btn" type="button" aria-label={t("schedule.desk.next")}
              disabled={position >= dates.length - 1} onClick={() => changeDay(dates[position + 1])}>
              <Icon name="chevron" />
            </button>
          </div>
        )}
        <button type="button" className="btn add-slots" aria-expanded={adding}
          aria-controls="slot-form" onClick={() => setAdding(!adding)}>
          <Icon name={adding ? "minus" : "plus"} />
          {t(adding ? "schedule.desk.close" : "schedule.desk.add")}
        </button>
      </PageHead>
      {error && <p className="error" role="alert">{error} <button className="linklike" onClick={load}>{t("common.retry")}</button></p>}
      {notice && <p role="status" className="ok">{notice}</p>}
      <form id="slot-form" hidden={!adding} className="stall slot-form" onSubmit={create}>
        <h2>{t("schedule.addSlots")}</h2>
        <p className="muted">{t("schedule.lead")}</p>
        <div className="inline-form">
          <div className="field">
            <label htmlFor="s_date">{t("schedule.date")}</label>
            <input id="s_date" min={clinicDate()} required type="date" value={date} onChange={(e) => setDate(e.target.value)} />
          </div>
          <div className="field">
            <label htmlFor="s_start">{t("schedule.from")}</label>
            <input id="s_start" type="time" required value={start} onChange={(e) => setStart(e.target.value)} />
          </div>
          <div className="field">
            <label htmlFor="s_end">{t("schedule.to")}</label>
            <input id="s_end" type="time" required value={end} onChange={(e) => setEnd(e.target.value)} />
          </div>
          <div className="field">
            <label htmlFor="s_dur">{t("schedule.duration")}</label>
            <input
              id="s_dur"
              type="number"
              min={10}
              max={120}
              value={duration}
              onChange={(e) => setDuration(Number(e.target.value))}
            />
          </div>
          <button className="btn" disabled={busy}>{t("schedule.create")}</button>
        </div>
      </form>
      {items === null ? (
        !error && <p className="stall empty">{t("common.loading")}</p>
      ) : !dates.length ? (
        <p className="stall empty">{t("schedule.empty")}</p>
      ) : (
        <div className="schedule-grid">
          <section className="stall roster" aria-label={t("schedule.title")}>
            <div className="segmented" role="group" aria-label={t("schedule.desk.filter")}>
              {filters.map(f => (
                <button key={f} type="button" aria-pressed={filter === f}
                  onClick={() => { setFilter(f); setChoice(undefined); setNotice(""); }}>
                  {t(`schedule.desk.${f}`)} <b>{groups[f].length}</b>
                </button>
              ))}
            </div>
            {visible.length ? (
              <SlotList slots={visible} active={selected?.id} choose={id => {
                setChoice(id);
                setNotice("");
                if (window.matchMedia?.("(max-width: 55rem)").matches) {
                  details.current?.focus();
                  details.current?.scrollIntoView({ block: "nearest" });
                }
              }} />
            ) : <p className="empty">{t("schedule.desk.none")}</p>}
            <p className="roster-count muted small">
              {t("schedule.capacity", {
                busy: list.filter(a => BUSY.includes(a.status)).length,
                total: list.filter(a => a.status !== "cancelled").length,
              })}
            </p>
          </section>
          <div className="details-col" tabIndex={-1} id="slot-details" ref={details}>
            {selected && <ScheduleDetails slot={selected} busy={busy} act={act} />}
          </div>
        </div>
      )}
    </div>
  );
}
