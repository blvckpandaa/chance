import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { api, errorText } from "../../lib/api";
import Icon from "../../components/Icon";
import { clinicDate, fmtBig } from "../../lib/format";

export interface Screening {
  last_mammogram_date: string | null;
  next_due: string | null;
  telegram_linked: boolean;
  telegram_enabled: boolean;
  sms_enabled?: boolean;
  reminders: { id: number; kind: string; scheduled_for: string; status: string; sent_via: string }[];
}

/** Mammography schedule and reminder channel, on the profile page. */
export default function Reminders() {
  const { t } = useTranslation();
  const [data, setData] = useState<Screening | null>();
  const [last, setLast] = useState("");
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    api<Screening>("/me/screening/").then(
      (d) => {
        setData(d);
        setLast(d.last_mammogram_date ?? "");
      },
      () => setData(null),
    );
  }, []);

  if (data === undefined) return <p>{t("common.loading")}</p>;
  if (!data) return <p className="error" role="alert">{t("common.error")}</p>;

  const saveLast = async () => {
    setError("");
    setSaved(false);
    try {
      const d = await api<Screening>("/me/screening/", {
        method: "PATCH",
        body: { last_mammogram_date: last || null },
      });
      setData(d);
      setSaved(true);
    } catch (err) {
      setError(errorText(err, t("common.error")));
    }
  };

  const linkTelegram = async () => {
    try {
      const { url, linked } = await api<{ url?: string; linked?: boolean }>("/me/telegram-link/", { method: "POST" });
      if (linked) setData(current => current && { ...current, telegram_linked: true });
      else if (url) window.open(url, "_blank", "noopener");
    } catch (err) {
      setError(errorText(err, t("common.error")));
    }
  };

  return (
    <section className="stall">
      <h2>{t("screening.title")}</h2>
      <p>
        {data.next_due
          ? t("screening.nextDue", { date: fmtBig(data.next_due) })
          : t("screening.noSchedule")}
      </p>
      <div className="inline-form" style={{ marginTop: "1.25rem" }}>
        <div className="field">
          <label htmlFor="last_mammo">{t("screening.lastMammogram")}</label>
          <input
            id="last_mammo"
            type="date"
            value={last}
            max={clinicDate()}
            onChange={(e) => setLast(e.target.value)}
          />
        </div>
        <button className="btn ghost" type="button" onClick={saveLast}>
          {t("common.save")}
        </button>
      </div>
      {saved && <p className="ok small" style={{ marginTop: "0.5rem" }}>{t("profile.saved")}</p>}
      <p className="note" style={{ marginTop: "1.25rem" }}>
        {data.telegram_linked ? t("screening.telegramLinked") : data.sms_enabled ? t("screening.smsEnabled") : t("screening.smsDefault")}
      </p>
      {data.telegram_enabled && !data.telegram_linked && (
        <button className="btn ghost block" type="button" onClick={linkTelegram} style={{ marginTop: "0.75rem" }}>
          <Icon name="send" />
          {t("screening.linkTelegram")}
        </button>
      )}
      {error && <p className="error">{error}</p>}
    </section>
  );
}
