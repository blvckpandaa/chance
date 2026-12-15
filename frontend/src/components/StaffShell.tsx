import type { ReactNode } from "react";
import { NavLink } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { AccountMenu, LanguageMenu } from "./Account";
import { DemoNotice, Wordmark } from "./Brand";
import Icon, { type IconName } from "./Icon";

export interface StaffItem {
  to: string;
  label: string;
  end?: boolean;
  count?: number;
}

export default function StaffShell({
  home,
  subtitle,
  items,
  cta,
  children,
}: {
  home: string;
  subtitle?: string | null;
  items: StaffItem[];
  cta?: { to: string; label: string; icon: IconName };
  children: ReactNode;
}) {
  const { t } = useTranslation();
  return (
    <div className="s-shell">
      <header className="staff-header">
        <div className="staff-bar">
          <Wordmark to={home} />
          <nav aria-label={subtitle ?? undefined}>
            {items.map((i) => (
              <NavLink key={i.to} to={i.to} end={i.end}>
                {i.label}
                {Boolean(i.count) && <span className="count">{i.count}</span>}
              </NavLink>
            ))}
          </nav>
          <div className="staff-tools">
            {cta && (
              <NavLink className="upload-link" to={cta.to} aria-label={cta.label} title={cta.label}>
                <Icon name={cta.icon} />
              </NavLink>
            )}
            <LanguageMenu />
            <AccountMenu subtitle={subtitle} />
          </div>
        </div>
      </header>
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
