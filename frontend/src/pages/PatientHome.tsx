import { useTranslation } from "react-i18next";
import { useAuth } from "../auth";
import ProfileForm from "./ProfileForm";

export default function PatientHome() {
  const { t } = useTranslation();
  const { user } = useAuth();
  const profile = user?.profile;
  const ready = Boolean(profile?.consent_given && profile?.birth_date);

  return (
    <>
      <section className="card">
        <h1>{t("nav.patient")}</h1>
        {!ready && <p className="muted">{t("profile.fillFirst")}</p>}
      </section>
      <ProfileForm />
    </>
  );
}
