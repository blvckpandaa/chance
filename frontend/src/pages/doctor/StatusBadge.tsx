import { useTranslation } from "react-i18next";
import type { Mammogram } from "./types";

export const WAITING = ["analyzed", "ai_unavailable"];
const STATUS_MARK: Record<string, string> = {
  uploaded: "idle",
  analyzing: "idle",
  analyzed: "wait",
  ai_unavailable: "wait",
  reported: "done",
};

export function StatusBadge({ m }: { m: Mammogram }) {
  const { t } = useTranslation();
  return (
    <span className="state">
      <span className={`mark ${STATUS_MARK[m.status] ?? "idle"}`} aria-hidden="true" />
      {t(`doctor.status.${m.status}`)}
    </span>
  );
}

