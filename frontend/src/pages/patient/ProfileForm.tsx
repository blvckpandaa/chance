import { useState, type FormEvent } from "react";
import { useTranslation } from "react-i18next";
import { api, errorText, type PatientProfile } from "../../lib/api";
import { useAuth } from "../../lib/auth";
import RegionSelect from "../../components/RegionSelect";

export default function ProfileForm({ onSaved }: { onSaved?: () => void }) {
  const { t } = useTranslation();
  const { user, reload } = useAuth();
  const p = user?.profile;
  const [firstName, setFirstName] = useState(p?.first_name ?? "");
  const [lastName, setLastName] = useState(p?.last_name ?? "");
  const [birthDate, setBirthDate] = useState(p?.birth_date ?? "");
  const [region, setRegion] = useState(p?.region ?? "");
  const [consent, setConsent] = useState(p?.consent_given ?? false);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);
  const [busy, setBusy] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError("");
    setSaved(false);
    setBusy(true);
    try {
      await api<PatientProfile>("/me/profile/", {
        method: "PATCH",
        body: {
          first_name: firstName,
          last_name: lastName,
          birth_date: birthDate || null,
          region,
          consent_given: consent,
        },
      });
      await reload();
      setSaved(true);
      onSaved?.();
    } catch (err) {
      setError(errorText(err, t("common.error")));
    } finally {
      setBusy(false);
    }
  };

  return (
    <form className="stall" onSubmit={submit}>
      <h2>{t("profile.about")}</h2>
      <div className="fields">
        <div className="field">
          <label htmlFor="first_name">{t("profile.firstName")}</label>
          <input id="first_name" autoComplete="given-name" value={firstName} onChange={(e) => setFirstName(e.target.value)} />
        </div>
        <div className="field">
          <label htmlFor="last_name">{t("profile.lastName")}</label>
          <input id="last_name" autoComplete="family-name" value={lastName} onChange={(e) => setLastName(e.target.value)} />
        </div>
        <div className="field">
          <label htmlFor="birth_date">{t("profile.birthDate")}</label>
          <input id="birth_date" type="date" autoComplete="bday" value={birthDate} onChange={(e) => setBirthDate(e.target.value)} />
        </div>
        <RegionSelect value={region} onChange={setRegion} optional />
      </div>
      <p className="small muted">{t("directory.preference")}</p>
      <label className="check" style={{ marginTop: "1.25rem" }}>
        <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} />
        <span>{t("profile.consent")}</span>
      </label>
      <div className="form-actions">
        <button className="btn" disabled={busy}>
          {t("common.save")}
        </button>
        {saved && <span className="ok">{t("profile.saved")}</span>}
      </div>
      {error && <p className="error" role="alert">{error}</p>}
    </form>
  );
}
