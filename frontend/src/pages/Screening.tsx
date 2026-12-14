import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { api, errorText } from "../api";

interface Screening {
  last_mammogram_date: string | null;
  next_due: string | null;
  telegram_linked: boolean;
  telegram_enabled: boolean;
  reminders: { id: number; kind: string; scheduled_for: string; status: string; sent_via: string }[];
}

const fmt = (d: string) => new Date(d).toLocaleDateString();

export default function ScreeningCard() {
  const { t } = useTranslation();
  const [data, setData] = useState<Screening | null>(null);
  const [last, setLast] = useState("");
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

  if (!data) return null;

  const saveLast = async () => {
    setError("");
    try {
      const d = await api<Screening>("/me/screening/", {
        method: "PATCH",
        body: { last_mammogram_date: last || null },
      });
      setData(d);
    } catch (err) {
      setError(errorText(err, t("common.error")));
    }
  };

  const linkTelegram = async () => {
    try {
      const { url } = await api<{ url: string }>("/me/telegram-link/", { method: "POST" });
      window.open(url, "_blank", "noopener");
    } catch (err) {
      setError(errorText(err, t("common.error")));
    }
  };

  return (
    <section className="card">
      <h2>{t("screening.title")}</h2>
      <p>
        {data.next_due
          ? t("screening.nextDue", { date: fmt(data.next_due) })
          : t("screening.noSchedule")}
      </p>
      <label htmlFor="last_mammo">{t("screening.lastMammogram")}</label>
      <div className="row tight">
        <input
          id="last_mammo"
          type="date"
          value={last}
          max={new Date().toISOString().slice(0, 10)}
          onChange={(e) => setLast(e.target.value)}
        />
        <button className="btn secondary" type="button" onClick={saveLast}>
          {t("common.save")}
        </button>
      </div>
      <p className="muted small">
        {data.telegram_linked ? t("screening.telegramLinked") : t("screening.smsDefault")}
      </p>
      {data.telegram_enabled && !data.telegram_linked && (
        <button className="btn secondary" type="button" onClick={linkTelegram}>
          {t("screening.linkTelegram")}
        </button>
      )}
      {error && <p className="error">{error}</p>}
    </section>
  );
}
