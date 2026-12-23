import React, { useState } from 'react';
import { Mail, MapPin, Phone, Send, Clock } from 'lucide-react';
import { api } from '../api/client';
import { useToast } from '../context/ToastContext';

export const ContactPage: React.FC = () => {
  const { showToast } = useToast();
  const [form, setForm] = useState({ full_name: '', email: '', subject: '', message: '' });
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await api.post<{ message: string }>('/contact', form);
      showToast(res.message, 'success');
      setForm({ full_name: '', email: '', subject: '', message: '' });
    } catch (err: any) {
      showToast(err.message || 'Failed to send message.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 lg:px-8">
      <div className="mb-10 text-center">
        <p className="text-sm font-semibold uppercase tracking-wider text-primary-600">Support</p>
        <h1 className="mt-1 text-3xl font-extrabold text-slate-900">Contact Us</h1>
        <p className="mt-2 text-sm text-slate-600">
          Have questions about booking, doctors, or clinic hours? Send us a message.
        </p>
      </div>

      <div className="grid gap-8 lg:grid-cols-3">
        <div className="space-y-4">
          {[
            { icon: Phone, title: 'Phone Support', detail: '+1 (800) 555-CARE' },
            { icon: Mail, title: 'Email Address', detail: 'support@medicare-health.org' },
            { icon: MapPin, title: 'Main Clinic', detail: '450 Medical Plaza, Suite 100' },
            { icon: Clock, title: 'Support Hours', detail: 'Mon – Sat, 8:00 AM – 8:00 PM' },
          ].map((item) => (
            <div key={item.title} className="card flex items-center gap-4">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-primary-50 text-primary-600">
                <item.icon className="h-5 w-5" />
              </div>
              <div>
                <p className="text-xs font-medium text-slate-500">{item.title}</p>
                <p className="text-sm font-bold text-slate-900">{item.detail}</p>
              </div>
            </div>
          ))}
        </div>

        <form onSubmit={handleSubmit} className="card space-y-4 lg:col-span-2">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="label-text">Full Name</label>
              <input
                type="text"
                required
                value={form.full_name}
                onChange={(e) => setForm({ ...form, full_name: e.target.value })}
                className="input-field"
                placeholder="Jane Doe"
              />
            </div>
            <div>
              <label className="label-text">Email Address</label>
              <input
                type="email"
                required
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                className="input-field"
                placeholder="jane@example.com"
              />
            </div>
          </div>
          <div>
            <label className="label-text">Subject</label>
            <input
              type="text"
              required
              value={form.subject}
              onChange={(e) => setForm({ ...form, subject: e.target.value })}
              className="input-field"
              placeholder="Appointment inquiry"
            />
          </div>
          <div>
            <label className="label-text">Message</label>
            <textarea
              required
              rows={5}
              value={form.message}
              onChange={(e) => setForm({ ...form, message: e.target.value })}
              className="input-field"
              placeholder="Tell us how we can help..."
            />
          </div>
          <button type="submit" disabled={submitting} className="btn-primary">
            <Send className="h-4 w-4" />
            {submitting ? 'Sending...' : 'Send Message'}
          </button>
        </form>
      </div>
    </div>
  );
};
