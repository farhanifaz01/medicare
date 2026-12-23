import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Calendar, CheckCircle2, Clock, User, CalendarPlus, Save } from 'lucide-react';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { Appointment } from '../types';
import { StatusBadge } from '../components/StatusBadge';

export const PatientDashboard: React.FC = () => {
  const { user, refreshUser } = useAuth();
  const { showToast } = useToast();
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [tab, setTab] = useState<'overview' | 'profile'>('overview');
  const [profileForm, setProfileForm] = useState({
    full_name: user?.full_name || '',
    phone: user?.phone || '',
    date_of_birth: user?.profile?.date_of_birth || '',
    gender: user?.profile?.gender || '',
    blood_group: user?.profile?.blood_group || '',
    address: user?.profile?.address || '',
    emergency_contact: user?.profile?.emergency_contact || '',
  });
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    api
      .get<{ appointments: Appointment[] }>('/appointments')
      .then((res) => setAppointments(res.appointments))
      .catch(() => {});
  }, []);

  const upcoming = appointments.filter((a) => ['Pending', 'Confirmed'].includes(a.status));
  const completed = appointments.filter((a) => a.status === 'Completed');

  const saveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await api.put('/auth/profile', profileForm);
      await refreshUser();
      showToast('Profile settings saved!', 'success');
    } catch (err: any) {
      showToast(err.message || 'Could not update profile.', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="mb-8 flex flex-wrap items-center justify-between gap-4 rounded-3xl bg-gradient-to-r from-primary-700 to-teal-700 p-7 text-white">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-health-200">Patient Portal</p>
          <h1 className="mt-1 text-3xl font-extrabold">Welcome back, {user?.full_name?.split(' ')[0]}!</h1>
          <p className="mt-1 text-sm text-primary-100">Manage your upcoming visits, medical history, and personal details.</p>
        </div>
        <Link to="/book" className="inline-flex items-center gap-2 rounded-xl bg-white px-5 py-2.5 text-sm font-bold text-primary-700 shadow hover:bg-primary-50">
          <CalendarPlus className="h-4 w-4" /> Book Appointment
        </Link>
      </div>

      {/* KPI Cards */}
      <div className="mb-8 grid gap-5 sm:grid-cols-3">
        {[
          { label: 'Total Appointments', value: appointments.length, icon: Calendar, color: 'text-primary-600 bg-primary-50' },
          { label: 'Upcoming Visits', value: upcoming.length, icon: Clock, color: 'text-amber-600 bg-amber-50' },
          { label: 'Completed Visits', value: completed.length, icon: CheckCircle2, color: 'text-health-600 bg-health-50' },
        ].map((stat) => (
          <div key={stat.label} className="card flex items-center gap-4">
            <div className={`flex h-12 w-12 items-center justify-center rounded-2xl ${stat.color}`}>
              <stat.icon className="h-6 w-6" />
            </div>
            <div>
              <p className="text-xs font-medium text-slate-500">{stat.label}</p>
              <p className="text-2xl font-extrabold text-slate-900">{stat.value}</p>
            </div>
          </div>
        ))}
      </div>

      {/* Tabs */}
      <div className="mb-6 flex gap-3 border-b border-slate-200">
        <button
          onClick={() => setTab('overview')}
          className={`border-b-2 px-4 py-2.5 text-sm font-semibold ${
            tab === 'overview' ? 'border-primary-600 text-primary-600' : 'border-transparent text-slate-500 hover:text-slate-700'
          }`}
        >
          Appointments Overview
        </button>
        <button
          onClick={() => setTab('profile')}
          className={`inline-flex items-center gap-1.5 border-b-2 px-4 py-2.5 text-sm font-semibold ${
            tab === 'profile' ? 'border-primary-600 text-primary-600' : 'border-transparent text-slate-500 hover:text-slate-700'
          }`}
        >
          <User className="h-4 w-4" /> Profile Settings
        </button>
      </div>

      {tab === 'overview' ? (
        <div className="grid gap-6 lg:grid-cols-2">
          <div className="card">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-lg font-bold text-slate-900">Upcoming Appointments</h2>
              <Link to="/my-appointments" className="text-xs font-semibold text-primary-600 hover:underline">Manage All</Link>
            </div>
            {upcoming.length === 0 ? (
              <p className="py-6 text-center text-sm text-slate-500">No upcoming appointments scheduled.</p>
            ) : (
              <div className="space-y-3">
                {upcoming.map((a) => (
                  <div key={a.id} className="rounded-xl border border-slate-100 bg-slate-50 p-3.5">
                    <div className="flex items-center justify-between gap-2">
                      <p className="font-bold text-slate-900">{a.doctor_name}</p>
                      <StatusBadge status={a.status} />
                    </div>
                    <p className="mt-1 text-xs text-slate-600">{a.specialty_name} · {a.appointment_date} at {a.start_time.slice(0, 5)}</p>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="card">
            <h2 className="mb-4 text-lg font-bold text-slate-900">Appointment History</h2>
            {completed.length === 0 ? (
              <p className="py-6 text-center text-sm text-slate-500">No completed visits yet.</p>
            ) : (
              <div className="space-y-3">
                {completed.map((a) => (
                  <div key={a.id} className="rounded-xl border border-slate-100 bg-slate-50 p-3.5">
                    <div className="flex items-center justify-between gap-2">
                      <p className="font-bold text-slate-900">{a.doctor_name}</p>
                      <StatusBadge status={a.status} />
                    </div>
                    <p className="mt-1 text-xs text-slate-600">{a.appointment_date} · {a.reason_for_visit}</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      ) : (
        <form onSubmit={saveProfile} className="card max-w-2xl space-y-4">
          <h2 className="text-lg font-bold text-slate-900">Personal Information</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="label-text">Full Name</label>
              <input type="text" required value={profileForm.full_name} onChange={(e) => setProfileForm({ ...profileForm, full_name: e.target.value })} className="input-field" />
            </div>
            <div>
              <label className="label-text">Phone Number</label>
              <input type="text" value={profileForm.phone} onChange={(e) => setProfileForm({ ...profileForm, phone: e.target.value })} className="input-field" />
            </div>
            <div>
              <label className="label-text">Date of Birth</label>
              <input type="date" value={profileForm.date_of_birth} onChange={(e) => setProfileForm({ ...profileForm, date_of_birth: e.target.value })} className="input-field" />
            </div>
            <div>
              <label className="label-text">Blood Group</label>
              <input type="text" value={profileForm.blood_group} onChange={(e) => setProfileForm({ ...profileForm, blood_group: e.target.value })} className="input-field" placeholder="O+" />
            </div>
            <div>
              <label className="label-text">Gender</label>
              <select value={profileForm.gender} onChange={(e) => setProfileForm({ ...profileForm, gender: e.target.value })} className="input-field">
                <option value="">Select</option>
                <option value="male">Male</option>
                <option value="female">Female</option>
                <option value="other">Other</option>
              </select>
            </div>
            <div>
              <label className="label-text">Emergency Contact</label>
              <input type="text" value={profileForm.emergency_contact} onChange={(e) => setProfileForm({ ...profileForm, emergency_contact: e.target.value })} className="input-field" />
            </div>
          </div>
          <div>
            <label className="label-text">Address</label>
            <input type="text" value={profileForm.address} onChange={(e) => setProfileForm({ ...profileForm, address: e.target.value })} className="input-field" />
          </div>
          <button type="submit" disabled={saving} className="btn-primary">
            <Save className="h-4 w-4" /> {saving ? 'Saving...' : 'Save Changes'}
          </button>
        </form>
      )}
    </div>
  );
};
