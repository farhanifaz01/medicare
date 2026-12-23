import React from 'react';
import { Link } from 'react-router-dom';
import { Star, MapPin, Award, CalendarCheck } from 'lucide-react';
import { Doctor } from '../types';

function getInitials(name: string) {
  return name
    .replace(/^Dr\.\s*/i, '')
    .split(' ')
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();
}

export const DoctorCard: React.FC<{ doctor: Doctor }> = ({ doctor }) => {
  return (
    <div className="card group flex h-full flex-col justify-between transition hover:-translate-y-0.5 hover:shadow-md">
      <div>
        <div className="flex items-start gap-4">
          <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-primary-600 to-health-500 text-lg font-bold text-white shadow-sm">
            {getInitials(doctor.full_name)}
          </div>
          <div className="min-w-0 flex-1">
            <span className="inline-block rounded-full bg-primary-50 px-2.5 py-0.5 text-xs font-semibold text-primary-700">
              {doctor.specialty_name}
            </span>
            <h3 className="mt-1 truncate text-lg font-bold text-slate-900 group-hover:text-primary-700">
              {doctor.full_name}
            </h3>
            <div className="mt-1 flex items-center gap-1.5 text-sm text-amber-600">
              <Star className="h-4 w-4 fill-amber-400 text-amber-400" />
              <span className="font-semibold text-slate-800">
                {Number(doctor.rating_avg || 5).toFixed(1)}
              </span>
              <span className="text-slate-400">({doctor.review_count || 0} reviews)</span>
            </div>
          </div>
        </div>

        <p className="mt-4 line-clamp-2 text-sm text-slate-600">
          {doctor.bio || 'Dedicated specialist committed to compassionate, evidence-based patient care.'}
        </p>

        <div className="mt-4 space-y-1.5 text-xs text-slate-500">
          <div className="flex items-center gap-2">
            <Award className="h-4 w-4 text-health-600" />
            <span>{doctor.experience_years}+ years experience</span>
          </div>
          {doctor.clinic_location && (
            <div className="flex items-center gap-2">
              <MapPin className="h-4 w-4 text-primary-600" />
              <span className="truncate">{doctor.clinic_location}</span>
            </div>
          )}
        </div>
      </div>

      <div className="mt-5 flex items-center justify-between border-t border-slate-100 pt-4">
        <div>
          <p className="text-xs text-slate-400">Consultation</p>
          <p className="text-base font-bold text-slate-900">${Number(doctor.consultation_fee).toFixed(0)}</p>
        </div>
        <div className="flex gap-2">
          <Link to={`/doctors/${doctor.id}`} className="btn-secondary !px-3.5 !py-2 !text-xs">
            Profile
          </Link>
          <Link to={`/book?doctor=${doctor.id}`} className="btn-primary !px-3.5 !py-2 !text-xs">
            <CalendarCheck className="h-3.5 w-3.5" />
            Book
          </Link>
        </div>
      </div>
    </div>
  );
};
