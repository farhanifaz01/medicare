import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  Calendar,
  Clock,
  CheckCircle2,
  Stethoscope,
  UserCheck,
  AlertCircle,
  ArrowRight,
} from 'lucide-react';
import { api } from '../api/client';
import { Appointment, Doctor, Specialty, TimeSlot } from '../types';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';

function getTodayStr() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export const BookingPage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { showToast } = useToast();

  const [specialties, setSpecialties] = useState<Specialty[]>([]);
  const [doctors, setDoctors] = useState<Doctor[]>([]);
  const [specialtySlug, setSpecialtySlug] = useState('');
  const [doctorId, setDoctorId] = useState<string>(searchParams.get('doctor') || '');
  const [date, setDate] = useState(getTodayStr());
  const [slots, setSlots] = useState<TimeSlot[]>([]);
  const [slotsMessage, setSlotsMessage] = useState('');
  const [loadingSlots, setLoadingSlots] = useState(false);
  const [selectedSlot, setSelectedSlot] = useState('');
  const [reason, setReason] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [confirmedAppt, setConfirmedAppt] = useState<Appointment | null>(null);

  useEffect(() => {
    api.get<{ specialties: Specialty[] }>('/specialties').then((r) => setSpecialties(r.specialties)).catch(() => {});
    api.get<{ doctors: Doctor[] }>('/doctors?limit=50').then((r) => {
      setDoctors(r.doctors);
      const preselected = searchParams.get('doctor');
      if (preselected) {
        const match = r.doctors.find((d) => String(d.id) === preselected);
        if (match) setSpecialtySlug(match.specialty_slug);
      }
    }).catch(() => {});
  }, [searchParams]);

  const filteredDoctors = specialtySlug
    ? doctors.filter((d) => d.specialty_slug === specialtySlug)
    : doctors;

  const selectedDoctor = doctors.find((d) => String(d.id) === doctorId);

  const loadSlots = async (targetDoctorId: string, targetDate: string) => {
    if (!targetDoctorId || !targetDate) {
      setSlots([]);
      return;
    }
    setLoadingSlots(true);
    setSelectedSlot('');
    setSlotsMessage('');
    try {
      const res = await api.get<{ slots: TimeSlot[]; message?: string }>(
        `/doctors/${targetDoctorId}/slots?date=${targetDate}`
      );
      setSlots(res.slots || []);
      if (res.message) setSlotsMessage(res.message);
      else if (res.slots.length === 0) setSlotsMessage('All slots are booked for this date. Please choose another date.');
    } catch (err: any) {
      setSlots([]);
      setSlotsMessage(err.message || 'Unable to load time slots.');
    } finally {
      setLoadingSlots(false);
    }
  };

  useEffect(() => {
    loadSlots(doctorId, date);
  }, [doctorId, date]);

  const handleBook = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      showToast('Please log in as a patient to complete your booking.', 'info');
      navigate(`/login`, { state: { from: `/book?doctor=${doctorId}` } });
      return;
    }
    if (user.role !== 'patient') {
      showToast('Only patient accounts can book appointments.', 'error');
      return;
    }
    if (!doctorId || !selectedSlot || !reason.trim()) {
      showToast('Please select a doctor, time slot, and enter a reason for visit.', 'error');
      return;
    }

    setSubmitting(true);
    try {
      const res = await api.post<{ appointment: Appointment; message: string }>('/appointments', {
        doctor_id: Number(doctorId),
        appointment_date: date,
        start_time: selectedSlot,
        reason_for_visit: reason.trim(),
      });
      setConfirmedAppt(res.appointment);
      showToast(res.message, 'success');
    } catch (err: any) {
      showToast(err.message || 'Booking failed.', 'error');
      if (err.status === 409) {
        loadSlots(doctorId, date);
      }
    } finally {
      setSubmitting(false);
    }
  };

  if (confirmedAppt) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-14 sm:px-6">
        <div className="card text-center">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-health-50 text-health-600">
            <CheckCircle2 className="h-9 w-9" />
          </div>
          <h1 className="mt-4 text-3xl font-extrabold text-slate-900">Booking Confirmed!</h1>
          <p className="mt-2 text-sm text-slate-600">
            Your appointment request has been submitted and a confirmation email notification has been logged.
          </p>

          <div className="mt-6 rounded-2xl border border-slate-200 bg-slate-50 p-5 text-left text-sm">
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <p className="text-xs text-slate-400">Reference Number</p>
                <p className="font-mono font-bold text-primary-700">{confirmedAppt.booking_reference}</p>
              </div>
              <div>
                <p className="text-xs text-slate-400">Status</p>
                <p className="font-bold text-amber-700">{confirmedAppt.status}</p>
              </div>
              <div>
                <p className="text-xs text-slate-400">Doctor</p>
                <p className="font-semibold text-slate-900">{confirmedAppt.doctor_name}</p>
              </div>
              <div>
                <p className="text-xs text-slate-400">Specialty</p>
                <p className="font-semibold text-slate-900">{confirmedAppt.specialty_name}</p>
              </div>
              <div>
                <p className="text-xs text-slate-400">Date & Time</p>
                <p className="font-semibold text-slate-900">
                  {confirmedAppt.appointment_date} at {confirmedAppt.start_time.slice(0, 5)}
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-400">Reason</p>
                <p className="font-semibold text-slate-900">{confirmedAppt.reason_for_visit}</p>
              </div>
            </div>
          </div>

          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <Link to="/my-appointments" className="btn-primary">
              View My Appointments <ArrowRight className="h-4 w-4" />
            </Link>
            <button onClick={() => { setConfirmedAppt(null); setReason(''); setSelectedSlot(''); loadSlots(doctorId, date); }} className="btn-secondary">
              Book Another
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="mb-8">
        <h1 className="text-3xl font-extrabold text-slate-900">Book an Appointment</h1>
        <p className="mt-1 text-sm text-slate-600">
          Follow the steps below to schedule your visit with real-time slot verification.
        </p>
      </div>

      {!user && (
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-primary-200 bg-primary-50 px-4 py-3 text-sm text-primary-800">
          <span className="flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0" />
            You can browse availability now. Sign in as a patient to confirm your booking.
          </span>
          <Link to="/login" className="font-bold underline">
            Login / Register
          </Link>
        </div>
      )}

      <form onSubmit={handleBook} className="grid gap-8 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          {/* Step 1 & 2 */}
          <div className="card space-y-4">
            <h2 className="flex items-center gap-2 text-base font-bold text-slate-900">
              <Stethoscope className="h-5 w-5 text-primary-600" />
              1. Select Specialty & Doctor
            </h2>
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="label-text">Medical Specialty</label>
                <select
                  value={specialtySlug}
                  onChange={(e) => {
                    setSpecialtySlug(e.target.value);
                    setDoctorId('');
                    setSlots([]);
                  }}
                  className="input-field"
                >
                  <option value="">All Specialties</option>
                  {specialties.map((s) => (
                    <option key={s.id} value={s.slug}>
                      {s.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="label-text">Choose Doctor *</label>
                <select
                  required
                  value={doctorId}
                  onChange={(e) => setDoctorId(e.target.value)}
                  className="input-field"
                >
                  <option value="">Select a doctor...</option>
                  {filteredDoctors.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.full_name} — {d.specialty_name} (${d.consultation_fee})
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          {/* Step 3, 4, 5, 6 */}
          <div className="card space-y-4">
            <h2 className="flex items-center gap-2 text-base font-bold text-slate-900">
              <Calendar className="h-5 w-5 text-primary-600" />
              2. Pick Date & Available Time Slot
            </h2>
            <div className="max-w-xs">
              <label className="label-text">Appointment Date *</label>
              <input
                type="date"
                required
                min={getTodayStr()}
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="input-field"
              />
            </div>

            <div>
              <label className="label-text flex items-center gap-1.5">
                <Clock className="h-4 w-4 text-slate-400" /> Available Slots
              </label>
              {!doctorId ? (
                <p className="rounded-xl bg-slate-50 px-4 py-3 text-xs text-slate-500">
                  Please choose a doctor first to view open time slots.
                </p>
              ) : loadingSlots ? (
                <p className="text-xs text-slate-500">Loading available slots...</p>
              ) : slots.length === 0 ? (
                <p className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs font-medium text-amber-800">
                  {slotsMessage || 'No available time slots for this date.'}
                </p>
              ) : (
                <div className="grid grid-cols-3 gap-2.5 sm:grid-cols-4">
                  {slots.map((slot) => {
                    const active = selectedSlot === slot.start_time;
                    return (
                      <button
                        key={slot.start_time}
                        type="button"
                        onClick={() => setSelectedSlot(slot.start_time)}
                        className={`rounded-xl border px-3 py-2.5 text-xs font-semibold transition ${
                          active
                            ? 'border-primary-600 bg-primary-600 text-white shadow-sm'
                            : 'border-slate-200 bg-white text-slate-700 hover:border-primary-400 hover:bg-primary-50'
                        }`}
                      >
                        {slot.start_time}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          {/* Step 7 */}
          <div className="card space-y-4">
            <h2 className="flex items-center gap-2 text-base font-bold text-slate-900">
              <UserCheck className="h-5 w-5 text-primary-600" />
              3. Reason for Visit
            </h2>
            <textarea
              required
              minLength={4}
              maxLength={500}
              rows={3}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              className="input-field"
              placeholder="Briefly describe your symptoms, checkup request, or follow-up reason..."
            />
          </div>
        </div>

        {/* Summary Card */}
        <div>
          <div className="card sticky top-24 space-y-4">
            <h3 className="text-base font-bold text-slate-900">Booking Summary</h3>
            <div className="space-y-3 border-y border-slate-100 py-4 text-sm">
              <div className="flex justify-between gap-2">
                <span className="text-slate-500">Doctor</span>
                <span className="text-right font-semibold text-slate-900">
                  {selectedDoctor ? selectedDoctor.full_name : '—'}
                </span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-slate-500">Specialty</span>
                <span className="font-semibold text-slate-900">
                  {selectedDoctor ? selectedDoctor.specialty_name : '—'}
                </span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-slate-500">Date</span>
                <span className="font-semibold text-slate-900">{date || '—'}</span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-slate-500">Time Slot</span>
                <span className="font-semibold text-primary-700">{selectedSlot || '—'}</span>
              </div>
              <div className="flex justify-between gap-2 pt-2 text-base">
                <span className="font-semibold text-slate-700">Consultation Fee</span>
                <span className="font-extrabold text-slate-900">
                  {selectedDoctor ? `$${Number(selectedDoctor.consultation_fee).toFixed(0)}` : '—'}
                </span>
              </div>
            </div>
            <button
              type="submit"
              disabled={submitting || !doctorId || !selectedSlot}
              className="btn-primary w-full !py-3"
            >
              {submitting ? 'Confirming...' : 'Confirm Appointment'}
            </button>
            <p className="text-center text-[11px] text-slate-400">
              Free cancellation or rescheduling anytime before your visit.
            </p>
          </div>
        </div>
      </form>
    </div>
  );
};
