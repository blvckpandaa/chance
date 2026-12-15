import type { ReactNode } from "react";
import { Link, NavLink, useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { useAuth } from "../lib/auth";
import { DemoNotice, LangSwitch, Wordmark } from "./Brand";
import Icon, { type IconName } from "./Icon";

export interface RailItem {
  to: string;
  label: string;
  icon: IconName;
  end?: boolean;
  count?: number;
}

/** Navigation rail for clinic staff: sections on the left, the work on the right. */
export default function StaffShell({
  home,
  subtitle,
  items,
  cta,
  children,
}: {
  home: string;
  subtitle?: string | null;
  items: RailItem[];
  cta?: { to: string; label: string; icon: IconName };
  children: ReactNode;
}) {
  const { t } = useTranslation();
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  return (
    <div className="s-shell">
      <aside className="rail">
        <div className="rail-brand">
          <Wordmark to={home} />
          {subtitle && <p>{subtitle}</p>}
        </div>
        {cta && (
          <Link className="btn rail-cta" to={cta.to}>
            <Icon name={cta.icon} />
            {cta.label}
          </Link>
        )}
        <nav aria-label={subtitle ?? undefined}>
          {items.map((i) => (
            <NavLink key={i.to} to={i.to} end={i.end}>
              <Icon name={i.icon} />
              {i.label}
              {Boolean(i.count) && (
                <span className="count" aria-label={`${i.count}`}>
                  {i.count}
                </span>
              )}
            </NavLink>
          ))}
        </nav>
        <div className="rail-foot">
          <span className="who">{user?.phone}</span>
          <div className="row">
            <LangSwitch />
            <button
              type="button"
              className="icon-btn"
              aria-label={t("nav.logout")}
              title={t("nav.logout")}
              onClick={() => {
                logout();
                navigate("/");
              }}
            >
              <Icon name="logout" />
            </button>
          </div>
        </div>
      </aside>
      <main className="s-main">
        <DemoNotice />
        {children}
        <p className="p-foot">
          <Icon name="info" />
          {t("app.disclaimer")}
        </p>
      </main>
    </div>
  );
}

export function PageHead({ title, lead, children }: { title: string; lead?: ReactNode; children?: ReactNode }) {
  return (
    <header className="s-head">
      <div>
        <h1>{title}</h1>
        {lead && <p>{lead}</p>}
      </div>
      {children}
    </header>
  );
}
