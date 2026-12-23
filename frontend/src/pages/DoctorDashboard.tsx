import React, { useEffect, useState } from 'react';
import {
  Calendar,
  Clock,
  CheckCircle2,
  AlertCircle,
  Save,
  Check,
  X,
  UserCheck,
} from 'lucide-react';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { Appointment, DoctorSchedule } from '../types';
import { StatusBadge } from '../components/StatusBadge';
import { LoadingSpinner } from '../components/LoadingSpinner';

const DAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

export const DoctorDashboard: React.FC = () => {
  const { user, refreshUser } = useAuth();
  const { showToast } = useToast();
  const [tab, setTab] = useState<'appointments' | 'schedule' | 'profile'>('appointments');
  const [loading, setLoading] = useState(true);
  const [stats, setStats] = useState({
    total_appointments: 0,
    today_appointments: 0,
    pending_requests: 0,
    completed_appointments: 0,
  });
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [schedules, setSchedules] = useState<DoctorSchedule[]>([]);
  const [profileForm, setProfileForm] = useState({
    full_name: user?.full_name || '',
    phone: user?.phone || '',
    bio: user?.profile?.bio || '',
    clinic_location: user?.profile?.clinic_location || '',
    consultation_fee: Number(user?.profile?.consultation_fee || 120),
    languages: user?.profile?.languages || 'English',
    education: user?.profile?.education || '',
  });

  const loadData = async () => {
    setLoading(true);
    try {
      const [dashRes, allApptsRes, schedRes] = await Promise.all([
        api.get<{ stats: typeof stats }>('/doctors/me/dashboard'),
        api.get<{ appointments: Appointment[] }>('/appointments'),
        api.get<{ schedules: DoctorSchedule[] }>('/doctors/me/schedule'),
      ]);
      setStats(dashRes.stats);
      setAppointments(allApptsRes.appointments);

      const fullWeek: DoctorSchedule[] = DAY_NAMES.map((_, dow) => {
        const found = schedRes.schedules.find((s) => s.day_of_week === dow);
        return found
          ? {
              day_of_week: dow,
              start_time: found.start_time.slice(0, 5),
              end_time: found.end_time.slice(0, 5),
              slot_duration_minutes: Number(found.slot_duration_minutes || 30),
              is_available: Boolean(found.is_available),
            }
          : {
              day_of_week: dow,
              start_time: '09:00',
              end_time: '17:00',
              slot_duration_minutes: 30,
              is_available: false,
            };
      });
      setSchedules(fullWeek);
    } catch (err: any) {
      showToast(err.message || 'Could not load doctor dashboard.', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const updateStatus = async (id: number, status: 'Confirmed' | 'Rejected' | 'Completed') => {
    let doctor_notes: string | undefined;
    if (status === 'Completed') {
      const note = window.prompt('Optional consultation note for the patient:', '');
      if (note !== null && note.trim()) doctor_notes = note.trim();
    }
    try {
      await api.patch(`/appointments/${id}/status`, { status, doctor_notes });
      showToast(`Appointment marked as ${status}.`, 'success');
      loadData();
    } catch (err: any) {
      showToast(err.message || 'Failed to update status.', 'error');
    }
  };

  const saveSchedule = async () => {
    try {
      await api.put('/doctors/me/schedule', { schedules });
      showToast('Working schedule saved successfully!', 'success');
    } catch (err: any) {
      showToast(err.message || 'Failed to update schedule.', 'error');
    }
  };

  const saveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.put('/auth/profile', {
        ...profileForm,
        consultation_fee: Number(profileForm.consultation_fee),
      });
      await refreshUser();
      showToast('Professional profile updated!', 'success');
    } catch (err: any) {
      showToast(err.message || 'Could not update profile.', 'error');
    }
  };

  if (loading) return <LoadingSpinner label="Loading doctor workspace..." />;

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="mb-8 rounded-3xl bg-gradient-to-r from-primary-800 to-health-700 p-7 text-white">
        <p className="text-xs font-semibold uppercase tracking-wider text-health-200">Doctor Portal</p>
        <h1 className="mt-1 text-3xl font-extrabold">{user?.full_name}</h1>
        <p className="mt-1 text-sm text-primary-100">
          {user?.profile?.specialty_name || 'Specialist'} · Manage appointments, patient visits, and weekly availability.
        </p>
      </div>

      {/* KPIs */}
      <div className="mb-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
        {[
          { label: 'Total Appointments', value: stats.total_appointments, icon: Calendar, cls: 'bg-primary-50 text-primary-600' },
          { label: "Today's Appointments", value: stats.today_appointments, icon: Clock, cls: 'bg-sky-50 text-sky-600' },
          { label: 'Pending Requests', value: stats.pending_requests, icon: AlertCircle, cls: 'bg-amber-50 text-amber-600' },
          { label: 'Completed Visits', value: stats.completed_appointments, icon: CheckCircle2, cls: 'bg-health-50 text-health-600' },
        ].map((s) => (
          <div key={s.label} className="card flex items-center gap-4">
            <div className={`flex h-12 w-12 items-center justify-center rounded-2xl ${s.cls}`}>
              <s.icon className="h-6 w-6" />
            </div>
            <div>
              <p className="text-xs font-medium text-slate-500">{s.label}</p>
              <p className="text-2xl font-extrabold text-slate-900">{s.value}</p>
            </div>
          </div>
        ))}
      </div>

      {/* Tabs */}
      <div className="mb-6 flex flex-wrap gap-3 border-b border-slate-200">
        {[
          { id: 'appointments', label: 'Appointments & Requests' },
          { id: 'schedule', label: 'Manage Availability' },
          { id: 'profile', label: 'Professional Profile' },
        ].map((t) => (
          <button
            key={t.id}
            onClick={() => setTab(t.id as any)}
            className={`border-b-2 px-4 py-2.5 text-sm font-semibold ${
              tab === t.id ? 'border-primary-600 text-primary-600' : 'border-transparent text-slate-500 hover:text-slate-700'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === 'appointments' && (
        <div className="space-y-4">
          {appointments.length === 0 ? (
            <div className="card py-14 text-center text-sm text-slate-500">No appointments assigned yet.</div>
          ) : (
            appointments.map((appt) => (
              <div key={appt.id} className="card flex flex-col justify-between gap-4 md:flex-row md:items-center">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <span className="font-bold text-slate-900">{appt.patient_name}</span>
                    <StatusBadge status={appt.status} />
                  </div>
                  <p className="text-sm text-slate-700">
                    <strong>{appt.appointment_date}</strong> · {appt.start_time.slice(0, 5)} – {appt.end_time.slice(0, 5)}
                    <span className="ml-3 text-xs text-slate-400">Ref: {appt.booking_reference}</span>
                  </p>
                  <p className="text-xs text-slate-500">Reason: {appt.reason_for_visit}</p>
                  {appt.patient_phone && (
                    <p className="text-xs text-slate-400">Contact: {appt.patient_phone} · {appt.patient_email}</p>
                  )}
                </div>
                <div className="flex flex-wrap gap-2">
                  {appt.status === 'Pending' && (
                    <>
                      <button onClick={() => updateStatus(appt.id, 'Confirmed')} className="btn-success !px-3.5 !py-2 !text-xs">
                        <Check className="h-3.5 w-3.5" /> Accept
                      </button>
                      <button onClick={() => updateStatus(appt.id, 'Rejected')} className="btn-danger !px-3.5 !py-2 !text-xs">
                        <X className="h-3.5 w-3.5" /> Reject
                      </button>
                    </>
                  )}
                  {appt.status === 'Confirmed' && (
                    <button onClick={() => updateStatus(appt.id, 'Completed')} className="btn-primary !px-3.5 !py-2 !text-xs">
                      <UserCheck className="h-3.5 w-3.5" /> Mark Completed
                    </button>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {tab === 'schedule' && (
        <div className="card space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-bold text-slate-900">Weekly Working Hours</h2>
              <p className="text-xs text-slate-500">Toggle active days and adjust start/end times and slot durations.</p>
            </div>
            <button onClick={saveSchedule} className="btn-primary">
              <Save className="h-4 w-4" /> Save Schedule
            </button>
          </div>
          <div className="divide-y divide-slate-100">
            {schedules.map((day, idx) => (
              <div key={day.day_of_week} className="grid items-center gap-4 py-3 sm:grid-cols-[160px_1fr_1fr_140px]">
                <label className="flex items-center gap-2.5 text-sm font-semibold text-slate-800">
                  <input
                    type="checkbox"
                    checked={Boolean(day.is_available)}
                    onChange={(e) => {
                      const next = [...schedules];
                      next[idx] = { ...day, is_available: e.target.checked };
                      setSchedules(next);
                    }}
                    className="h-4 w-4 rounded border-slate-300 text-primary-600 focus:ring-primary-500"
                  />
                  {DAY_NAMES[day.day_of_week]}
                </label>
                <div className="flex items-center gap-2">
                  <span className="text-xs text-slate-400">From</span>
                  <input
                    type="time"
                    disabled={!day.is_available}
                    value={day.start_time}
                    onChange={(e) => {
                      const next = [...schedules];
                      next[idx] = { ...day, start_time: e.target.value };
                      setSchedules(next);
                    }}
                    className="input-field !py-1.5"
                  />
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-xs text-slate-400">To</span>
                  <input
                    type="time"
                    disabled={!day.is_available}
                    value={day.end_time}
                    onChange={(e) => {
                      const next = [...schedules];
                      next[idx] = { ...day, end_time: e.target.value };
                      setSchedules(next);
                    }}
                    className="input-field !py-1.5"
                  />
                </div>
                <select
                  disabled={!day.is_available}
                  value={day.slot_duration_minutes}
                  onChange={(e) => {
                    const next = [...schedules];
                    next[idx] = { ...day, slot_duration_minutes: Number(e.target.value) };
                    setSchedules(next);
                  }}
                  className="input-field !py-1.5"
                >
                  <option value={15}>15 min</option>
                  <option value={30}>30 min</option>
                  <option value={45}>45 min</option>
                  <option value={60}>60 min</option>
                </select>
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === 'profile' && (
        <form onSubmit={saveProfile} className="card max-w-2xl space-y-4">
          <h2 className="text-lg font-bold text-slate-900">Edit Professional Profile</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="label-text">Display Name</label>
              <input type="text" required value={profileForm.full_name} onChange={(e) => setProfileForm({ ...profileForm, full_name: e.target.value })} className="input-field" />
            </div>
            <div>
              <label className="label-text">Phone</label>
              <input type="text" value={profileForm.phone} onChange={(e) => setProfileForm({ ...profileForm, phone: e.target.value })} className="input-field" />
            </div>
            <div>
              <label className="label-text">Consultation Fee ($)</label>
              <input type="number" min={0} value={profileForm.consultation_fee} onChange={(e) => setProfileForm({ ...profileForm, consultation_fee: Number(e.target.value) })} className="input-field" />
            </div>
            <div>
              <label className="label-text">Languages</label>
              <input type="text" value={profileForm.languages} onChange={(e) => setProfileForm({ ...profileForm, languages: e.target.value })} className="input-field" />
            </div>
            <div>
              <label className="label-text">Education</label>
              <input type="text" value={profileForm.education} onChange={(e) => setProfileForm({ ...profileForm, education: e.target.value })} className="input-field" />
            </div>
            <div>
              <label className="label-text">Clinic Location</label>
              <input type="text" value={profileForm.clinic_location} onChange={(e) => setProfileForm({ ...profileForm, clinic_location: e.target.value })} className="input-field" />
            </div>
          </div>
          <div>
            <label className="label-text">Biography</label>
            <textarea rows={4} value={profileForm.bio} onChange={(e) => setProfileForm({ ...profileForm, bio: e.target.value })} className="input-field" />
          </div>
          <button type="submit" className="btn-primary">
            <Save className="h-4 w-4" /> Save Profile
          </button>
        </form>
      )}
    </div>
  );
};
