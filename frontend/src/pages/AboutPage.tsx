import React from 'react';
import { Link } from 'react-router-dom';
import { ShieldCheck, HeartHandshake, Award, Clock } from 'lucide-react';

export const AboutPage: React.FC = () => (
  <div className="mx-auto max-w-5xl px-4 py-14 sm:px-6 lg:px-8">
    <div className="text-center">
      <p className="text-sm font-semibold uppercase tracking-wider text-primary-600">About MediCare</p>
      <h1 className="mt-2 text-4xl font-extrabold text-slate-900">
        Making Quality Healthcare Accessible & Effortless
      </h1>
      <p className="mx-auto mt-4 max-w-2xl text-base text-slate-600">
        MediCare connects patients with board-certified doctors through a modern, secure, and transparent digital appointment platform.
      </p>
    </div>

    <div className="mt-12 grid gap-6 sm:grid-cols-2">
      {[
        { icon: HeartHandshake, title: 'Patient-First Care', text: 'Every workflow—from discovery to post-visit feedback—is designed for clarity, comfort, and speed.' },
        { icon: ShieldCheck, title: 'Privacy & Security', text: 'Strict role-based access control ensures confidential patient information is only visible to authorized care providers.' },
        { icon: Award, title: 'Board-Certified Network', text: 'We partner with experienced physicians across cardiology, neurology, pediatrics, dermatology, orthopedics, and primary care.' },
        { icon: Clock, title: 'Real-Time Scheduling', text: 'Instant slot synchronization prevents double booking and updates availability automatically when plans change.' },
      ].map((item) => (
        <div key={item.title} className="card">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-primary-50 text-primary-600">
            <item.icon className="h-6 w-6" />
          </div>
          <h3 className="mt-4 text-lg font-bold text-slate-900">{item.title}</h3>
          <p className="mt-2 text-sm leading-relaxed text-slate-600">{item.text}</p>
        </div>
      ))}
    </div>

    <div className="mt-12 rounded-3xl bg-gradient-to-r from-primary-700 to-teal-700 p-8 text-center text-white">
      <h2 className="text-2xl font-bold">Ready to schedule your visit?</h2>
      <p className="mt-2 text-sm text-primary-100">Find the right specialist and confirm your appointment online.</p>
      <Link to="/doctors" className="mt-5 inline-flex rounded-xl bg-white px-6 py-2.5 text-sm font-bold text-primary-700 shadow hover:bg-primary-50">
        Find a Doctor
      </Link>
    </div>
  </div>
);
