import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { api } from '../api/client';
import { Specialty } from '../types';
import { SpecialtyIcon } from '../components/SpecialtyIcon';
import { LoadingSpinner } from '../components/LoadingSpinner';

export const SpecialtiesPage: React.FC = () => {
  const [specialties, setSpecialties] = useState<Specialty[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api
      .get<{ specialties: Specialty[] }>('/specialties')
      .then((res) => setSpecialties(res.specialties))
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <LoadingSpinner label="Loading medical specialties..." />;

  return (
    <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
      <div className="mb-10">
        <p className="text-sm font-semibold uppercase tracking-wider text-primary-600">Departments</p>
        <h1 className="mt-1 text-3xl font-extrabold text-slate-900">Medical Specialties</h1>
        <p className="mt-2 text-sm text-slate-600">
          Explore our comprehensive departments and connect directly with the right specialist.
        </p>
      </div>

      <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {specialties.map((spec) => (
          <div key={spec.id} className="card flex flex-col justify-between transition hover:shadow-md">
            <div>
              <div className="flex items-center justify-between">
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-primary-50 text-primary-600">
                  <SpecialtyIcon name={spec.icon} className="h-6 w-6" />
                </div>
                <span className="rounded-full bg-health-50 px-3 py-1 text-xs font-semibold text-health-700">
                  {spec.doctor_count || 0} Doctors
                </span>
              </div>
              <h2 className="mt-4 text-xl font-bold text-slate-900">{spec.name}</h2>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">
                {spec.description || 'Specialized diagnostics, consultation, and ongoing care.'}
              </p>
            </div>
            <Link
              to={`/doctors?specialty=${spec.slug}`}
              className="mt-6 inline-flex items-center gap-1.5 text-sm font-semibold text-primary-600 hover:text-primary-700"
            >
              View Specialists <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        ))}
      </div>
    </div>
  );
};
