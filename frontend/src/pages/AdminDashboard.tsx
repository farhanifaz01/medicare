import React, { useEffect, useState } from 'react';
import {
  Users,
  Stethoscope,
  Calendar,
  AlertCircle,
  XCircle,
  Trash2,
  Plus,
  Power,
  Pencil,
  Eye,
  X,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  PieChart,
  Pie,
  Cell,
  Legend,
} from 'recharts';
import { api } from '../api/client';
import { useToast } from '../context/ToastContext';
import { Appointment, Doctor, Specialty, User } from '../types';
import { StatusBadge } from '../components/StatusBadge';
import { LoadingSpinner } from '../components/LoadingSpinner';

const PIE_COLORS = ['#f59e0b', '#0284c7', '#10b981', '#e11d48'];

const VALID_TRANSITIONS: Record<string, string[]> = {
  Pending: ['Confirmed', 'Rejected', 'Cancelled'],
  Confirmed: ['Completed', 'Cancelled'],
  Completed: [],
  Cancelled: [],
  Rejected: [],
};

type AdminDoctor = Doctor & { is_active?: number | boolean };

const EMPTY_DOC_FORM = {
  full_name: '',
  email: '',
  password: '',
  phone: '',
  specialty_id: '',
  license_number: '',
  experience_years: 5,
  consultation_fee: 130,
  education: '',
  clinic_location: '',
  languages: 'English',
  bio: '',
  is_featured: false,
  is_active: true,
};

