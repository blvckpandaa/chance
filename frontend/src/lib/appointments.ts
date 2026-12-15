export interface Appointment {
  id: number;
  clinic: number;
  followup?: number | null;
  clinic_name: string;
  clinic_address: string;
  doctor_name: string;
  starts_at: string;
  duration_minutes: number;
  status: string;
  reason: string;
  patient_phone: string | null;
  patient_name?: string;
}

/** The patient's upcoming booking that still holds (booked or confirmed, in the future). */
export const activeAppointment = (list: Appointment[]) =>
  list.find((a) => ["booked", "confirmed"].includes(a.status) && new Date(a.starts_at) > new Date());
