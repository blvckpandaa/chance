import { useCallback, useEffect, useState, type FormEvent } from "react";
import { useTranslation } from "react-i18next";
import { api, errorText } from "../../api";
import { fmtDateTime, type Appointment } from "../Appointments";

const ACTIONS: Record<string, string[]> = {
  free: ["cancel"],
  booked: ["confirm", "cancel"],
  confirmed: ["complete", "no_show", "cancel"],
};

export default function Schedule() {
  const { t } = useTranslation();
  const [items, setItems] = useState<Appointment[]>([]);
  const [date, setDate] = useState(new Date(Date.now() + 86400000).toISOString().slice(0, 10));
  const [start, setStart] = useState("09:00");
  const [end, setEnd] = useState("13:00");
  const [duration, setDuration] = useState(20);
  const [error, setError] = useState("");

  const load = useCallback(() => api<Appointment[]>("/doctor/slots/").then(setItems), []);
  useEffect(() => {
    void load();
  }, [load]);

  const create = async (e: FormEvent) => {
    e.preventDefault();
    setError("");
    try {
      await api("/doctor/slots/", {
        method: "POST",
        body: { date, start, end, duration_minutes: duration },
      });
      await load();
    } catch (err) {
      setError(errorText(err, t("common.error")));
    }
  };

  const act = async (id: number, action: string) => {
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
      <form className="card" onSubmit={create}>
        <h2>{t("schedule.addSlots")}</h2>
        <div className="grid">
          <div>
            <label htmlFor="s_date">{t("schedule.date")}</label>
            <input id="s_date" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
          </div>
          <div>
            <label htmlFor="s_start">{t("schedule.from")}</label>
            <input id="s_start" type="time" value={start} onChange={(e) => setStart(e.target.value)} />
          </div>
          <div>
            <label htmlFor="s_end">{t("schedule.to")}</label>
            <input id="s_end" type="time" value={end} onChange={(e) => setEnd(e.target.value)} />
          </div>
          <div>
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
        </div>
        <button className="btn">{t("schedule.create")}</button>
        {error && <p className="error">{error}</p>}
      </form>
      <section className="card">
        <h2>{t("schedule.title")}</h2>
        <div className="table-wrap">
          <table>
            <tbody>
              {items.map((a) => (
                <tr key={a.id}>
                  <td>{fmtDateTime(a.starts_at)}</td>
                  <td>{a.patient_phone ?? "—"}</td>
                  <td>{t(`appointments.status.${a.status}`)}</td>
                  <td className="row tight">
                    {(ACTIONS[a.status] ?? []).map((action) => (
                      <button key={action} className="linklike" onClick={() => act(a.id, action)}>
                        {t(`schedule.action.${action}`)}
                      </button>
                    ))}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {items.length === 0 && <p className="muted">{t("common.empty")}</p>}
      </section>
    </>
  );
}
