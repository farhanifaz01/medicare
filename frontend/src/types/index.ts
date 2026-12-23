export type Role = 'patient' | 'doctor' | 'admin';

export type AppointmentStatus =
  | 'Pending'
  | 'Confirmed'
  | 'Completed'
  | 'Cancelled'
  | 'Rejected';

export interface User {
  id: number;
  full_name: string;
  email: string;
  role: Role;
  phone?: string | null;
  avatar_url?: string | null;
  is_active: number | boolean;
  created_at?: string;
  profile?: any;
}

export interface Specialty {
  id: number;
  name: string;
  slug: string;
  description?: string | null;
  icon: string;
  is_featured: number | boolean;
  doctor_count?: number;
}

export interface Doctor {
  id: number;
  user_id: number;
  full_name: string;
  email: string;
  phone?: string | null;
  avatar_url?: string | null;
  specialty_id: number;
  specialty_name: string;
  specialty_slug: string;
  license_number: string;
  bio?: string | null;
  experience_years: number;
  consultation_fee: number;
  education?: string | null;
  clinic_location?: string | null;
  languages?: string | null;
  rating_avg: number;
  review_count: number;
  is_featured: number | boolean;
}

export interface DoctorSchedule {
  id?: number;
  doctor_id?: number;
  day_of_week: number;
  start_time: string;
  end_time: string;
  slot_duration_minutes: number;
  is_available: boolean | number;
}

export interface TimeSlot {
  start_time: string;
  end_time: string;
}

export interface Appointment {
  id: number;
  patient_id: number;
  doctor_id: number;
  appointment_date: string;
  start_time: string;
  end_time: string;
  status: AppointmentStatus;
  reason_for_visit: string;
  doctor_notes?: string | null;
  cancellation_reason?: string | null;
  booking_reference: string;
  doctor_name?: string;
  patient_name?: string;
  patient_email?: string;
  patient_phone?: string;
  specialty_name?: string;
  specialty_slug?: string;
  clinic_location?: string;
  consultation_fee?: number;
  review_id?: number | null;
  review_rating?: number | null;
  created_at?: string;
}

export interface Review {
  id: number;
  rating: number;
  comment: string;
  patient_name: string;
  doctor_name?: string;
  specialty_name?: string;
  created_at: string;
}

export interface NotificationItem {
  id: number;
  title: string;
  message: string;
  type: string;
  channel: string;
  is_read: number | boolean;
  created_at: string;
}
