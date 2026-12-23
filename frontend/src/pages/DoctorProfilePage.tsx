import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  Star,
  Award,
  MapPin,
  GraduationCap,
  Globe,
  Clock,
  CalendarCheck,
  ArrowLeft,
} from 'lucide-react';
import { api } from '../api/client';
import { Doctor, DoctorSchedule, Review } from '../types';
import { LoadingSpinner } from '../components/LoadingSpinner';

const DAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

export const DoctorProfilePage: React.FC = () => {
  const { id } = useParams();
  const [doctor, setDoctor] = useState<Doctor | null>(null);
  const [schedules, setSchedules] = useState<DoctorSchedule[]>([]);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    api
      .get<{ doctor: Doctor; schedules: DoctorSchedule[]; reviews: Review[] }>(`/doctors/${id}`)
      .then((res) => {
        setDoctor(res.doctor);
        setSchedules(res.schedules);
        setReviews(res.reviews);
      })
      .catch(() => setDoctor(null))
      .finally(() => setLoading(false));
  }, [id]);

  if (loading) return <LoadingSpinner label="Loading doctor profile..." />;
  if (!doctor) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-20 text-center">
        <h1 className="text-2xl font-bold text-slate-900">Doctor Not Found</h1>
        <Link to="/doctors" className="btn-primary mt-5">
          Back to Find a Doctor
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8">
      <Link to="/doctors" className="mb-6 inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-primary-600">
        <ArrowLeft className="h-4 w-4" /> Back to Doctors
      </Link>

      <div className="grid gap-8 lg:grid-cols-3">
        {/* Main Profile */}
        <div className="space-y-6 lg:col-span-2">
          <div className="card">
            <div className="flex flex-col gap-5 sm:flex-row sm:items-start">
              <div className="flex h-24 w-24 shrink-0 items-center justify-center rounded-3xl bg-gradient-to-br from-primary-600 to-health-500 text-2xl font-extrabold text-white shadow-md">
                {doctor.full_name.replace(/^Dr\.\s*/i, '').split(' ').map((p) => p[0]).join('').slice(0, 2)}
              </div>
              <div className="flex-1">
                <span className="inline-block rounded-full bg-primary-50 px-3 py-1 text-xs font-semibold text-primary-700">
                  {doctor.specialty_name}
                </span>
                <h1 className="mt-2 text-3xl font-extrabold text-slate-900">{doctor.full_name}</h1>
                <div className="mt-2 flex flex-wrap items-center gap-4 text-sm text-slate-600">
                  <span className="flex items-center gap-1 font-semibold text-slate-800">
                    <Star className="h-4 w-4 fill-amber-400 text-amber-400" />
                    {Number(doctor.rating_avg || 5).toFixed(1)} ({doctor.review_count || 0} reviews)
                  </span>
                  <span className="flex items-center gap-1">
                    <Award className="h-4 w-4 text-health-600" />
                    {doctor.experience_years} years experience
                  </span>
                  <span className="text-xs text-slate-400">License: {doctor.license_number}</span>
                </div>
              </div>
            </div>

            <div className="mt-6 border-t border-slate-100 pt-6">
              <h2 className="text-base font-bold text-slate-900">About</h2>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">{doctor.bio}</p>
            </div>

            <div className="mt-6 grid gap-4 border-t border-slate-100 pt-6 sm:grid-cols-2">
              {doctor.education && (
                <div className="flex items-start gap-3">
                  <GraduationCap className="mt-0.5 h-5 w-5 text-primary-600" />
                  <div>
                    <p className="text-xs text-slate-400">Education</p>
                    <p className="text-sm font-semibold text-slate-800">{doctor.education}</p>
                  </div>
                </div>
              )}
              {doctor.clinic_location && (
                <div className="flex items-start gap-3">
                  <MapPin className="mt-0.5 h-5 w-5 text-health-600" />
                  <div>
                    <p className="text-xs text-slate-400">Clinic Location</p>
                    <p className="text-sm font-semibold text-slate-800">{doctor.clinic_location}</p>
                  </div>
                </div>
              )}
              {doctor.languages && (
                <div className="flex items-start gap-3">
                  <Globe className="mt-0.5 h-5 w-5 text-primary-600" />
                  <div>
                    <p className="text-xs text-slate-400">Languages</p>
                    <p className="text-sm font-semibold text-slate-800">{doctor.languages}</p>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Patient Reviews */}
          <div className="card">
            <h2 className="text-lg font-bold text-slate-900">Patient Reviews ({reviews.length})</h2>
            <p className="mt-1 text-xs text-slate-500">
              Verified reviews can be submitted from <Link to="/my-appointments" className="font-semibold text-primary-600 hover:underline">My Appointments</Link> after a completed visit.
            </p>
            {reviews.length === 0 ? (
              <p className="mt-3 text-sm text-slate-500">No reviews submitted yet.</p>
            ) : (
              <div className="mt-4 divide-y divide-slate-100">
                {reviews.map((rev) => (
                  <div key={rev.id} className="py-4 first:pt-0 last:pb-0">
                    <div className="flex items-center justify-between">
                      <p className="text-sm font-bold text-slate-900">{rev.patient_name}</p>
                      <div className="flex gap-0.5 text-amber-400">
                        {Array.from({ length: rev.rating }).map((_, idx) => (
                          <Star key={idx} className="h-3.5 w-3.5 fill-amber-400" />
                        ))}
                      </div>
                    </div>
                    <p className="mt-1.5 text-sm text-slate-600">{rev.comment}</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Sidebar Booking Card */}
        <div className="space-y-6">
          <div className="card sticky top-24">
            <div className="flex items-baseline justify-between">
              <span className="text-sm font-medium text-slate-500">Consultation Fee</span>
              <span className="text-3xl font-extrabold text-slate-900">
                ${Number(doctor.consultation_fee).toFixed(0)}
              </span>
            </div>
            <Link to={`/book?doctor=${doctor.id}`} className="btn-primary mt-5 w-full !py-3">
              <CalendarCheck className="h-4 w-4" /> Book Appointment
            </Link>

            <div className="mt-6 border-t border-slate-100 pt-5">
              <h3 className="flex items-center gap-2 text-sm font-bold text-slate-900">
                <Clock className="h-4 w-4 text-primary-600" /> Weekly Availability
              </h3>
              {schedules.length === 0 ? (
                <p className="mt-2 text-xs text-slate-500">No schedule published yet.</p>
              ) : (
                <ul className="mt-3 space-y-2 text-xs">
                  {schedules.map((s) => (
                    <li key={s.day_of_week} className="flex items-center justify-between rounded-lg bg-slate-50 px-3 py-2">
                      <span className="font-semibold text-slate-700">{DAY_NAMES[s.day_of_week]}</span>
                      <span className="text-slate-600">
                        {s.start_time.slice(0, 5)} – {s.end_time.slice(0, 5)}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
