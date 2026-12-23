import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Search,
  CalendarCheck,
  ShieldCheck,
  Clock,
  Users,
  ArrowRight,
  Star,
  CheckCircle2,
  PhoneCall,
} from 'lucide-react';
import { api } from '../api/client';
import { Doctor, Review, Specialty } from '../types';
import { DoctorCard } from '../components/DoctorCard';
import { SpecialtyIcon } from '../components/SpecialtyIcon';

export const HomePage: React.FC = () => {
  const navigate = useNavigate();
  const [search, setSearch] = useState('');
  const [selectedSpecialty, setSelectedSpecialty] = useState('');
  const [specialties, setSpecialties] = useState<Specialty[]>([]);
  const [featuredDoctors, setFeaturedDoctors] = useState<Doctor[]>([]);
  const [testimonials, setTestimonials] = useState<Review[]>([]);
  const [publicStats, setPublicStats] = useState<{ active_doctors: number; specialties: number; average_rating: number; reviews: number }>({
    active_doctors: 0,
    specialties: 0,
    average_rating: 0,
    reviews: 0,
  });

  useEffect(() => {
    api.get<{ specialties: Specialty[] }>('/specialties').then((r) => setSpecialties(r.specialties)).catch(() => {});
    api.get<{ doctors: Doctor[] }>('/doctors?featured=true&limit=6').then((r) => setFeaturedDoctors(r.doctors)).catch(() => {});
    api.get<{ testimonials: Review[] }>('/reviews/testimonials').then((r) => setTestimonials(r.testimonials)).catch(() => {});
    api.get<typeof publicStats>('/doctors/public-stats').then((r) => setPublicStats(r)).catch(() => {});
  }, []);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const params = new URLSearchParams();
    if (search.trim()) params.set('search', search.trim());
    if (selectedSpecialty) params.set('specialty', selectedSpecialty);
    navigate(`/doctors?${params.toString()}`);
  };

  return (
    <div>
      {/* Hero Section */}
      <section className="relative overflow-hidden bg-gradient-to-br from-primary-900 via-primary-800 to-teal-800 text-white">
        <div className="mx-auto grid max-w-7xl items-center gap-12 px-4 py-16 sm:px-6 lg:grid-cols-2 lg:px-8 lg:py-24">
          <div>
            <span className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3.5 py-1.5 text-xs font-semibold text-health-200 ring-1 ring-white/20">
              <ShieldCheck className="h-4 w-4 text-health-400" />
              Verified Doctors & Real-Time Scheduling
            </span>
            <h1 className="mt-5 text-4xl font-extrabold leading-tight tracking-tight sm:text-5xl">
              Your Health, Our Priority.{' '}
              <span className="text-health-300">Book Trusted Doctors</span> Instantly.
            </h1>
            <p className="mt-5 max-w-xl text-base leading-relaxed text-primary-100 sm:text-lg">
              Connect with qualified physicians across {publicStats.specialties || specialties.length || 8} medical specialties. View real-time availability and schedule your visit online with zero phone waits.
            </p>

            {/* Search Bar */}
            <form
              onSubmit={handleSearch}
              className="mt-8 grid gap-2 rounded-2xl bg-white p-2.5 shadow-xl sm:grid-cols-[1fr_180px_auto]"
            >
              <div className="relative flex items-center">
                <Search className="absolute left-3 h-4 w-4 text-slate-400" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search doctor name or condition..."
                  className="w-full rounded-xl py-2.5 pl-9 pr-3 text-sm text-slate-900 placeholder-slate-400 focus:outline-none"
                />
              </div>
              <select
                value={selectedSpecialty}
                onChange={(e) => setSelectedSpecialty(e.target.value)}
                className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm text-slate-700 focus:outline-none"
              >
                <option value="">All Specialties</option>
                {specialties.map((s) => (
                  <option key={s.id} value={s.slug}>
                    {s.name}
                  </option>
                ))}
              </select>
              <button type="submit" className="btn-primary !py-2.5">
                Search
              </button>
            </form>

            <div className="mt-6 flex flex-wrap gap-6 text-sm text-primary-100">
              <span className="flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 text-health-400" /> Zero double booking
              </span>
              <span className="flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 text-health-400" /> Instant confirmation
              </span>
              <span className="flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 text-health-400" /> Easy rescheduling
              </span>
            </div>
          </div>

          <div className="hidden lg:block">
            <div className="grid grid-cols-2 gap-4">
              <div className="rounded-3xl bg-white/10 p-6 backdrop-blur ring-1 ring-white/20">
                <p className="text-3xl font-extrabold text-health-300">
                  {publicStats.average_rating ? `${publicStats.average_rating.toFixed(1)}★` : '5.0★'}
                </p>
                <p className="mt-1 text-sm text-primary-100">
                  Avg rating ({publicStats.reviews} verified reviews)
                </p>
              </div>
              <div className="rounded-3xl bg-white/10 p-6 backdrop-blur ring-1 ring-white/20">
                <p className="text-3xl font-extrabold text-white">{publicStats.active_doctors || featuredDoctors.length}</p>
                <p className="mt-1 text-sm text-primary-100">Active specialists</p>
              </div>
              <div className="col-span-2 rounded-3xl bg-white p-6 text-slate-900 shadow-2xl">
                <div className="flex items-center gap-3">
                  <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-health-50 text-health-600">
                    <CalendarCheck className="h-6 w-6" />
                  </div>
                  <div>
                    <p className="text-sm font-bold text-slate-900">Real-Time Slot Booking</p>
                    <p className="text-xs text-slate-500">Pick a specialty, doctor, date, and open slot in 60 seconds.</p>
                  </div>
                </div>
                <Link to="/book" className="btn-primary mt-4 w-full">
                  Book an Appointment Now <ArrowRight className="h-4 w-4" />
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Popular Medical Specialties */}
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-sm font-semibold uppercase tracking-wider text-primary-600">
              Departments
            </p>
            <h2 className="mt-1 text-3xl font-bold text-slate-900">Popular Medical Specialties</h2>
          </div>
          <Link to="/specialties" className="inline-flex items-center gap-1.5 text-sm font-semibold text-primary-600 hover:text-primary-700">
            View all specialties <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {specialties.slice(0, 8).map((spec) => (
            <Link
              key={spec.id}
              to={`/doctors?specialty=${spec.slug}`}
              className="card group flex items-start gap-4 transition hover:-translate-y-0.5 hover:border-primary-200 hover:shadow-md"
            >
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-primary-50 text-primary-600 transition group-hover:bg-primary-600 group-hover:text-white">
                <SpecialtyIcon name={spec.icon} className="h-6 w-6" />
              </div>
              <div>
                <h3 className="font-bold text-slate-900 group-hover:text-primary-700">
                  {spec.name}
                </h3>
                <p className="mt-0.5 text-xs text-slate-500">
                  {spec.doctor_count || 0} {Number(spec.doctor_count) === 1 ? 'Doctor' : 'Doctors'}
                </p>
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* Featured Doctors */}
      <section className="bg-white py-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="text-sm font-semibold uppercase tracking-wider text-health-600">
                Expert Physicians
              </p>
              <h2 className="mt-1 text-3xl font-bold text-slate-900">Featured Doctors</h2>
            </div>
            <Link to="/doctors" className="inline-flex items-center gap-1.5 text-sm font-semibold text-primary-600 hover:text-primary-700">
              Browse all doctors <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
          <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {featuredDoctors.map((doc) => (
              <DoctorCard key={doc.id} doctor={doc} />
            ))}
          </div>
        </div>
      </section>

      {/* How It Works */}
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="text-center">
          <p className="text-sm font-semibold uppercase tracking-wider text-primary-600">
            Simple Process
          </p>
          <h2 className="mt-1 text-3xl font-bold text-slate-900">How It Works</h2>
        </div>
        <div className="mt-10 grid gap-6 md:grid-cols-3">
          {[
            {
              step: '01',
              title: 'Choose Specialty & Doctor',
              desc: 'Filter by medical department, read verified patient reviews, and view consultation details.',
            },
            {
              step: '02',
              title: 'Select Available Slot',
              desc: 'Pick a convenient date and time directly from the doctor’s live availability calendar.',
            },
            {
              step: '03',
              title: 'Confirm & Manage Online',
              desc: 'Receive instant confirmation, email notifications, and reschedule anytime from your dashboard.',
            },
          ].map((item) => (
            <div key={item.step} className="card relative">
              <span className="inline-block rounded-xl bg-primary-50 px-3 py-1 text-xs font-extrabold text-primary-600">
                STEP {item.step}
              </span>
              <h3 className="mt-4 text-lg font-bold text-slate-900">{item.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">{item.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Why Choose Us */}
      <section className="bg-gradient-to-br from-primary-50 to-health-50 py-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="text-center">
            <h2 className="text-3xl font-bold text-slate-900">Why Choose MediCare?</h2>
            <p className="mx-auto mt-2 max-w-2xl text-sm text-slate-600">
              Built for reliability, privacy, and seamless coordination between patients and care teams.
            </p>
          </div>
          <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {[
              { icon: ShieldCheck, title: 'Confidential & Secure', text: 'Encrypted passwords, role-based access, and protected patient health data.' },
              { icon: Clock, title: 'No Double Booking', text: 'Transactional slot verification guarantees accurate, conflict-free schedules.' },
              { icon: Users, title: 'Verified Specialists', text: 'Every physician profile includes credentials, experience, and real reviews.' },
              { icon: PhoneCall, title: '24/7 Self-Service', text: 'Book, track, reschedule, or cancel appointments from any device.' },
            ].map((item) => (
              <div key={item.title} className="card text-center">
                <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-primary-600 text-white">
                  <item.icon className="h-6 w-6" />
                </div>
                <h3 className="mt-4 font-bold text-slate-900">{item.title}</h3>
                <p className="mt-2 text-sm text-slate-600">{item.text}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Patient Testimonials */}
      {testimonials.length > 0 && (
        <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
          <div className="text-center">
            <p className="text-sm font-semibold uppercase tracking-wider text-health-600">
              Verified Reviews
            </p>
            <h2 className="mt-1 text-3xl font-bold text-slate-900">What Our Patients Say</h2>
          </div>
          <div className="mt-10 grid gap-6 md:grid-cols-3">
            {testimonials.slice(0, 3).map((rev) => (
              <div key={rev.id} className="card flex flex-col justify-between">
                <div>
                  <div className="flex gap-1 text-amber-400">
                    {Array.from({ length: rev.rating }).map((_, idx) => (
                      <Star key={idx} className="h-4 w-4 fill-amber-400" />
                    ))}
                  </div>
                  <p className="mt-3 text-sm leading-relaxed text-slate-700">“{rev.comment}”</p>
                </div>
                <div className="mt-4 border-t border-slate-100 pt-3">
                  <p className="text-sm font-bold text-slate-900">{rev.patient_name}</p>
                  <p className="text-xs text-slate-500">
                    Visited {rev.doctor_name} · {rev.specialty_name}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
};
