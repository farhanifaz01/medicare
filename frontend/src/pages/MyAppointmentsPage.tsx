import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { CalendarPlus, RefreshCw, XCircle, Star, X } from 'lucide-react';
import { api } from '../api/client';
import { Appointment, TimeSlot } from '../types';
import { StatusBadge } from '../components/StatusBadge';
import { LoadingSpinner } from '../components/LoadingSpinner';
import { useToast } from '../context/ToastContext';

const STATUS_TABS = ['All', 'Pending', 'Confirmed', 'Completed', 'Cancelled', 'Rejected'];

function getTodayStr() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export const MyAppointmentsPage: React.FC = () => {
  const { showToast } = useToast();
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [statusFilter, setStatusFilter] = useState('All');
  const [loading, setLoading] = useState(true);

  // Reschedule modal
  const [rescheduleTarget, setRescheduleTarget] = useState<Appointment | null>(null);
  const [newDate, setNewDate] = useState('');
  const [newSlots, setNewSlots] = useState<TimeSlot[]>([]);
  const [newSlot, setNewSlot] = useState('');

  // Review modal
  const [reviewTarget, setReviewTarget] = useState<Appointment | null>(null);
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');

  const loadAppointments = async () => {
    setLoading(true);
    try {
      const qs = statusFilter !== 'All' ? `?status=${statusFilter}` : '';
      const res = await api.get<{ appointments: Appointment[] }>(`/appointments${qs}`);
      setAppointments(res.appointments);
    } catch {
      setAppointments([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAppointments();
  }, [statusFilter]);

  const handleCancel = async (id: number) => {
    if (!window.confirm('Are you sure you want to cancel this appointment?')) return;
    try {
      await api.patch(`/appointments/${id}/status`, {
        status: 'Cancelled',
        cancellation_reason: 'Cancelled by patient',
      });
      showToast('Appointment cancelled and slot released.', 'success');
      loadAppointments();
    } catch (err: any) {
      showToast(err.message || 'Could not cancel appointment.', 'error');
    }
  };

  const openReschedule = (appt: Appointment) => {
    setRescheduleTarget(appt);
    setNewDate(appt.appointment_date);
    setNewSlot('');
    fetchSlotsForReschedule(appt.doctor_id, appt.appointment_date);
  };

  const fetchSlotsForReschedule = async (docId: number, dateStr: string) => {
    try {
      const res = await api.get<{ slots: TimeSlot[] }>(`/doctors/${docId}/slots?date=${dateStr}`);
      setNewSlots(res.slots || []);
    } catch {
      setNewSlots([]);
    }
  };

  const submitReschedule = async () => {
    if (!rescheduleTarget || !newDate || !newSlot) return;
    try {
      await api.patch(`/appointments/${rescheduleTarget.id}/reschedule`, {
        appointment_date: newDate,
        start_time: newSlot,
      });
      showToast('Appointment rescheduled successfully!', 'success');
      setRescheduleTarget(null);
      loadAppointments();
    } catch (err: any) {
      showToast(err.message || 'Reschedule failed.', 'error');
    }
  };

  const submitReview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reviewTarget) return;
    if (comment.trim().length < 4) {
      showToast('Please enter at least 4 characters for your review.', 'error');
      return;
    }
    try {
      await api.post('/reviews', {
        doctor_id: reviewTarget.doctor_id,
        appointment_id: reviewTarget.id,
        rating,
        comment: comment.trim(),
      });
      showToast('Thank you! Your review has been published.', 'success');
      setReviewTarget(null);
      setComment('');
      setRating(5);
      loadAppointments();
    } catch (err: any) {
      showToast(err.message || 'Could not submit review.', 'error');
    }
  };

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-extrabold text-slate-900">My Appointments</h1>
          <p className="mt-1 text-sm text-slate-600">Track, reschedule, cancel, or review your visits.</p>
        </div>
        <Link to="/book" className="btn-primary">
          <CalendarPlus className="h-4 w-4" /> Book New Appointment
        </Link>
      </div>

      <div className="mb-6 flex flex-wrap gap-2">
        {STATUS_TABS.map((tab) => (
          <button
            key={tab}
            onClick={() => setStatusFilter(tab)}
            className={`rounded-full px-4 py-1.5 text-xs font-semibold transition ${
              statusFilter === tab
                ? 'bg-primary-600 text-white'
                : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
            }`}
          >
            {tab}
          </button>
        ))}
      </div>

      {loading ? (
        <LoadingSpinner label="Loading appointments..." />
      ) : appointments.length === 0 ? (
        <div className="card py-14 text-center">
          <p className="font-bold text-slate-800">No appointments found</p>
          <p className="mt-1 text-sm text-slate-500">Book your first consultation with a specialist today.</p>
          <Link to="/book" className="btn-primary mt-5">Find a Time Slot</Link>
        </div>
      ) : (
        <div className="space-y-4">
          {appointments.map((appt) => (
            <div key={appt.id} className="card flex flex-col justify-between gap-4 md:flex-row md:items-center">
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2.5">
                  <span className="font-bold text-slate-900">{appt.doctor_name}</span>
                  <span className="rounded-full bg-primary-50 px-2.5 py-0.5 text-xs font-semibold text-primary-700">
                    {appt.specialty_name}
                  </span>
                  <StatusBadge status={appt.status} />
                </div>
                <p className="text-sm text-slate-700">
                  <span className="font-semibold">{appt.appointment_date}</span> at{' '}
                  <span className="font-semibold">{appt.start_time.slice(0, 5)} – {appt.end_time.slice(0, 5)}</span>
                  <span className="ml-3 font-mono text-xs text-slate-400">Ref: {appt.booking_reference}</span>
                </p>
                <p className="text-xs text-slate-500">Reason: {appt.reason_for_visit}</p>
                {appt.doctor_notes && (
                  <p className="mt-1 rounded-lg bg-health-50 px-3 py-1.5 text-xs text-health-700">
                    <strong>Doctor’s Note:</strong> {appt.doctor_notes}
                  </p>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {['Pending', 'Confirmed'].includes(appt.status) && (
                  <>
                    <button onClick={() => openReschedule(appt)} className="btn-secondary !px-3.5 !py-2 !text-xs">
                      <RefreshCw className="h-3.5 w-3.5" /> Reschedule
                    </button>
                    <button onClick={() => handleCancel(appt.id)} className="btn-danger !px-3.5 !py-2 !text-xs">
                      <XCircle className="h-3.5 w-3.5" /> Cancel
                    </button>
                  </>
                )}
                {appt.status === 'Completed' && !appt.review_id && (
                  <button
                    onClick={() => setReviewTarget(appt)}
                    className="btn-success !px-3.5 !py-2 !text-xs"
                  >
                    <Star className="h-3.5 w-3.5" /> Leave Review
                  </button>
                )}
                {appt.review_id && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-3 py-1 text-xs font-semibold text-amber-700">
                    <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" /> Reviewed ({appt.review_rating}/5)
                  </span>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Reschedule Modal */}
      {rescheduleTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-slate-900">Reschedule Appointment</h3>
              <button onClick={() => setRescheduleTarget(null)}><X className="h-5 w-5 text-slate-400" /></button>
            </div>
            <p className="mt-1 text-xs text-slate-500">{rescheduleTarget.doctor_name}</p>
            <div className="mt-4 space-y-4">
              <div>
                <label className="label-text">New Date</label>
                <input
                  type="date"
                  min={getTodayStr()}
                  value={newDate}
                  onChange={(e) => {
                    setNewDate(e.target.value);
                    setNewSlot('');
                    fetchSlotsForReschedule(rescheduleTarget.doctor_id, e.target.value);
                  }}
                  className="input-field"
                />
              </div>
              <div>
                <label className="label-text">Available Time Slots</label>
                {newSlots.length === 0 ? (
                  <p className="text-xs text-amber-700">No open slots on this date.</p>
                ) : (
                  <div className="grid grid-cols-3 gap-2">
                    {newSlots.map((s) => (
                      <button
                        key={s.start_time}
                        type="button"
                        onClick={() => setNewSlot(s.start_time)}
                        className={`rounded-lg border py-2 text-xs font-semibold ${
                          newSlot === s.start_time
                            ? 'border-primary-600 bg-primary-600 text-white'
                            : 'border-slate-200 text-slate-700 hover:bg-primary-50'
                        }`}
                      >
                        {s.start_time}
                      </button>
                    ))}
                  </div>
                )}
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button onClick={() => setRescheduleTarget(null)} className="btn-secondary">Cancel</button>
                <button onClick={submitReschedule} disabled={!newSlot} className="btn-primary">Confirm New Time</button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Review Modal */}
      {reviewTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <form onSubmit={submitReview} className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-slate-900">Rate {reviewTarget.doctor_name}</h3>
              <button type="button" onClick={() => setReviewTarget(null)}><X className="h-5 w-5 text-slate-400" /></button>
            </div>
            <div className="mt-4 flex justify-center gap-2">
              {[1, 2, 3, 4, 5].map((star) => (
                <button key={star} type="button" onClick={() => setRating(star)}>
                  <Star className={`h-8 w-8 ${star <= rating ? 'fill-amber-400 text-amber-400' : 'text-slate-300'}`} />
                </button>
              ))}
            </div>
            <div className="mt-4">
              <label className="label-text">Your Feedback</label>
              <textarea
                required
                rows={4}
                value={comment}
                onChange={(e) => setComment(e.target.value)}
                className="input-field"
                placeholder="Share your experience with this doctor..."
              />
            </div>
            <div className="mt-4 flex justify-end gap-2">
              <button type="button" onClick={() => setReviewTarget(null)} className="btn-secondary">Cancel</button>
              <button type="submit" className="btn-primary">Submit Review</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
