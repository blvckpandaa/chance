import { homeFor, type User } from "./api";

export type Start = "risk" | "visit" | "results";

export function readStart(search: string): Start | null {
  const value = new URLSearchParams(search).get("start");
  return value === "risk" || value === "visit" || value === "results" ? value : null;
}

// Only named tasks can survive sign-in. The server-provided role determines the destination.
export function startPath(user: User | null, task: Start | null): string {
  if (!user) return task ? `/login?start=${task}` : "/login";
  if (user.role !== "patient" || !task) return homeFor(user.role);
  if (task === "results") return "/patient/visits/results";
  if (!user.profile?.consent_given || (task === "risk" && !user.profile.birth_date)) {
    return `/patient/profile?start=${task}`;
  }
  if (task === "risk") return "/patient/risk/new";
  return "/patient/visits";
}
