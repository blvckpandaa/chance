import { useLayoutEffect } from "react";
import { Route, Routes, useLocation } from "react-router-dom";
import { RequireRole } from "./lib/auth";
import Landing from "./pages/Landing";
import Directory from "./pages/Directory";
import DoctorHome from "./pages/doctor/DoctorHome";
import Login from "./pages/Login";
import PatientHome from "./pages/patient/PatientHome";
import ClinicHome, { AdminHome } from "./pages/clinic/ClinicHome";

export default function App() {
  const { pathname } = useLocation();
  useLayoutEffect(() => {
    document.scrollingElement?.scrollTo({ top: 0, behavior: "instant" });
  }, [pathname]);
  return (
    <Routes>
      <Route path="/" element={<Landing />} />
      <Route path="/clinics" element={<Directory />} />
      <Route path="/telegram" element={<Login mini />} />
      <Route path="/login" element={<Login />} />
      <Route path="/staff/login" element={<Login key="staff" staff />} />
      <Route
        path="/patient/*"
        element={
          <RequireRole roles={["patient"]}>
            <PatientHome />
          </RequireRole>
        }
      />
      <Route
        path="/doctor/*"
        element={
          <RequireRole roles={["doctor"]}>
            <DoctorHome />
          </RequireRole>
        }
      />
      <Route
        path="/clinic/*"
        element={
          <RequireRole roles={["clinic_admin"]}>
            <ClinicHome />
          </RequireRole>
        }
      />
      <Route
        path="/admin/*"
        element={
          <RequireRole roles={["superadmin"]}>
            <AdminHome />
          </RequireRole>
        }
      />
    </Routes>
  );
}
