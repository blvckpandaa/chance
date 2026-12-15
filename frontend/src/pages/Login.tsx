import { useState, type FormEvent } from "react";
import { Navigate, useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { api, errorText, homeFor, type User } from "../lib/api";
import { useAuth } from "../lib/auth";
import { Embrace, LangSwitch, Wordmark } from "../components/Brand";
import Icon from "../components/Icon";

interface VerifyResponse {
  access: string;
  refresh: string;
  user: User;
}

export default function Login() {
  const { t, i18n } = useTranslation();
  const { user, setSession } = useAuth();
  const navigate = useNavigate();
  const [phone, setPhone] = useState("+998");
  const [code, setCode] = useState("");
  const [step, setStep] = useState<"phone" | "code">("phone");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  if (user) return <Navigate to={homeFor(user.role)} replace />;

  const requestCode = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      await api("/auth/otp/request/", { method: "POST", body: { phone, language: i18n.language } });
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
      const data = await api<VerifyResponse>("/auth/otp/verify/", {
        method: "POST",
        body: { phone, code, language: localStorage.getItem("lang") ?? undefined },
      });
      setSession(data.access, data.refresh, data.user);
      navigate(homeFor(data.user.role), { replace: true });
    } catch (err) {
      setError(errorText(err, t("login.badCode")));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="auth">
      <header className="public-head">
        <nav className="public-bar">
          <Wordmark />
          <LangSwitch />
        </nav>
      </header>
      <main className="auth-main">
        <div className="auth-art">
          <Embrace />
          <p>{t("landing.motto")}</p>
        </div>
        <section className="auth-card">
          <h1>{t("login.title")}</h1>
          {step === "phone" ? (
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
          {error && (
            <p className="error" role="alert" style={{ marginTop: "1rem" }}>
              {error}
            </p>
          )}
        </section>
      </main>
      <footer className="page-foot">{t("app.disclaimer")}</footer>
    </div>
  );
}
