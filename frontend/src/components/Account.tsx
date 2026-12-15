import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { useAuth } from "../lib/auth";
import Icon from "./Icon";
import { LangSwitch } from "./Brand";
import StaffPassword from "./StaffPassword";

function Popup({ label, trigger, children }: { label: string; trigger: ReactNode; children: ReactNode }) {
  const id = useId();
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const toggle = useRef<HTMLButtonElement>(null);
  const { i18n } = useTranslation();

  useEffect(() => {
    if (!open) return;
    const chosen = () => {
      setOpen(false);
      toggle.current?.focus();
    };
    i18n.on("languageChanged", chosen);
    const dismiss = (e: Event) => {
      if (!box.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", dismiss);
    document.addEventListener("focusin", dismiss);
    return () => {
      i18n.off("languageChanged", chosen);
      document.removeEventListener("pointerdown", dismiss);
      document.removeEventListener("focusin", dismiss);
    };
  }, [i18n, open]);

  return (
    <div className="popup" ref={box} onKeyDown={(event) => {
      if (open && event.key === "Escape") {
        setOpen(false);
        toggle.current?.focus();
      }
    }}>
      <button type="button" className="popup-trigger" ref={toggle}
        aria-label={label} aria-controls={id} aria-expanded={open} onClick={() => setOpen(!open)}>
        {trigger}
      </button>
      <div id={id} className="popup-content" hidden={!open} onClick={(event) => {
        if ((event.target as Element).closest("a, button:not(.lang)")) {
          setOpen(false);
          toggle.current?.focus();
        }
      }}>
        {children}
      </div>
    </div>
  );
}

export function LanguageMenu() {
  const { i18n } = useTranslation();
  return (
    <Popup label="Til / Язык" trigger={<>{i18n.language.toUpperCase()}<Icon name="down" /></>}>
      <LangSwitch />
    </Popup>
  );
}

export function AccountMenu({ subtitle }: { subtitle?: string | null }) {
  const { t } = useTranslation();
  const { user, logout } = useAuth();
  const patient = user?.role === "patient";
  const staff = user && !patient;
  const [changingPassword, setChangingPassword] = useState(false);
  const initial = user?.profile?.first_name?.trim()[0]?.toUpperCase();
  const role = user?.role === "doctor" ? "doctor" : user?.role === "clinic_admin" ? "clinic" : "admin";
  return <>
    <Popup label={t("nav.account")} trigger={<>
      <span className="avatar">{initial || <Icon name={patient ? "user" : role === "doctor" ? "doctor" : "building"} />}</span>
      {!patient && <><span className="identity"><b>{t(`nav.${role}`)}</b>{subtitle && subtitle !== t(`nav.${role}`) && <small>{subtitle}</small>}</span><Icon name="down" /></>}
    </>}>
      <div className="account-menu">
        {user?.phone && <b>{user.phone}</b>}
        {!patient && <span className="muted">{subtitle}</span>}
        {patient && <Link to="/patient/profile"><Icon name="user" />{t("nav.profile")}</Link>}
        {patient && <LangSwitch />}
        {staff && (
          <button type="button" aria-haspopup="dialog" onClick={() => setChangingPassword(true)}>
            <Icon name="login" />{t("staffPassword.change")}
          </button>
        )}
        <button type="button" onClick={logout}>
          <Icon name="logout" />{t("nav.logout")}
        </button>
      </div>
    </Popup>
    {staff && changingPassword && <StaffPassword onDismiss={() => setChangingPassword(false)} />}
  </>;
}
