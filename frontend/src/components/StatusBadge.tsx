import React from 'react';
import { AppointmentStatus } from '../types';

const STATUS_STYLES: Record<AppointmentStatus, string> = {
  Pending: 'bg-amber-50 text-amber-700 ring-amber-200',
  Confirmed: 'bg-primary-50 text-primary-700 ring-primary-200',
  Completed: 'bg-health-50 text-health-700 ring-health-200',
  Cancelled: 'bg-slate-100 text-slate-600 ring-slate-200',
  Rejected: 'bg-rose-50 text-rose-700 ring-rose-200',
};

export const StatusBadge: React.FC<{ status: AppointmentStatus }> = ({ status }) => {
  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-1 text-xs font-semibold ring-1 ring-inset ${
        STATUS_STYLES[status] || STATUS_STYLES.Pending
      }`}
    >
      {status}
    </span>
  );
};
