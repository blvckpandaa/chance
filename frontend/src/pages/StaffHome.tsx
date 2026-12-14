import { useTranslation } from "react-i18next";
import { useAuth } from "../auth";

export default function StaffHome({ titleKey }: { titleKey: string }) {
  const { t } = useTranslation();
  const { user } = useAuth();
  return (
    <section className="card">
      <h1>{t(titleKey)}</h1>
      {user?.clinic_name && <p className="muted">{user.clinic_name}</p>}
      <p className="muted">{t("pages.placeholder")}</p>
    </section>
  );
}
