import { Link, Route, Routes } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { useAuth } from "../auth";
import ProfileForm from "./ProfileForm";
import { History, Questionnaire, ResultPage } from "./Risk";
import AppointmentsCard, { JourneyBar } from "./Appointments";
import MyResults from "./MyResults";
import ScreeningCard from "./Screening";

function Dashboard() {
  const { t } = useTranslation();
  const { user } = useAuth();
  const profile = user?.profile;
  const ready = Boolean(profile?.consent_given && profile?.birth_date);
  return (
    <>
      <section className="card">
        <h1>{t("nav.patient")}</h1>
        {ready && <JourneyBar />}
        {ready ? (
          <Link className="btn" to="/patient/risk/new">
            {t("home.cta")}
          </Link>
        ) : (
          <p className="muted">{t("profile.fillFirst")}</p>
        )}
      </section>
      <MyResults />
      {ready && <AppointmentsCard />}
      {ready && <ScreeningCard />}
      {ready && <History />}
      <ProfileForm />
    </>
  );
}

export default function PatientHome() {
  return (
    <Routes>
      <Route index element={<Dashboard />} />
      <Route path="risk/new" element={<Questionnaire />} />
      <Route path="risk/:id" element={<ResultPage />} />
    </Routes>
  );
}
