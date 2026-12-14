import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import { useTranslation } from "react-i18next";
import { api, errorText } from "../../lib/api";
import { PageHead } from "../../components/StaffShell";
import { dayKey, fmtDayHeading, fmtTime } from "../../lib/format";
import StateMark from "../../components/StateMark";
import type { Appointment } from "../../lib/appointments";

const ACTIONS: Record<string, string[]> = {
  free: ["cancel"],
  booked: ["confirm", "cancel"],
  confirmed: ["complete", "no_show", "cancel"],
};
const BUSY = ["booked", "confirmed", "completed", "no_show"];

export default function Schedule() {
  const { t } = useTranslation();
  const [items, setItems] = useState<Appointment[] | null>(null);
  const [date, setDate] = useState(new Date(Date.now() + 86400000).toISOString().slice(0, 10));
  const [start, setStart] = useState("09:00");
  const [end, setEnd] = useState("13:00");
  const [duration, setDuration] = useState(20);
  const [error, setError] = useState("");

  const load = useCallback(() => api<Appointment[]>("/doctor/slots/").then(setItems, () => setItems([])), []);
  useEffect(() => {
    void load();
  }, [load]);

  const days = useMemo(() => {
    const map = new Map<string, Appointment[]>();
    for (const a of [...(items ?? [])].sort((x, y) => x.starts_at.localeCompare(y.starts_at))) {
      const k = dayKey(a.starts_at);
      map.set(k, [...(map.get(k) ?? []), a]);
    }
    return [...map.entries()];
  }, [items]);

  const create = async (e: FormEvent) => {
    e.preventDefault();
    setError("");
    try {
      await api("/doctor/slots/", { method: "POST", body: { date, start, end, duration_minutes: duration } });
      await load();
    } catch (err) {
      setError(errorText(err, t("common.error")));
    }
  };

  const act = async (a: Appointment, action: string) => {
    // actions that a patient will feel ask first; removing an empty slot does not
    if (a.patient_phone && (action === "cancel" || action === "no_show")) {
      const ok = window.confirm(
        t(`schedule.ask.${action}`, { who: a.patient_name || a.patient_phone, time: fmtTime(a.starts_at) }),
      );
      if (!ok) return;
    }
    const id = a.id;
    setError("");
    try {
      await api(`/doctor/appointments/${id}/${action}/`, { method: "POST" });
      await load();
    } catch (err) {
      setError(errorText(err, t("common.error")));
    }
  };

  return (
    <>
      <PageHead title={t("schedule.title")} lead={t("schedule.lead")} />
      {error && <p className="error" role="alert" style={{ marginBottom: "1rem" }}>{error}</p>}
      <form className="stall slot-form" onSubmit={create}>
        <h2>{t("schedule.addSlots")}</h2>
        <div className="inline-form">
          <div className="field">
            <label htmlFor="s_date">{t("schedule.date")}</label>
            <input id="s_date" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
          </div>
          <div className="field">
            <label htmlFor="s_start">{t("schedule.from")}</label>
            <input id="s_start" type="time" value={start} onChange={(e) => setStart(e.target.value)} />
          </div>
          <div className="field">
            <label htmlFor="s_end">{t("schedule.to")}</label>
            <input id="s_end" type="time" value={end} onChange={(e) => setEnd(e.target.value)} />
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
          <button className="btn">{t("schedule.create")}</button>
        </div>
      </form>
      <section className="stall" style={{ marginTop: "1.25rem" }}>
          {!items ? (
            <p className="empty">{t("common.loading")}</p>
          ) : days.length === 0 ? (
            <p className="empty">{t("schedule.empty")}</p>
          ) : (
            days.map(([k, list]) => {
              const live = list.filter((a) => a.status !== "cancelled");
              const busy = live.filter((a) => BUSY.includes(a.status)).length;
              return (
                <div className="day-block" key={k}>
                  <header>
                    <h3>{fmtDayHeading(list[0].starts_at)}</h3>
                    <span className="small muted">{t("schedule.capacity", { busy, total: live.length })}</span>
                  </header>
                  <div className="capacity" aria-hidden="true">
                    {list.map((a) => (
                      <i key={a.id} className={a.status} />
                    ))}
                  </div>
                  <div className="table-wrap">
                    <table className="table">
                      <tbody>
                        {list.map((a) => (
                          <tr key={a.id}>
                            <td className="num" style={{ width: "4.5rem", fontWeight: 650 }}>
                              {fmtTime(a.starts_at)}
                            </td>
                            <td className="who">
                              {a.patient_phone ? (
                                <>
                                  <b>{a.patient_name || a.patient_phone}</b>
                                  {a.patient_name && <span>{a.patient_phone}</span>}
                                </>
                              ) : (
                                <span>—</span>
                              )}
                            </td>
                            <td>
                              <StateMark status={a.status}>{t(`appointments.status.${a.status}`)}</StateMark>
                            </td>
                            <td>
                              <div className="actions">
                                {(ACTIONS[a.status] ?? []).map((action) => {
                                  const empty = a.status === "free";
                                  return (
                                    <button
                                      key={action}
                                      type="button"
                                      className={
                                        empty
                                          ? "btn quiet sm"
                                          : action === "cancel"
                                            ? "btn danger sm"
                                            : action === "confirm"
                                              ? "btn sm"
                                              : "btn ghost sm"
                                      }
                                      onClick={() => act(a, action)}
                                    >
                                      {t(`schedule.action.${empty ? "remove" : action}`)}
                                    </button>
                                  );
                                })}
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              );
            })
          )}
      </section>
    </>
  );
}
