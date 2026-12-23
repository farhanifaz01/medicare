import React from 'react';
import { Link } from 'react-router-dom';
import { Home } from 'lucide-react';

export const NotFoundPage: React.FC = () => (
  <div className="flex min-h-[60vh] flex-col items-center justify-center px-4 text-center">
    <p className="text-7xl font-extrabold text-primary-600">404</p>
    <h1 className="mt-4 text-2xl font-bold text-slate-900">Page Not Found</h1>
    <p className="mt-2 max-w-md text-sm text-slate-600">
      Sorry, the page you are looking for doesn’t exist or has been moved.
    </p>
    <Link to="/" className="btn-primary mt-6">
      <Home className="h-4 w-4" /> Back to Home
    </Link>
  </div>
);
