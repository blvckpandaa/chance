import type { ReactNode } from "react";

/** Appointment status → mark style: filled = done, hollow = waiting, struck = cancelled. */
const STATUS_MARK: Record<string, string> = {
  free: "idle",
  booked: "wait",
  confirmed: "now",
  completed: "done",
  no_show: "urgent",
  cancelled: "struck",
};

export default function StateMark({ status, children }: { status: string; children: ReactNode }) {
  return (
    <span className="state">
      <span className={`mark ${STATUS_MARK[status] ?? "idle"}`} aria-hidden="true" />
      {children}
    </span>
  );
}
