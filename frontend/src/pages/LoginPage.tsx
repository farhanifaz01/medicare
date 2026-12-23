import React, { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { LogIn, Stethoscope } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';

export const LoginPage: React.FC = () => {
  const { login } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const location = useLocation();
  const from = (location.state as any)?.from;

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const user = await login(email, password);
      showToast(`Welcome back, ${user.full_name}!`, 'success');
      if (from) {
        navigate(from, { replace: true });
      } else if (user.role === 'admin') {
        navigate('/admin-dashboard', { replace: true });
      } else if (user.role === 'doctor') {
        navigate('/doctor-dashboard', { replace: true });
      } else {
        navigate('/patient-dashboard', { replace: true });
      }
    } catch (err: any) {
      showToast(err.message || 'Invalid credentials.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const fillDemo = (demoEmail: string, demoPass: string) => {
    setEmail(demoEmail);
    setPassword(demoPass);
  };

  return (
    <div className="flex min-h-[75vh] items-center justify-center px-4 py-12">
      <div className="w-full max-w-md">
        <div className="card">
          <div className="text-center">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-primary-600 to-health-500 text-white">
              <Stethoscope className="h-6 w-6" />
            </div>
            <h1 className="mt-4 text-2xl font-extrabold text-slate-900">Sign in to MediCare</h1>
            <p className="mt-1 text-sm text-slate-500">Access your patient, doctor, or admin portal</p>
          </div>

          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            <div>
              <label className="label-text">Email Address</label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="input-field"
                placeholder="you@example.com"
              />
            </div>
            <div>
              <label className="label-text">Password</label>
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="input-field"
                placeholder="••••••••"
              />
            </div>
            <button type="submit" disabled={submitting} className="btn-primary w-full !py-3">
              <LogIn className="h-4 w-4" />
              {submitting ? 'Signing in...' : 'Sign In'}
            </button>
          </form>

          <p className="mt-5 text-center text-sm text-slate-600">
            New patient?{' '}
            <Link to="/register" className="font-semibold text-primary-600 hover:underline">
              Create an account
            </Link>
          </p>

          <div className="mt-6 border-t border-slate-100 pt-4">
            <p className="mb-2 text-center text-xs font-semibold uppercase tracking-wider text-slate-400">
              Quick Demo Logins
            </p>
            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => fillDemo('john.doe@example.com', 'Patient123!')}
                className="rounded-lg border border-slate-200 py-1.5 text-xs font-semibold text-slate-700 hover:bg-primary-50"
              >
                Patient
              </button>
              <button
                type="button"
                onClick={() => fillDemo('sarah.johnson@medicare.com', 'Doctor123!')}
                className="rounded-lg border border-slate-200 py-1.5 text-xs font-semibold text-slate-700 hover:bg-health-50"
              >
                Doctor
              </button>
              <button
                type="button"
                onClick={() => fillDemo('admin@medicare.com', 'Admin123!')}
                className="rounded-lg border border-slate-200 py-1.5 text-xs font-semibold text-slate-700 hover:bg-amber-50"
              >
                Admin
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