export const AdminDashboard: React.FC = () => {
  const { showToast } = useToast();
  const [tab, setTab] = useState<'overview' | 'appointments' | 'doctors' | 'specialties' | 'users'>('overview');
  const [loading, setLoading] = useState(true);
  const [stats, setStats] = useState<any>({});
  const [monthly, setMonthly] = useState<any[]>([]);
  const [breakdown, setBreakdown] = useState<any[]>([]);
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [doctors, setDoctors] = useState<AdminDoctor[]>([]);
  const [specialties, setSpecialties] = useState<Specialty[]>([]);
  const [users, setUsers] = useState<(User & { specialty_name?: string; doctor_id?: number })[]>([]);

  // Specialty form (Create & Edit)
  const [specForm, setSpecForm] = useState({ name: '', description: '', icon: 'Stethoscope', is_featured: false });
  const [editingSpecId, setEditingSpecId] = useState<number | null>(null);

  // Doctor create/edit/view state
  const [docForm, setDocForm] = useState(EMPTY_DOC_FORM);
  const [editingDoctor, setEditingDoctor] = useState<AdminDoctor | null>(null);
  const [viewingDoctor, setViewingDoctor] = useState<AdminDoctor | null>(null);

  const loadAll = async () => {
    setLoading(true);
    try {
      const [statsRes, apptsRes, docsRes, specRes, usersRes] = await Promise.all([
        api.get<any>('/admin/stats'),
        api.get<{ appointments: Appointment[] }>('/appointments'),
        api.get<{ doctors: AdminDoctor[] }>('/admin/doctors'),
        api.get<{ specialties: Specialty[] }>('/specialties'),
        api.get<{ users: any[] }>('/admin/users'),
      ]);
      setStats(statsRes.stats);
      setMonthly(statsRes.monthly_appointments || []);
      setBreakdown(statsRes.status_breakdown || []);
      setAppointments(apptsRes.appointments);
      setDoctors(docsRes.doctors);
      setSpecialties(specRes.specialties);
      setUsers(usersRes.users);
    } catch (err: any) {
      showToast(err.message || 'Could not load admin dashboard.', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, []);

  // ---- Specialty CRUD ----
  const handleSaveSpecialty = async (e: React.FormEvent) => {
    e.preventDefault();
    if (specForm.name.trim().length < 2) {
      showToast('Specialty name must be at least 2 characters.', 'error');
      return;
    }
    try {
      if (editingSpecId) {
        await api.put(`/specialties/${editingSpecId}`, specForm);
        showToast('Specialty updated successfully!', 'success');
      } else {
        await api.post('/specialties', specForm);
        showToast('Specialty added successfully!', 'success');
      }
      setSpecForm({ name: '', description: '', icon: 'Stethoscope', is_featured: false });
      setEditingSpecId(null);
      loadAll();
    } catch (err: any) {
      showToast(err.message || 'Could not save specialty.', 'error');
    }
  };

  const startEditSpecialty = (s: Specialty) => {
    setEditingSpecId(s.id);
    setSpecForm({
      name: s.name,
      description: s.description || '',
      icon: s.icon || 'Stethoscope',
      is_featured: Boolean(s.is_featured),
    });
  };

  const handleDeleteSpecialty = async (id: number) => {
    if (!window.confirm('Delete this specialty?')) return;
    try {
      await api.delete(`/specialties/${id}`);
      showToast('Specialty removed.', 'success');
      if (editingSpecId === id) {
        setEditingSpecId(null);
        setSpecForm({ name: '', description: '', icon: 'Stethoscope', is_featured: false });
      }
      loadAll();
    } catch (err: any) {
      showToast(err.message || 'Cannot delete specialty.', 'error');
    }
  };

  // ---- Doctor CRUD ----
  const handleCreateDoctor = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.post('/admin/doctors', {
        full_name: docForm.full_name,
        email: docForm.email,
        password: docForm.password,
        phone: docForm.phone,
        specialty_id: Number(docForm.specialty_id),
        license_number: docForm.license_number,
        experience_years: Number(docForm.experience_years),
        consultation_fee: Number(docForm.consultation_fee),
        education: docForm.education,
        clinic_location: docForm.clinic_location,
        languages: docForm.languages,
        bio: docForm.bio,
        is_featured: docForm.is_featured,
      });
      showToast('Doctor account created!', 'success');
      setDocForm(EMPTY_DOC_FORM);
      loadAll();
    } catch (err: any) {
      showToast(err.message || 'Could not create doctor.', 'error');
    }
  };

  const startEditDoctor = (d: AdminDoctor) => {
    setEditingDoctor(d);
    setDocForm({
      full_name: d.full_name,
      email: d.email,
      password: '',
      phone: d.phone || '',
      specialty_id: String(d.specialty_id),
      license_number: d.license_number,
      experience_years: Number(d.experience_years || 0),
      consultation_fee: Number(d.consultation_fee || 0),
      education: d.education || '',
      clinic_location: d.clinic_location || '',
      languages: d.languages || 'English',
      bio: d.bio || '',
      is_featured: Boolean(d.is_featured),
      is_active: d.is_active !== undefined ? Boolean(d.is_active) : true,
    });
  };

  const handleUpdateDoctor = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingDoctor) return;
    try {
      await api.put(`/admin/doctors/${editingDoctor.id}`, {
        full_name: docForm.full_name,
        email: docForm.email,
        phone: docForm.phone || null,
        specialty_id: Number(docForm.specialty_id),
        license_number: docForm.license_number,
        experience_years: Number(docForm.experience_years),
        consultation_fee: Number(docForm.consultation_fee),
        education: docForm.education || null,
        clinic_location: docForm.clinic_location || null,
        languages: docForm.languages || null,
        bio: docForm.bio || null,
        is_featured: docForm.is_featured,
        is_active: docForm.is_active,
      });
      showToast('Doctor updated successfully!', 'success');
      setEditingDoctor(null);
      setDocForm(EMPTY_DOC_FORM);
      loadAll();
    } catch (err: any) {
      showToast(err.message || 'Could not update doctor.', 'error');
    }
  };

  const handleDeleteDoctor = async (d: AdminDoctor) => {
    if (!window.confirm(`Remove ${d.full_name}? Doctors with active upcoming appointments cannot be deleted.`)) return;
    try {
      await api.delete(`/admin/doctors/${d.id}`);
      showToast('Doctor removed successfully.', 'success');
      loadAll();
    } catch (err: any) {
      showToast(err.message || 'Cannot delete doctor.', 'error');
    }
  };

  // ---- Users & Appointments ----
  const handleToggleUser = async (id: number) => {
    try {
      const res = await api.patch<{ message: string }>(`/admin/users/${id}/toggle`);
      showToast(res.message, 'success');
      loadAll();
    } catch (err: any) {
      showToast(err.message || 'Failed to update user.', 'error');
    }
  };

  const handleDeleteAppt = async (id: number) => {
    if (!window.confirm('Permanently delete this appointment?')) return;
    try {
      await api.delete(`/appointments/${id}`);
      showToast('Appointment deleted.', 'success');
      loadAll();
    } catch (err: any) {
      showToast(err.message || 'Failed to delete appointment.', 'error');
    }
  };

  const handleApptStatus = async (id: number, status: string) => {
    try {
      await api.patch(`/appointments/${id}/status`, { status });
      showToast(`Status updated to ${status}.`, 'success');
      loadAll();
    } catch (err: any) {
      showToast(err.message || 'Failed to update status.', 'error');
    }
  };

  if (loading) return <LoadingSpinner label="Loading admin console..." />;

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="mb-8 rounded-3xl bg-gradient-to-r from-slate-900 to-primary-900 p-7 text-white">
        <p className="text-xs font-semibold uppercase tracking-wider text-health-300">Administrator Console</p>
        <h1 className="mt-1 text-3xl font-extrabold">Platform Analytics & Management</h1>
        <p className="mt-1 text-sm text-slate-300">Monitor appointments, manage doctors, patients, specialties, and system activity.</p>
      </div>

      {/* KPIs */}
      <div className="mb-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        {[
          { label: 'Total Patients', value: stats.total_patients || 0, icon: Users, cls: 'bg-primary-50 text-primary-600' },
          { label: 'Total Doctors', value: stats.total_doctors || 0, icon: Stethoscope, cls: 'bg-health-50 text-health-600' },
          { label: 'Appointments', value: stats.total_appointments || 0, icon: Calendar, cls: 'bg-sky-50 text-sky-600' },
          { label: 'Pending', value: stats.pending_appointments || 0, icon: AlertCircle, cls: 'bg-amber-50 text-amber-600' },
          { label: 'Cancelled', value: stats.cancelled_appointments || 0, icon: XCircle, cls: 'bg-rose-50 text-rose-600' },
        ].map((item) => (
          <div key={item.label} className="card flex items-center gap-3 !p-4">
            <div className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${item.cls}`}>
              <item.icon className="h-5 w-5" />
            </div>
            <div>
              <p className="text-xs text-slate-500">{item.label}</p>
              <p className="text-2xl font-extrabold text-slate-900">{item.value}</p>
            </div>
          </div>
        ))}
      </div>

      {/* Tabs */}
      <div className="mb-6 flex flex-wrap gap-3 border-b border-slate-200">
        {[
          { id: 'overview', label: 'Analytics Overview' },
          { id: 'appointments', label: 'All Appointments' },
          { id: 'doctors', label: `Doctors (${doctors.length})` },
          { id: 'specialties', label: `Specialties (${specialties.length})` },
          { id: 'users', label: 'All Users' },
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

      {tab === 'overview' && (
        <div className="grid gap-6 lg:grid-cols-2">
          <div className="card">
            <h2 className="mb-4 text-base font-bold text-slate-900">Monthly Appointments (Last 6 Months)</h2>
            <div className="h-72">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={monthly}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="month" fontSize={12} />
                  <YAxis allowDecimals={false} fontSize={12} />
                  <Tooltip />
                  <Bar dataKey="appointments" fill="#0284c7" radius={[8, 8, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
          <div className="card">
            <h2 className="mb-4 text-base font-bold text-slate-900">Appointment Status Distribution</h2>
            <div className="h-72">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie data={breakdown} dataKey="value" nameKey="name" outerRadius={90} label>
                    {breakdown.map((_, idx) => (
                      <Cell key={idx} fill={PIE_COLORS[idx % PIE_COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip />
                  <Legend />
                </PieChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      )}

      {tab === 'appointments' && (
        <div className="card overflow-x-auto !p-0">
          <table className="min-w-full divide-y divide-slate-200 text-sm">
            <thead className="bg-slate-50 text-left text-xs font-semibold uppercase text-slate-500">
              <tr>
                <th className="px-4 py-3">Reference</th>
                <th className="px-4 py-3">Patient</th>
                <th className="px-4 py-3">Doctor</th>
                <th className="px-4 py-3">Date & Time</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {appointments.map((a) => {
                const allowedNext = VALID_TRANSITIONS[a.status] || [];
                return (
                  <tr key={a.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3 font-mono text-xs text-slate-500">{a.booking_reference}</td>
                    <td className="px-4 py-3 font-medium text-slate-900">{a.patient_name}</td>
                    <td className="px-4 py-3 text-slate-700">{a.doctor_name}</td>
                    <td className="px-4 py-3 text-slate-600">{a.appointment_date} {a.start_time.slice(0, 5)}</td>
                    <td className="px-4 py-3"><StatusBadge status={a.status} /></td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        {allowedNext.length > 0 ? (
                          <select
                            value={a.status}
                            onChange={(e) => {
                              if (e.target.value !== a.status) handleApptStatus(a.id, e.target.value);
                            }}
                            className="rounded-lg border border-slate-200 px-2 py-1 text-xs"
                          >
                            <option value={a.status}>{a.status}</option>
                            {allowedNext.map((st) => (
                              <option key={st} value={st}>→ {st}</option>
                            ))}
                          </select>
                        ) : (
                          <span className="text-xs italic text-slate-400">Final</span>
                        )}
                        <button onClick={() => handleDeleteAppt(a.id)} className="rounded-lg p-1.5 text-rose-600 hover:bg-rose-50" title="Delete">
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'doctors' && (
        <div className="space-y-6">
          <form onSubmit={editingDoctor ? handleUpdateDoctor : handleCreateDoctor} className="card space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-slate-900">
                {editingDoctor ? `Edit Doctor: ${editingDoctor.full_name}` : 'Add New Doctor'}
              </h2>
              {editingDoctor && (
                <button
                  type="button"
                  onClick={() => { setEditingDoctor(null); setDocForm(EMPTY_DOC_FORM); }}
                  className="btn-secondary !px-3 !py-1.5 !text-xs"
                >
                  Cancel Edit
                </button>
              )}
            </div>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <input type="text" required minLength={2} placeholder="Dr. Full Name *" value={docForm.full_name} onChange={(e) => setDocForm({ ...docForm, full_name: e.target.value })} className="input-field" />
              <input type="email" required placeholder="doctor@medicare.com *" value={docForm.email} onChange={(e) => setDocForm({ ...docForm, email: e.target.value })} className="input-field" />
              {!editingDoctor && (
                <input type="password" required minLength={6} placeholder="Initial Password *" value={docForm.password} onChange={(e) => setDocForm({ ...docForm, password: e.target.value })} className="input-field" />
              )}
              <input type="text" placeholder="Phone (+1-555-0199)" value={docForm.phone} onChange={(e) => setDocForm({ ...docForm, phone: e.target.value })} className="input-field" />
              <select required value={docForm.specialty_id} onChange={(e) => setDocForm({ ...docForm, specialty_id: e.target.value })} className="input-field">
                <option value="">Select Specialty *</option>
                {specialties.map((s) => (
                  <option key={s.id} value={s.id}>{s.name}</option>
                ))}
              </select>
              <input type="text" required minLength={3} placeholder="License (MD-12345) *" value={docForm.license_number} onChange={(e) => setDocForm({ ...docForm, license_number: e.target.value })} className="input-field" />
              <input type="number" min={0} max={70} placeholder="Experience (yrs)" value={docForm.experience_years} onChange={(e) => setDocForm({ ...docForm, experience_years: Number(e.target.value) })} className="input-field" />
              <input type="number" min={0} max={5000} placeholder="Fee ($)" value={docForm.consultation_fee} onChange={(e) => setDocForm({ ...docForm, consultation_fee: Number(e.target.value) })} className="input-field" />
              <input type="text" placeholder="Education" value={docForm.education} onChange={(e) => setDocForm({ ...docForm, education: e.target.value })} className="input-field" />
              <input type="text" placeholder="Clinic Location" value={docForm.clinic_location} onChange={(e) => setDocForm({ ...docForm, clinic_location: e.target.value })} className="input-field" />
              <input type="text" placeholder="Languages" value={docForm.languages} onChange={(e) => setDocForm({ ...docForm, languages: e.target.value })} className="input-field" />
            </div>
            <textarea rows={2} placeholder="Short biography..." value={docForm.bio} onChange={(e) => setDocForm({ ...docForm, bio: e.target.value })} className="input-field" />
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="flex flex-wrap gap-5 text-sm text-slate-700">
                <label className="flex items-center gap-2">
                  <input type="checkbox" checked={docForm.is_featured} onChange={(e) => setDocForm({ ...docForm, is_featured: e.target.checked })} />
                  Featured on Home Page
                </label>
                {editingDoctor && (
                  <label className="flex items-center gap-2">
                    <input type="checkbox" checked={docForm.is_active} onChange={(e) => setDocForm({ ...docForm, is_active: e.target.checked })} />
                    Active Account
                  </label>
                )}
              </div>
              <button type="submit" className="btn-primary">
                <Plus className="h-4 w-4" /> {editingDoctor ? 'Save Changes' : 'Create Doctor'}
              </button>
            </div>
          </form>

          <div className="card overflow-x-auto !p-0">
            <table className="min-w-full divide-y divide-slate-200 text-sm">
              <thead className="bg-slate-50 text-left text-xs font-semibold uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-3">Doctor</th>
                  <th className="px-4 py-3">Specialty</th>
                  <th className="px-4 py-3">License</th>
                  <th className="px-4 py-3">Fee / Exp</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {doctors.map((d) => (
                  <tr key={d.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3">
                      <p className="font-bold text-slate-900">{d.full_name}</p>
                      <p className="text-xs text-slate-500">{d.email}</p>
                    </td>
                    <td className="px-4 py-3 text-slate-700">{d.specialty_name}</td>
                    <td className="px-4 py-3 font-mono text-xs text-slate-500">{d.license_number}</td>
                    <td className="px-4 py-3 text-xs text-slate-600">${d.consultation_fee} · {d.experience_years} yrs</td>
                    <td className="px-4 py-3">
                      <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${d.is_active ? 'bg-health-50 text-health-700' : 'bg-rose-50 text-rose-700'}`}>
                        {d.is_active ? 'Active' : 'Inactive'}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-1.5">
                        <button onClick={() => setViewingDoctor(d)} className="rounded-lg p-1.5 text-slate-600 hover:bg-slate-100" title="View Details">
                          <Eye className="h-4 w-4" />
                        </button>
                        <button onClick={() => startEditDoctor(d)} className="rounded-lg p-1.5 text-primary-600 hover:bg-primary-50" title="Edit Doctor">
                          <Pencil className="h-4 w-4" />
                        </button>
                        <button onClick={() => handleDeleteDoctor(d)} className="rounded-lg p-1.5 text-rose-600 hover:bg-rose-50" title="Delete Doctor">
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'specialties' && (
        <div className="grid gap-6 lg:grid-cols-3">
          <form onSubmit={handleSaveSpecialty} className="card space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-slate-900">
                {editingSpecId ? 'Edit Specialty' : 'Add New Specialty'}
              </h2>
              {editingSpecId && (
                <button
                  type="button"
                  onClick={() => { setEditingSpecId(null); setSpecForm({ name: '', description: '', icon: 'Stethoscope', is_featured: false }); }}
                  className="text-xs font-semibold text-slate-500 hover:text-slate-700"
                >
                  Cancel
                </button>
              )}
            </div>
            <div>
              <label className="label-text">Name *</label>
              <input type="text" required minLength={2} maxLength={100} value={specForm.name} onChange={(e) => setSpecForm({ ...specForm, name: e.target.value })} className="input-field" placeholder="e.g. Psychiatry" />
            </div>
            <div>
              <label className="label-text">Description</label>
              <textarea rows={3} maxLength={500} value={specForm.description} onChange={(e) => setSpecForm({ ...specForm, description: e.target.value })} className="input-field" />
            </div>
            <div>
              <label className="label-text">Icon Name</label>
              <select value={specForm.icon} onChange={(e) => setSpecForm({ ...specForm, icon: e.target.value })} className="input-field">
                {['Stethoscope', 'HeartPulse', 'Brain', 'Baby', 'Sparkles', 'Bone', 'Eye', 'Smile', 'Activity'].map((ic) => (
                  <option key={ic} value={ic}>{ic}</option>
                ))}
              </select>
            </div>
            <label className="flex items-center gap-2 text-sm text-slate-700">
              <input type="checkbox" checked={specForm.is_featured} onChange={(e) => setSpecForm({ ...specForm, is_featured: e.target.checked })} />
              Featured on Home Page
            </label>
            <button type="submit" className="btn-primary w-full">
              <Plus className="h-4 w-4" /> {editingSpecId ? 'Update Specialty' : 'Add Specialty'}
            </button>
          </form>

          <div className="card lg:col-span-2">
            <h2 className="mb-4 text-base font-bold text-slate-900">Existing Specialties ({specialties.length})</h2>
            <div className="divide-y divide-slate-100">
              {specialties.map((s) => (
                <div key={s.id} className="flex items-center justify-between gap-4 py-3">
                  <div>
                    <p className="font-bold text-slate-900">
                      {s.name}{' '}
                      {Boolean(s.is_featured) && (
                        <span className="ml-1 rounded-full bg-primary-50 px-2 py-0.5 text-[10px] font-semibold text-primary-700">Featured</span>
                      )}
                    </p>
                    <p className="text-xs text-slate-500">{s.description || 'No description'} · {s.doctor_count || 0} doctors assigned</p>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button onClick={() => startEditSpecialty(s)} className="rounded-lg p-2 text-primary-600 hover:bg-primary-50" title="Edit Specialty">
                      <Pencil className="h-4 w-4" />
                    </button>
                    <button onClick={() => handleDeleteSpecialty(s.id)} className="rounded-lg p-2 text-rose-600 hover:bg-rose-50" title="Delete Specialty">
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {tab === 'users' && (
        <div className="card overflow-x-auto !p-0">
          <table className="min-w-full divide-y divide-slate-200 text-sm">
            <thead className="bg-slate-50 text-left text-xs font-semibold uppercase text-slate-500">
              <tr>
                <th className="px-4 py-3">Name</th>
                <th className="px-4 py-3">Email</th>
                <th className="px-4 py-3">Role</th>
                <th className="px-4 py-3">Specialty</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {users.map((u) => (
                <tr key={u.id} className="hover:bg-slate-50">
                  <td className="px-4 py-3 font-medium text-slate-900">{u.full_name}</td>
                  <td className="px-4 py-3 text-slate-600">{u.email}</td>
                  <td className="px-4 py-3 uppercase text-xs font-bold text-primary-700">{u.role}</td>
                  <td className="px-4 py-3 text-slate-600">{u.specialty_name || '—'}</td>
                  <td className="px-4 py-3">
                    <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${u.is_active ? 'bg-health-50 text-health-700' : 'bg-rose-50 text-rose-700'}`}>
                      {u.is_active ? 'Active' : 'Inactive'}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    {u.role !== 'admin' && (
                      <button onClick={() => handleToggleUser(u.id)} className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-semibold hover:bg-slate-100">
                        <Power className="h-3.5 w-3.5" /> {u.is_active ? 'Deactivate' : 'Activate'}
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Doctor Details Modal */}
      {viewingDoctor && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-slate-900">{viewingDoctor.full_name}</h3>
              <button onClick={() => setViewingDoctor(null)}><X className="h-5 w-5 text-slate-400" /></button>
            </div>
            <div className="mt-4 space-y-2 text-sm text-slate-700">
              <p><strong>Specialty:</strong> {viewingDoctor.specialty_name}</p>
              <p><strong>Email:</strong> {viewingDoctor.email}</p>
              <p><strong>Phone:</strong> {viewingDoctor.phone || '—'}</p>
              <p><strong>License:</strong> {viewingDoctor.license_number}</p>
              <p><strong>Experience:</strong> {viewingDoctor.experience_years} years</p>
              <p><strong>Fee:</strong> ${viewingDoctor.consultation_fee}</p>
              <p><strong>Education:</strong> {viewingDoctor.education || '—'}</p>
              <p><strong>Location:</strong> {viewingDoctor.clinic_location || '—'}</p>
              <p><strong>Languages:</strong> {viewingDoctor.languages || '—'}</p>
              <p><strong>Rating:</strong> {Number(viewingDoctor.rating_avg || 5).toFixed(1)} ({viewingDoctor.review_count || 0} reviews)</p>
              <p><strong>Bio:</strong> {viewingDoctor.bio || '—'}</p>
            </div>
            <div className="mt-5 flex justify-end gap-2">
              <button onClick={() => { startEditDoctor(viewingDoctor); setViewingDoctor(null); }} className="btn-primary !py-2">Edit</button>
              <button onClick={() => setViewingDoctor(null)} className="btn-secondary !py-2">Close</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
