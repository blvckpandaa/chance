import { useState, type FormEvent } from "react";
import { Navigate, useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { api, errorText, homeFor, type User } from "../api";
import { useAuth } from "../auth";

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
        body: { phone, code, language: i18n.language },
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
    <section className="card narrow">
      <h1>{t("login.title")}</h1>
      {step === "phone" ? (
        <form onSubmit={requestCode}>
          <label htmlFor="phone">{t("login.phone")}</label>
          <input
            id="phone"
            type="tel"
            inputMode="tel"
            autoComplete="tel"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            required
          />
          <p className="muted small">{t("login.phoneHint")}</p>
          <button className="btn" disabled={busy}>
            {t("login.getCode")}
          </button>
        </form>
      ) : (
        <form onSubmit={verify}>
          <p>{t("login.codeSent", { phone })}</p>
          <label htmlFor="code">{t("login.code")}</label>
          <input
            id="code"
            inputMode="numeric"
            autoComplete="one-time-code"
            maxLength={6}
            value={code}
            onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))}
            required
          />
          <div className="row">
            <button className="btn" disabled={busy || code.length !== 6}>
              {t("login.signIn")}
            </button>
            <button type="button" className="btn secondary" onClick={() => setStep("phone")}>
              {t("login.changePhone")}
            </button>
          </div>
        </form>
      )}
      {error && <p className="error">{error}</p>}
    </section>
  );
}
