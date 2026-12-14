export interface PatientBrief {
  id: number;
  phone: string;
  full_name: string;
  birth_date: string | null;
  journey_stage?: string;
}

export interface AIResult {
  status: "pending" | "done" | "error" | "unavailable";
  probability: number | null;
  label: "suspicious" | "normal" | "";
  threshold: number | null;
  model_version: string;
  error: string;
}

export interface Report {
  birads: number;
  agrees_with_ai: boolean | null;
  text: string;
  needs_followup: boolean;
  doctor_name: string;
  created_at: string;
}

export interface Mammogram {
  id: number;
  patient: PatientBrief;
  study_date: string;
  laterality: "L" | "R";
  view: "CC" | "MLO" | "OTHER";
  file_format: string;
  status: string;
  created_at: string;
  ai_result: AIResult | null;
  report: Report | null;
}

export interface Followup {
  patient: PatientBrief;
  mammogram_id: number;
  study_date: string;
  birads: number;
  report_date: string;
}
