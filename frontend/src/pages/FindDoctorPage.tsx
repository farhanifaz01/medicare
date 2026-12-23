import React, { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Search, SlidersHorizontal, ChevronLeft, ChevronRight } from 'lucide-react';
import { api } from '../api/client';
import { Doctor, Specialty } from '../types';
import { DoctorCard } from '../components/DoctorCard';
import { LoadingSpinner } from '../components/LoadingSpinner';

export const FindDoctorPage: React.FC = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const [doctors, setDoctors] = useState<Doctor[]>([]);
  const [specialties, setSpecialties] = useState<Specialty[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState(searchParams.get('search') || '');
  const [specialty, setSpecialty] = useState(searchParams.get('specialty') || '');
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);

  useEffect(() => {
    api.get<{ specialties: Specialty[] }>('/specialties').then((r) => setSpecialties(r.specialties)).catch(() => {});
  }, []);

  useEffect(() => {
    setLoading(true);
    const params = new URLSearchParams();
    if (search.trim()) params.set('search', search.trim());
    if (specialty) params.set('specialty', specialty);
    params.set('page', String(page));
    params.set('limit', '6');

    api
      .get<{ doctors: Doctor[]; pagination: { total: number; total_pages: number } }>(`/doctors?${params.toString()}`)
      .then((res) => {
        setDoctors(res.doctors);
        setTotal(res.pagination.total);
        setTotalPages(res.pagination.total_pages);
      })
      .catch(() => setDoctors([]))
      .finally(() => setLoading(false));
  }, [search, specialty, page]);

  const applyFilter = (nextSearch: string, nextSpec: string) => {
    setSearch(nextSearch);
    setSpecialty(nextSpec);
    setPage(1);
    const p = new URLSearchParams();
    if (nextSearch.trim()) p.set('search', nextSearch.trim());
    if (nextSpec) p.set('specialty', nextSpec);
    setSearchParams(p);
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="mb-8">
        <h1 className="text-3xl font-extrabold text-slate-900">Find a Doctor</h1>
        <p className="mt-1 text-sm text-slate-600">
          Search verified specialists by name, department, or condition.
        </p>
      </div>

      {/* Filters */}
      <div className="card mb-8 grid gap-4 md:grid-cols-[1fr_240px_auto]">
        <div className="relative">
          <Search className="absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => applyFilter(e.target.value, specialty)}
            placeholder="Search by doctor name or specialty..."
            className="input-field pl-10"
          />
        </div>
        <div className="relative">
          <SlidersHorizontal className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
          <select
            value={specialty}
            onChange={(e) => applyFilter(search, e.target.value)}
            className="input-field pl-10"
          >
            <option value="">All Specialties</option>
            {specialties.map((s) => (
              <option key={s.id} value={s.slug}>
                {s.name}
              </option>
            ))}
          </select>
        </div>
        {(search || specialty) && (
          <button onClick={() => applyFilter('', '')} className="btn-secondary">
            Clear Filters
          </button>
        )}
      </div>

      <p className="mb-4 text-xs font-medium text-slate-500">
        Showing {doctors.length} of {total} doctors
      </p>

      {loading ? (
        <LoadingSpinner label="Finding matching doctors..." />
      ) : doctors.length === 0 ? (
        <div className="card py-16 text-center">
          <p className="text-lg font-bold text-slate-800">No doctors matched your search</p>
          <p className="mt-1 text-sm text-slate-500">Try clearing your filters or selecting another specialty.</p>
          <button onClick={() => applyFilter('', '')} className="btn-primary mt-5">
            Show All Doctors
          </button>
        </div>
      ) : (
        <>
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {doctors.map((doc) => (
              <DoctorCard key={doc.id} doctor={doc} />
            ))}
          </div>

          {totalPages > 1 && (
            <div className="mt-8 flex items-center justify-center gap-3">
              <button
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                disabled={page === 1}
                className="btn-secondary !px-3 !py-2"
              >
                <ChevronLeft className="h-4 w-4" /> Prev
              </button>
              <span className="text-sm font-medium text-slate-600">
                Page {page} of {totalPages}
              </span>
              <button
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                disabled={page === totalPages}
                className="btn-secondary !px-3 !py-2"
              >
                Next <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
};
