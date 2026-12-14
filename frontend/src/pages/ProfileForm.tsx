import { useState, type FormEvent } from "react";
import { useTranslation } from "react-i18next";
import { api, errorText, type PatientProfile } from "../api";
import { useAuth } from "../auth";

export default function ProfileForm({ onSaved }: { onSaved?: () => void }) {
  const { t } = useTranslation();
  const { user, reload } = useAuth();
  const p = user?.profile;
  const [firstName, setFirstName] = useState(p?.first_name ?? "");
  const [lastName, setLastName] = useState(p?.last_name ?? "");
  const [birthDate, setBirthDate] = useState(p?.birth_date ?? "");
  const [consent, setConsent] = useState(p?.consent_given ?? false);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError("");
    setSaved(false);
    try {
      await api<PatientProfile>("/me/profile/", {
        method: "PATCH",
        body: {
          first_name: firstName,
          last_name: lastName,
          birth_date: birthDate || null,
          consent_given: consent,
        },
      });
      await reload();
      setSaved(true);
      onSaved?.();
    } catch (err) {
      setError(errorText(err, t("common.error")));
    }
  };

  return (
    <form className="card" onSubmit={submit}>
      <h2>{t("profile.title")}</h2>
      <div className="grid">
        <div>
          <label htmlFor="first_name">{t("profile.firstName")}</label>
          <input id="first_name" value={firstName} onChange={(e) => setFirstName(e.target.value)} />
        </div>
        <div>
          <label htmlFor="last_name">{t("profile.lastName")}</label>
          <input id="last_name" value={lastName} onChange={(e) => setLastName(e.target.value)} />
        </div>
        <div>
          <label htmlFor="birth_date">{t("profile.birthDate")}</label>
          <input
            id="birth_date"
            type="date"
            value={birthDate}
            onChange={(e) => setBirthDate(e.target.value)}
          />
        </div>
      </div>
      <label className="check">
        <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} />
        <span>{t("profile.consent")}</span>
      </label>
      <button className="btn">{t("common.save")}</button>
      {saved && <span className="ok"> {t("profile.saved")}</span>}
      {error && <p className="error">{error}</p>}
    </form>
  );
}
