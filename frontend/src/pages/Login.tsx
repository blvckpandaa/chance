import { useEffect, useRef, useState, type FormEvent } from "react";
import { Link, Navigate, useLocation } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { ApiError, errorText, homeFor, loginRequest, miniApp, type User } from "../lib/api";
import { useAuth } from "../lib/auth";
import { readStart, startPath } from "../lib/start";
import { LanguageMenu } from "../components/Account";
import { Tulip, Wordmark } from "../components/Brand";
import Icon from "../components/Icon";
import TelegramLogin from "./TelegramLogin";
import type { AuthMethods, Session } from "../lib/telegram";

type OnSession = (session: Session) => void;

export default function Login({ mini = false, staff = false }: { mini?: boolean; staff?: boolean }) {
  const { t } = useTranslation();
  const { user, loading, setSession } = useAuth();
  const { search, hash, state } = useLocation();
  const task = readStart(search);
  const inTelegram = mini && new URLSearchParams(hash.slice(1)).has("tgWebAppData");
  const active = useRef(false);
  useEffect(() => {
    active.current = true;
    return () => { active.current = false; };
  }, []);

  const matches = ({ role }: User) => staff
    ? role === "doctor" || role === "clinic_admin" || role === "superadmin"
    : role === "patient";
  const accept: OnSession = (data) => {
    if (!active.current) return;
    if (!matches(data.user)) throw new Error("Unexpected account role");
    setSession(data.access, data.refresh, data.user);
  };

  if (staff && miniApp()) return <Navigate to="/login" replace />;
  if (loading) return null;
  if (user && matches(user)) {
    return <Navigate to={staff ? homeFor(user.role) : startPath(user, task)} replace />;
  }

  return (
    <div className={staff ? "auth auth-staff" : "auth"}>
      <header className="public-head">
        <nav className="public-bar">
          <Wordmark />
          <LanguageMenu />
        </nav>
      </header>
      <main className="auth-main">
        <div className="auth-art">
          <Tulip />
        </div>
        <section className="auth-card">
          <h1>{t(staff ? "landing.staff" : "login.title")}</h1>
          {!staff && task && <p className="login-task">{t(`landing.actions.${task}.title`)}</p>}
          {staff ? (
            <StaffLogin onSession={accept} />
          ) : (
            <PatientLogin inTelegram={inTelegram} onSession={accept} />
          )}
          {!mini && !miniApp() && (
            <div className="login-switch">
              <Link to={staff ? startPath(null, readStart(state?.search ?? "")) : "/staff/login"}
                state={!staff && task ? { search: `?start=${task}` } : null}>
                {t(staff ? "login.title" : "landing.staff")}
              </Link>
            </div>
          )}
        </section>
      </main>
      <footer className="page-foot">{t("app.disclaimer")}</footer>
    </div>
  );
}

function StaffLogin({ onSession }: { onSession: OnSession }) {
  const { t } = useTranslation();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (busy) return;
    const fields = new FormData(event.currentTarget);
    setBusy(true);
    setError("");
    try {
      const data = await loginRequest<Session>("staff/login", {
        clinic_code: String(fields.get("clinic_code")).trim(),
        login: String(fields.get("login")).trim(),
        password: fields.get("password"),
      });
      onSession(data);
    } catch (err) {
      if (err instanceof ApiError && (err.status === 400 || err.status === 401)) {
        setError("login.invalidStaff");
      } else {
        setError(err instanceof ApiError && err.status === 429 ? "login.limited" : "common.error");
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <p className="muted">{t("login.staffLead")}</p>
      <form onSubmit={submit}>
        <div className="field">
          <label htmlFor="clinic-code">{t("login.clinicCode")}</label>
          <input id="clinic-code" name="clinic_code" autoComplete="off" autoCapitalize="none" spellCheck={false} required />
        </div>
        <div className="field">
          <label htmlFor="staff-login">{t("login.username")}</label>
          <input id="staff-login" name="login" autoComplete="username" autoCapitalize="none" spellCheck={false} required />
        </div>
        <div className="field">
          <label htmlFor="staff-password">{t("login.password")}</label>
          <input id="staff-password" type="password" name="password" autoComplete="current-password" required />
        </div>
        {error && <p className="error" role="alert">{t(error)}</p>}
        <button className="btn" disabled={busy}>
          {t(busy ? "common.loading" : "login.signIn")} <Icon name="forward" />
        </button>
      </form>
    </>
  );
}

function PatientLogin({ inTelegram, onSession }: { inTelegram: boolean; onSession: OnSession }) {
  const { t, i18n } = useTranslation();
  const [methods, setMethods] = useState<AuthMethods | null>();
  const [sms, setSms] = useState(false);
  useEffect(() => {
    if (inTelegram) return;
    let current = true;
    loginRequest<AuthMethods>("methods").then(
      data => { if (current) setMethods(data); },
      () => { if (current) setMethods(null); },
    );
    return () => { current = false; };
  }, [inTelegram]);
  const telegram = inTelegram || (methods?.telegram && !sms);
  const [phone, setPhone] = useState("+998");
  const [code, setCode] = useState("");
  const [step, setStep] = useState<"phone" | "code">("phone");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const requestCode = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      await loginRequest("otp/request", { phone, language: i18n.language });
      setStep("code");
    } catch (err) {
      setError(errorText(err, t("common.error")));
    } finally {
      setBusy(false);
    }
  };

  const verify = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const data = await loginRequest<Session>("otp/verify", {
        phone, code, language: localStorage.getItem("lang") ?? undefined,
      });
      onSession(data);
    } catch (err) {
      setError(errorText(err, t("login.badCode")));
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      {telegram ? (
        <TelegramLogin mini={inTelegram} onSession={onSession} />
      ) : methods === undefined ? (
        <p role="status">{t("common.loading")}</p>
      ) : !methods?.sms ? (
        <>
          <p role="alert" className="error">{t("telegram.unavailable")}</p>
          <button type="button" className="btn" onClick={() => location.reload()}>{t("common.retry")}</button>
        </>
      ) : step === "phone" ? (
        <>
          <p className="muted">{t("login.lead")}</p>
          <form onSubmit={requestCode}>
            <div className="field">
              <label htmlFor="phone">{t("login.phone")}</label>
              <input
                id="phone"
                className="phone-input"
                type="tel"
                inputMode="tel"
                autoComplete="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                required
              />
            </div>
            <button className="btn" disabled={busy}>
              {busy ? t("common.loading") : t("login.getCode")}
              <Icon name="forward" />
            </button>
          </form>
        </>
      ) : (
        <>
          <p className="muted">{t("login.codeSent", { phone })}</p>
          <form onSubmit={verify}>
            <div className="field">
              <label htmlFor="code">{t("login.code")}</label>
              <input
                id="code"
                className="code-input"
                inputMode="numeric"
                autoComplete="one-time-code"
                maxLength={6}
                value={code}
                onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))}
                autoFocus
                required
              />
            </div>
            <button className="btn" disabled={busy || code.length !== 6}>
              {t("login.signIn")}
            </button>
            <div className="form-actions">
              <button type="button" className="linklike" onClick={() => setStep("phone")}>
                {t("login.changePhone")}
              </button>
            </div>
          </form>
        </>
      )}
      {!inTelegram && methods?.telegram && methods.sms && (
        <div className="form-actions">
          <button type="button" className="linklike" disabled={busy}
            onClick={() => { setError(""); setSms(!sms); setStep("phone"); setCode(""); }}>
            {t(sms ? "telegram.open" : "telegram.sms")}
          </button>
        </div>
      )}
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
    </>
  );
}
