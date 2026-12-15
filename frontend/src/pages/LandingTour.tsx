import { useRef, useState, type KeyboardEvent } from "react";
import { useTranslation } from "react-i18next";
import { useInViewOnce } from "../lib/useInViewOnce";
import Icon from "../components/Icon";
import { fmtDate, fmtPct, fmtWeekday } from "../lib/format";

const steps = ["risk", "booking", "reminder"] as const;
const dates = ["2027-03-15", "2027-03-16", "2027-03-17", "2027-03-18", "2027-03-19"];
const hours = ["09:00", "10:30", "14:00", "15:30"];

function RiskExample() {
  const { t } = useTranslation();
  const [average, setAverage] = useState(false);
  const cases = average ? 10 : 12;
  const [grid, seen] = useInViewOnce<SVGSVGElement>();

  return (
    <>
      <div className="sample-options compare" role="group" aria-label={t("risk.fiveYear")}>
        {[false, true].map((isAverage) => (
          <button key={String(isAverage)} type="button" aria-pressed={average === isAverage}
            onClick={() => setAverage(isAverage)}>
            {isAverage ? t("riskSummary.avg") : t("landing.example.personal")}
            <b>{fmtPct(isAverage ? 1 : 1.2)}</b>
          </button>
        ))}
      </div>
      <svg ref={grid} viewBox="0 0 500 200" className="case-grid" data-seen={seen} aria-hidden="true">
        <defs>
          <pattern id="thousand" patternUnits="userSpaceOnUse" width="10" height="10">
            <circle cx="5" cy="5" r="3.15" fill="#dfdce7" />
          </pattern>
        </defs>
        <rect width="500" height="200" fill="url(#thousand)" />
        {Array.from({ length: 12 }, (_, i) => (
          <circle key={i} cx={5 + i * 10} cy="5" r="3.55"
            className={i < cases ? "marked" : ""} style={{ animationDelay: `${i * 14}ms` }} />
        ))}
      </svg>
      <p className="example-value" aria-live="polite">
        <span aria-hidden="true" />{t("landing.example.cases", { n: cases })}
      </p>
    </>
  );
}

interface Booking {
  date: string;
  time: string;
}

function BookingExample({ value, choose }: { value: Booking; choose: (v: Booking) => void }) {
  const { t } = useTranslation();
  return (
    <>
      <div className="sample-options calendar-days" role="group" aria-label={t("appointments.day")}>
        {dates.map((date) => (
          <button type="button" key={date} aria-label={fmtDate(date)}
            aria-pressed={date === value.date} onClick={() => choose({ ...value, date })}>
            {fmtWeekday(date)}<b>{Number(date.slice(-2))}</b>
          </button>
        ))}
      </div>
      <div className="sample-options calendar-times" role="group" aria-label={t("appointments.time")}>
        {hours.map((time) => (
          <button type="button" key={time} aria-pressed={time === value.time}
            onClick={() => choose({ ...value, time })}>{time}</button>
        ))}
      </div>
      <div className="selected-slot" aria-live="polite">
        <Icon name="calendar" />
        <b key={value.date + value.time}>{fmtDate(value.date)}, {value.time}</b>
      </div>
    </>
  );
}

function ReminderExample({ value }: { value: Booking }) {
  const { t } = useTranslation();
  const showSms = import.meta.env.DEV || import.meta.env.VITE_SMS_ENABLED === "1";
  const [telegram, setTelegram] = useState(!showSms);
  return (
    <>
      {showSms && <div className="sample-options channel" role="group" aria-label={t("landing.example.channel")}>
        {[false, true].map((tg) => (
          <button type="button" key={String(tg)} aria-pressed={telegram === tg} onClick={() => setTelegram(tg)}>
            {tg ? "Telegram" : "SMS"}
          </button>
        ))}
      </div>}
      <div aria-live="polite">
        <div key={String(telegram)} className="sample-message">
          <span className="message-symbol">
            <Icon name={telegram ? "send" : "chat"} />
          </span>
          <div>
            <b>{telegram ? "Chance · Telegram" : "Chance · SMS"}</b>
            <p>{t("landing.example.message", { date: fmtDate(value.date), time: value.time })}</p>
          </div>
        </div>
      </div>
    </>
  );
}

export default function LandingTour({ index, setIndex }: { index: number; setIndex: (step: number) => void }) {
  const { t } = useTranslation();
  const [booking, setBooking] = useState<Booking>({ date: dates[1], time: hours[1] });
  const tabs = useRef<(HTMLButtonElement | null)[]>([]);

  const advance = () => {
    const next = tabs.current[index + 1];
    setIndex(index + 1);
    next?.focus({ preventScroll: true });
    next?.scrollIntoView?.({ block: "start" });
  };

  const navigateTabs = (event: KeyboardEvent) => {
    const target = {
      ArrowRight: (index + 1) % steps.length,
      ArrowLeft: (index + steps.length - 1) % steps.length,
      Home: 0,
      End: steps.length - 1,
    }[event.key];
    if (target === undefined) return;
    event.preventDefault();
    setIndex(target);
    tabs.current[target]?.focus();
  };

  return (
    <section className="tour" id="steps" aria-labelledby="tour-title">
      <div className="landing-width">
        <h2 id="tour-title">{t("landing.how")}</h2>
        <div className="tour-tabs" role="tablist" aria-labelledby="tour-title" onKeyDown={navigateTabs}>
          <div className="tour-track" aria-hidden="true">
            <span style={{ transform: `scaleX(${index / (steps.length - 1)})` }} />
          </div>
          {steps.map((step, i) => (
            <button key={step} role="tab" type="button" id={`step-${step}`}
              ref={(item) => { tabs.current[i] = item; }}
              aria-controls={`panel-${step}`} aria-selected={index === i} tabIndex={index === i ? 0 : -1}
              className={index > i ? "visited" : ""} onClick={() => setIndex(i)}>
              <span aria-hidden="true">{i + 1}</span>
              {t(`landing.${step}.tab`)}
            </button>
          ))}
        </div>
        <div className="tour-panels">
          {steps.map((step, i) => (
            <div key={step} className="tour-panel" role="tabpanel" tabIndex={0} id={`panel-${step}`}
              aria-labelledby={`step-${step}`} hidden={i !== index}>
              <div className="tour-copy">
                <h3>{t(`landing.${step}.title`)}</h3>
                <p>{t(`landing.${step}.text`)}</p>
                <p>{t(`landing.${step}.more`)}</p>
                {step === "risk" && <p className="model-note">{t("landing.risk.note")}</p>}
              </div>
              <div className="example">
                <div className="example-head">
                  <b>{t(`landing.${step}.sample`)}</b>
                  <span>{t("landing.example.label")}</span>
                </div>
                {step === "risk" && <RiskExample />}
                {step === "booking" && <BookingExample value={booking} choose={setBooking} />}
                {step === "reminder" && <ReminderExample value={booking} />}
              </div>
            </div>
          ))}
        </div>
        <div className="tour-nav">
          <span>{t("landing.example.disclaimer")}</span>
          {index < steps.length - 1 ? (
            <button className="next-example" type="button" onClick={advance}>
              {t(`landing.${steps[index + 1]}.next`)}<Icon name="forward" />
            </button>
          ) : (
            <a className="next-example" href="#results">{t("landing.after")}<Icon name="forward" /></a>
          )}
        </div>
      </div>
    </section>
  );
}
