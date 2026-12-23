import React, { useEffect, useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import {
  Stethoscope,
  Menu,
  X,
  Bell,
  LogOut,
  LayoutDashboard,
  Calendar,
  Phone,
  Mail,
  MapPin,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { api } from '../api/client';
import { NotificationItem } from '../types';

export const Layout: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);

  const dashboardPath = user
    ? user.role === 'admin'
      ? '/admin-dashboard'
      : user.role === 'doctor'
      ? '/doctor-dashboard'
      : '/patient-dashboard'
    : '/login';

  useEffect(() => {
    if (!user) {
      setNotifications([]);
      setUnreadCount(0);
      return;
    }
    api
      .get<{ notifications: NotificationItem[]; unread_count: number }>('/notifications')
      .then((res) => {
        setNotifications(res.notifications);
        setUnreadCount(res.unread_count);
      })
      .catch(() => {});
  }, [user]);

  const markAllRead = async () => {
    try {
      await api.patch('/notifications/read-all');
      setNotifications((prev) => prev.map((n) => ({ ...n, is_read: 1 })));
      setUnreadCount(0);
    } catch {}
  };

  const handleLogout = () => {
    logout();
    navigate('/');
    setMobileOpen(false);
  };

  const navLinkClass = ({ isActive }: { isActive: boolean }) =>
    `text-sm font-medium transition ${
      isActive ? 'text-primary-600' : 'text-slate-600 hover:text-primary-600'
    }`;

  return (
    <div className="flex min-h-screen flex-col bg-slate-50">
      <header className="sticky top-0 z-40 border-b border-slate-200/80 bg-white/95 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <Link to="/" className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-primary-600 to-health-500 text-white shadow-sm">
              <Stethoscope className="h-5 w-5" />
            </div>
            <span className="text-lg font-extrabold tracking-tight text-slate-900">
              Medi<span className="text-primary-600">Care</span>
            </span>
          </Link>

          <nav className="hidden items-center gap-6 md:flex">
            <NavLink to="/" className={navLinkClass} end>
              Home
            </NavLink>
            <NavLink to="/doctors" className={navLinkClass}>
              Find a Doctor
            </NavLink>
            <NavLink to="/specialties" className={navLinkClass}>
              Specialties
            </NavLink>
            <NavLink to="/about" className={navLinkClass}>
              About
            </NavLink>
            <NavLink to="/contact" className={navLinkClass}>
              Contact
            </NavLink>
          </nav>

          <div className="hidden items-center gap-3 md:flex">
            {user ? (
              <>
                <div className="relative">
                  <button
                    onClick={() => setNotifOpen((v) => !v)}
                    className="relative rounded-xl border border-slate-200 p-2 text-slate-600 hover:bg-slate-50"
                    aria-label="Notifications"
                  >
                    <Bell className="h-4 w-4" />
                    {unreadCount > 0 && (
                      <span className="absolute -right-1 -top-1 flex h-4 w-4 items-center justify-center rounded-full bg-rose-500 text-[10px] font-bold text-white">
                        {unreadCount > 9 ? '9+' : unreadCount}
                      </span>
                    )}
                  </button>
                  {notifOpen && (
                    <div className="absolute right-0 mt-2 w-80 rounded-2xl border border-slate-200 bg-white p-3 shadow-xl">
                      <div className="mb-2 flex items-center justify-between px-1">
                        <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
                          Notifications
                        </span>
                        {unreadCount > 0 && (
                          <button
                            onClick={markAllRead}
                            className="text-xs font-semibold text-primary-600 hover:underline"
                          >
                            Mark all read
                          </button>
                        )}
                      </div>
                      <div className="max-h-72 space-y-2 overflow-y-auto">
                        {notifications.length === 0 ? (
                          <p className="py-4 text-center text-xs text-slate-400">
                            No notifications yet.
                          </p>
                        ) : (
                          notifications.map((n) => (
                            <div
                              key={n.id}
                              className={`rounded-xl p-2.5 text-xs ${
                                n.is_read ? 'bg-slate-50 text-slate-600' : 'bg-primary-50/70 text-slate-800'
                              }`}
                            >
                              <p className="font-semibold">{n.title}</p>
                              <p className="mt-0.5 leading-relaxed">{n.message}</p>
                            </div>
                          ))
                        )}
                      </div>
                    </div>
                  )}
                </div>

                {user.role === 'patient' && (
                  <Link to="/my-appointments" className="btn-secondary !px-3.5 !py-2 !text-xs">
                    <Calendar className="h-3.5 w-3.5" />
                    My Appointments
                  </Link>
                )}

                <Link to={dashboardPath} className="btn-primary !px-3.5 !py-2 !text-xs">
                  <LayoutDashboard className="h-3.5 w-3.5" />
                  Dashboard
                </Link>

                <button
                  onClick={handleLogout}
                  className="rounded-xl border border-slate-200 p-2 text-slate-600 hover:bg-rose-50 hover:text-rose-600"
                  title="Log out"
                >
                  <LogOut className="h-4 w-4" />
                </button>
              </>
            ) : (
              <>
                <Link to="/login" className="btn-secondary !px-4 !py-2">
                  Login
                </Link>
                <Link to="/register" className="btn-primary !px-4 !py-2">
                  Sign Up
                </Link>
              </>
            )}
          </div>

          <button
            onClick={() => setMobileOpen((v) => !v)}
            className="rounded-xl p-2 text-slate-600 hover:bg-slate-100 md:hidden"
            aria-label="Toggle Menu"
          >
            {mobileOpen ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
          </button>
        </div>

        {mobileOpen && (
          <div className="border-t border-slate-200 bg-white px-4 py-4 md:hidden">
            <div className="flex flex-col gap-3">
              <Link to="/" onClick={() => setMobileOpen(false)} className="text-sm font-medium text-slate-700">Home</Link>
              <Link to="/doctors" onClick={() => setMobileOpen(false)} className="text-sm font-medium text-slate-700">Find a Doctor</Link>
              <Link to="/specialties" onClick={() => setMobileOpen(false)} className="text-sm font-medium text-slate-700">Specialties</Link>
              <Link to="/about" onClick={() => setMobileOpen(false)} className="text-sm font-medium text-slate-700">About</Link>
              <Link to="/contact" onClick={() => setMobileOpen(false)} className="text-sm font-medium text-slate-700">Contact</Link>
              <hr className="border-slate-100" />
              {user ? (
                <>
                  {user.role === 'patient' && (
                    <Link to="/my-appointments" onClick={() => setMobileOpen(false)} className="btn-secondary w-full">
                      My Appointments
                    </Link>
                  )}
                  <Link to={dashboardPath} onClick={() => setMobileOpen(false)} className="btn-primary w-full">
                    Dashboard ({user.role})
                  </Link>
                  <button onClick={handleLogout} className="btn-danger w-full">
                    Log Out
                  </button>
                </>
              ) : (
                <>
                  <Link to="/login" onClick={() => setMobileOpen(false)} className="btn-secondary w-full">
                    Login
                  </Link>
                  <Link to="/register" onClick={() => setMobileOpen(false)} className="btn-primary w-full">
                    Patient Registration
                  </Link>
                </>
              )}
            </div>
          </div>
        )}
      </header>

      <main className="flex-1">{children}</main>

      <footer className="border-t border-slate-200 bg-slate-900 text-slate-300">
        <div className="mx-auto grid max-w-7xl gap-8 px-4 py-12 sm:grid-cols-2 sm:px-6 lg:grid-cols-4 lg:px-8">
          <div>
            <div className="flex items-center gap-2.5 text-white">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-primary-500 to-health-500">
                <Stethoscope className="h-4 w-4" />
              </div>
              <span className="text-lg font-extrabold">MediCare</span>
            </div>
            <p className="mt-3 text-sm leading-relaxed text-slate-400">
              Modern healthcare made simple. Find verified specialists, check real-time availability, and book appointments in seconds.
            </p>
          </div>
          <div>
            <h4 className="mb-3 text-sm font-semibold text-white">Platform</h4>
            <ul className="space-y-2 text-sm">
              <li><Link to="/doctors" className="hover:text-white">Find a Doctor</Link></li>
              <li><Link to="/specialties" className="hover:text-white">Medical Specialties</Link></li>
              <li><Link to="/book" className="hover:text-white">Book Appointment</Link></li>
              <li><Link to="/about" className="hover:text-white">About Us</Link></li>
            </ul>
          </div>
          <div>
            <h4 className="mb-3 text-sm font-semibold text-white">Patient Support</h4>
            <ul className="space-y-2 text-sm">
              <li><Link to="/register" className="hover:text-white">Create Account</Link></li>
              <li><Link to="/login" className="hover:text-white">Portal Login</Link></li>
              <li><Link to="/my-appointments" className="hover:text-white">Manage Bookings</Link></li>
              <li><Link to="/contact" className="hover:text-white">Contact Us</Link></li>
            </ul>
          </div>
          <div>
            <h4 className="mb-3 text-sm font-semibold text-white">Contact Info</h4>
            <ul className="space-y-2.5 text-sm text-slate-400">
              <li className="flex items-center gap-2"><Phone className="h-4 w-4 text-health-500" /> +1 (800) 555-CARE</li>
              <li className="flex items-center gap-2"><Mail className="h-4 w-4 text-primary-400" /> support@medicare-health.org</li>
              <li className="flex items-center gap-2"><MapPin className="h-4 w-4 text-primary-400" /> 450 Medical Plaza, Suite 100</li>
            </ul>
          </div>
        </div>
        <div className="border-t border-slate-800 py-4 text-center text-xs text-slate-500">
          © {new Date().getFullYear()} MediCare Health Systems. All rights reserved.
        </div>
      </footer>
    </div>
  );
};
