const bcrypt = require('bcryptjs');
const { queryOne, run } = require('../config/db');
const { generateBookingReference } = require('./slots');

function formatOffsetDate(daysOffset) {
  const d = new Date();
  d.setDate(d.getDate() + daysOffset);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function nextWeekdayOffset(startOffset = 1) {
  let offset = startOffset;
  while (true) {
    const d = new Date();
    d.setDate(d.getDate() + offset);
    const dow = d.getDay();
    if (dow >= 1 && dow <= 5) return offset;
    offset += 1;
  }
}

async function seedIfEmpty() {
  const existing = await queryOne('SELECT COUNT(*) AS cnt FROM users');
  if (existing && Number(existing.cnt) > 0) {
    return;
  }

  console.log('[SEED] Database is empty. Seeding realistic demo data...');

  const specialties = [
    ['Cardiology', 'cardiology', 'Comprehensive heart care, diagnostics, arrhythmia management, and preventive cardiovascular medicine.', 'HeartPulse', 1],
    ['Neurology', 'neurology', 'Diagnosis and treatment of brain, spine, migraine, epilepsy, and nervous system disorders.', 'Brain', 1],
    ['Pediatrics', 'pediatrics', 'Dedicated healthcare for infants, children, and adolescents including wellness checks and immunizations.', 'Baby', 1],
    ['Dermatology', 'dermatology', 'Medical and cosmetic care for skin, hair, and nail conditions including eczema, acne, and screenings.', 'Sparkles', 1],
    ['Orthopedics', 'orthopedics', 'Specialized care for bones, joints, sports injuries, fractures, and mobility restoration.', 'Bone', 1],
    ['General Medicine', 'general-medicine', 'Primary care consultations, annual physicals, chronic disease management, and preventive health.', 'Stethoscope', 1],
    ['Ophthalmology', 'ophthalmology', 'Complete eye examinations, vision correction, cataract evaluation, and retinal care.', 'Eye', 0],
    ['Dentistry', 'dentistry', 'Preventive dental care, restorations, orthodontics, and oral health consultations.', 'Smile', 0],
  ];

  const specialtyIds = {};
  for (const [name, slug, description, icon, isFeatured] of specialties) {
    const res = await run(
      'INSERT INTO specialties (name, slug, description, icon, is_featured) VALUES (?, ?, ?, ?, ?)',
      [name, slug, description, icon, isFeatured]
    );
    specialtyIds[slug] = res.insertId;
  }

  const adminHash = await bcrypt.hash('Admin123!', 10);
  const doctorHash = await bcrypt.hash('Doctor123!', 10);
  const patientHash = await bcrypt.hash('Patient123!', 10);

  // Admin
  const adminRes = await run(
    'INSERT INTO users (full_name, email, password_hash, role, phone) VALUES (?, ?, ?, ?, ?)',
    ['Dr. Eleanor Vance (Admin)', 'admin@medicare.com', adminHash, 'admin', '+1-555-0100']
  );

  // Doctors
  const doctorsData = [
    {
      name: 'Dr. Sarah Johnson',
      email: 'sarah.johnson@medicare.com',
      phone: '+1-555-0101',
      specialty: 'cardiology',
      license: 'MD-CARD-40821',
      bio: 'Board-certified cardiologist specializing in preventive heart health, echocardiography, and hypertension management with over 14 years of clinical excellence.',
      experience: 14,
      fee: 150,
      education: 'MD, Johns Hopkins University',
      location: 'Heart & Vascular Wing, Suite 302',
      languages: 'English, French',
      featured: 1,
      days: [1, 2, 3, 4, 5],
      start: '09:00',
      end: '17:00',
    },
    {
      name: 'Dr. Michael Chen',
      email: 'michael.chen@medicare.com',
      phone: '+1-555-0102',
      specialty: 'neurology',
      license: 'MD-NEUR-51204',
      bio: 'Experienced neurologist focused on headache disorders, neuro-rehabilitation, sleep medicine, and movement disorders using evidence-based therapies.',
      experience: 11,
      fee: 165,
      education: 'MD, Harvard Medical School',
      location: 'Neuroscience Center, Suite 410',
      languages: 'English, Mandarin',
      featured: 1,
      days: [1, 2, 3, 4, 5],
      start: '10:00',
      end: '17:00',
    },
    {
      name: 'Dr. Emily Rodriguez',
      email: 'emily.rodriguez@medicare.com',
      phone: '+1-555-0103',
      specialty: 'pediatrics',
      license: 'MD-PEDI-39015',
      bio: 'Compassionate pediatrician dedicated to family-centered care from newborns through young adults, including developmental guidance and preventive care.',
      experience: 9,
      fee: 110,
      education: 'MD, Stanford University',
      location: 'Family Health Pavilion, Suite 108',
      languages: 'English, Spanish',
      featured: 1,
      days: [1, 2, 3, 4, 5],
      start: '08:30',
      end: '16:30',
    },
    {
      name: 'Dr. David Patel',
      email: 'david.patel@medicare.com',
      phone: '+1-555-0104',
      specialty: 'dermatology',
      license: 'MD-DERM-66219',
      bio: 'Clinical dermatologist treating eczema, psoriasis, acne, and early skin cancer detection with personalized treatment protocols.',
      experience: 12,
      fee: 130,
      education: 'MD, Columbia University',
      location: 'Medical Plaza, Suite 215',
      languages: 'English, Hindi',
      featured: 1,
      days: [1, 2, 3, 4, 5],
      start: '09:00',
      end: '16:00',
    },
    {
      name: 'Dr. Olivia Martinez',
      email: 'olivia.martinez@medicare.com',
      phone: '+1-555-0105',
      specialty: 'orthopedics',
      license: 'MD-ORTH-78412',
      bio: 'Orthopedic surgeon and sports medicine specialist helping patients recover mobility after joint injuries, fractures, and chronic pain.',
      experience: 15,
      fee: 175,
      education: 'MD, Yale School of Medicine',
      location: 'Sports & Bone Center, Suite 501',
      languages: 'English, Spanish',
      featured: 0,
      days: [1, 3, 5],
      start: '09:00',
      end: '17:00',
    },
    {
      name: 'Dr. James Wilson',
      email: 'james.wilson@medicare.com',
      phone: '+1-555-0106',
      specialty: 'general-medicine',
      license: 'MD-GENM-22981',
      bio: 'Trusted primary care physician providing thorough physical exams, preventive screenings, and holistic long-term wellness management.',
      experience: 18,
      fee: 95,
      education: 'MD, University of Pennsylvania',
      location: 'Primary Care Clinic, Suite 101',
      languages: 'English',
      featured: 1,
      days: [1, 2, 3, 4, 5, 6],
      start: '08:00',
      end: '16:00',
    },
  ];

  const doctorIds = [];
  for (const doc of doctorsData) {
    const userRes = await run(
      'INSERT INTO users (full_name, email, password_hash, role, phone) VALUES (?, ?, ?, ?, ?)',
      [doc.name, doc.email, doctorHash, 'doctor', doc.phone]
    );
    const docRes = await run(
      `INSERT INTO doctors
        (user_id, specialty_id, license_number, bio, experience_years, consultation_fee, education, clinic_location, languages, rating_avg, review_count, is_featured)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        userRes.insertId,
        specialtyIds[doc.specialty],
        doc.license,
        doc.bio,
        doc.experience,
        doc.fee,
        doc.education,
        doc.location,
        doc.languages,
        4.9,
        1,
        doc.featured,
      ]
    );
    doctorIds.push({ id: docRes.insertId, userId: userRes.insertId, name: doc.name });

    for (const day of doc.days) {
      await run(
        'INSERT INTO doctor_schedules (doctor_id, day_of_week, start_time, end_time, slot_duration_minutes, is_available) VALUES (?, ?, ?, ?, ?, ?)',
        [docRes.insertId, day, doc.start, doc.end, 30, 1]
      );
    }
  }

  // Patients
  const patientsData = [
    ['John Doe', 'john.doe@example.com', '+1-555-0201', '1992-05-14', 'male', '742 Evergreen Terrace, Springfield', 'O+', '+1-555-0299'],
    ['Maria Garcia', 'maria.garcia@example.com', '+1-555-0202', '1988-11-03', 'female', '214 Oakwood Ave, Metropolis', 'A+', '+1-555-0288'],
    ['Robert Kim', 'robert.kim@example.com', '+1-555-0203', '1979-03-22', 'male', '88 Harbor Blvd, Bayview', 'B+', '+1-555-0277'],
  ];

  const patientIds = [];
  for (const [name, email, phone, dob, gender, address, blood, emergency] of patientsData) {
    const userRes = await run(
      'INSERT INTO users (full_name, email, password_hash, role, phone) VALUES (?, ?, ?, ?, ?)',
      [name, email, patientHash, 'patient', phone]
    );
    const patRes = await run(
      'INSERT INTO patients (user_id, date_of_birth, gender, address, blood_group, emergency_contact) VALUES (?, ?, ?, ?, ?, ?)',
      [userRes.insertId, dob, gender, address, blood, emergency]
    );
    patientIds.push({ id: patRes.insertId, userId: userRes.insertId, name });
  }

  // Sample appointments across statuses (past completed, upcoming confirmed, pending, cancelled)
  const w1 = formatOffsetDate(nextWeekdayOffset(1));
  const w2 = formatOffsetDate(nextWeekdayOffset(3));
  const w3 = formatOffsetDate(nextWeekdayOffset(5));
  const p1 = formatOffsetDate(-12);
  const p2 = formatOffsetDate(-6);
  const p3 = formatOffsetDate(-20);

  const sampleAppointments = [
    [patientIds[0].id, doctorIds[0].id, w1, '10:00', '10:30', 'Confirmed', 'Annual heart health checkup and blood pressure review', null],
    [patientIds[0].id, doctorIds[1].id, w2, '14:00', '14:30', 'Pending', 'Recurring tension headaches over the past two weeks', null],
    [patientIds[0].id, doctorIds[3].id, p1, '11:00', '11:30', 'Completed', 'Skin rash evaluation and allergy screening', 'Prescribed mild topical hydrocortisone cream. Follow up if persistent.'],
    [patientIds[1].id, doctorIds[2].id, w1, '09:30', '10:00', 'Pending', 'Child annual wellness visit and immunization schedule', null],
    [patientIds[1].id, doctorIds[0].id, p2, '13:00', '13:30', 'Completed', 'Follow-up on cholesterol lab panel', 'LDL improved significantly. Maintain diet and exercise.'],
    [patientIds[2].id, doctorIds[5].id, w3, '11:00', '11:30', 'Confirmed', 'Comprehensive physical examination', null],
    [patientIds[2].id, doctorIds[4].id, p3, '10:00', '10:30', 'Cancelled', 'Mild knee pain after running', null],
  ];

  const seededAppointmentIds = [];
  for (const [patId, docId, date, start, end, status, reason, docNotes] of sampleAppointments) {
    const res = await run(
      `INSERT INTO appointments
        (patient_id, doctor_id, appointment_date, start_time, end_time, status, reason_for_visit, doctor_notes, booking_reference)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [patId, docId, date, start, end, status, reason, docNotes, generateBookingReference()]
    );
    seededAppointmentIds.push(res.insertId);
  }

  // Reviews
  const reviewsData = [
    [doctorIds[0].id, patientIds[1].id, seededAppointmentIds[4], 5, 'Dr. Johnson explained my test results clearly and gave me a realistic, reassuring wellness plan.'],
    [doctorIds[0].id, patientIds[0].id, null, 5, 'Warm, thorough, and always on time. Highly recommend her cardiology practice.'],
    [doctorIds[1].id, patientIds[0].id, null, 5, 'Dr. Chen finally helped pinpoint the triggers behind my migraines. Truly attentive care.'],
    [doctorIds[2].id, patientIds[1].id, null, 5, 'My kids actually look forward to checkups with Dr. Rodriguez!'],
    [doctorIds[3].id, patientIds[0].id, seededAppointmentIds[2], 5, 'Fast diagnosis and clear skincare instructions. Great experience from start to finish.'],
    [doctorIds[4].id, patientIds[2].id, null, 5, 'Very knowledgeable about sports injuries and recovery timelines.'],
    [doctorIds[5].id, patientIds[2].id, null, 4, 'Friendly primary care physician who takes time to listen carefully.'],
  ];

  for (const [docId, patId, apptId, rating, comment] of reviewsData) {
    await run(
      'INSERT INTO reviews (doctor_id, patient_id, appointment_id, rating, comment) VALUES (?, ?, ?, ?, ?)',
      [docId, patId, apptId, rating, comment]
    );
  }

  // Recalculate rating_avg & review_count for accuracy
  for (const doc of doctorIds) {
    const stats = await queryOne(
      'SELECT COALESCE(ROUND(AVG(rating), 2), 5.0) AS avg_rating, COUNT(*) AS cnt FROM reviews WHERE doctor_id = ?',
      [doc.id]
    );
    await run('UPDATE doctors SET rating_avg = ?, review_count = ? WHERE id = ?', [
      stats.avg_rating,
      stats.cnt,
      doc.id,
    ]);
  }

  // Initial notifications
  await run(
    'INSERT INTO notifications (user_id, title, message, type, channel) VALUES (?, ?, ?, ?, ?)',
    [
      patientIds[0].userId,
      'Appointment Confirmed',
      `Your cardiology appointment with Dr. Sarah Johnson on ${w1} at 10:00 is confirmed.`,
      'booking',
      'email_mock',
    ]
  );
  await run(
    'INSERT INTO notifications (user_id, title, message, type, channel) VALUES (?, ?, ?, ?, ?)',
    [
      doctorIds[0].userId,
      'Upcoming Patient Visit',
      `Reminder: You have a confirmed appointment with John Doe on ${w1} at 10:00.`,
      'reminder',
      'in_app',
    ]
  );
  await run(
    'INSERT INTO notifications (user_id, title, message, type, channel) VALUES (?, ?, ?, ?, ?)',
    [
      adminRes.insertId,
      'Platform Ready',
      'MediCare database initialized with sample specialties, doctors, patients, and schedules.',
      'system',
      'in_app',
    ]
  );

  console.log('[SEED] Completed seeding sample data successfully.');
}

module.exports = { seedIfEmpty };
