-- ============================================================================
-- MediCare Sample Seed Data (MySQL 8.0+)
-- Demo Account Passwords (bcrypt hashed):
--   Admin:   admin@medicare.com   / Admin123!
--   Doctor:  sarah.johnson@medicare.com / Doctor123!
--   Patient: john.doe@example.com / Patient123!
-- NOTE: For instant SQLite mode, backend/src/utils/seedSqlite.js generates
-- live bcrypt hashes automatically with these exact same credentials.
-- ============================================================================

USE medicare_db;

INSERT INTO specialties (name, slug, description, icon, is_featured) VALUES
  ('Cardiology', 'cardiology', 'Comprehensive heart care, diagnostics, arrhythmia management, and preventive cardiovascular medicine.', 'HeartPulse', 1),
  ('Neurology', 'neurology', 'Diagnosis and treatment of brain, spine, migraine, epilepsy, and nervous system disorders.', 'Brain', 1),
  ('Pediatrics', 'pediatrics', 'Dedicated healthcare for infants, children, and adolescents including wellness checks and immunizations.', 'Baby', 1),
  ('Dermatology', 'dermatology', 'Medical and cosmetic care for skin, hair, and nail conditions including eczema, acne, and screenings.', 'Sparkles', 1),
  ('Orthopedics', 'orthopedics', 'Specialized care for bones, joints, sports injuries, fractures, and mobility restoration.', 'Bone', 1),
  ('General Medicine', 'general-medicine', 'Primary care consultations, annual physicals, chronic disease management, and preventive health.', 'Stethoscope', 1),
  ('Ophthalmology', 'ophthalmology', 'Complete eye examinations, vision correction, cataract evaluation, and retinal care.', 'Eye', 0),
  ('Dentistry', 'dentistry', 'Preventive dental care, restorations, orthodontics, and oral health consultations.', 'Smile', 0);

-- Sample users. Passwords: admin Admin123!, doctors Doctor123!, patients Patient123! (bcrypt, cost 10)
INSERT INTO users (full_name, email, password_hash, role, phone, avatar_url) VALUES
  ('System Administrator', 'admin@medicare.com', '$2a$10$rrbkgVK5aDeJMtozmHXiAuCWjpSlysKQRl/rgmJtRW4Swkw5/CYPq', 'admin', '+1-555-0100', NULL),
  ('Dr. Sarah Johnson', 'sarah.johnson@medicare.com', '$2a$10$uzGMI3MrinfH0V9q6A3NtuY3TgTxtnzoZWdSSCZUtMALT3CU78oSe', 'doctor', '+1-555-0101', NULL),
  ('Dr. Michael Chen', 'michael.chen@medicare.com', '$2a$10$uzGMI3MrinfH0V9q6A3NtuY3TgTxtnzoZWdSSCZUtMALT3CU78oSe', 'doctor', '+1-555-0102', NULL),
  ('Dr. Emily Rodriguez', 'emily.rodriguez@medicare.com', '$2a$10$uzGMI3MrinfH0V9q6A3NtuY3TgTxtnzoZWdSSCZUtMALT3CU78oSe', 'doctor', '+1-555-0103', NULL),
  ('Dr. David Patel', 'david.patel@medicare.com', '$2a$10$uzGMI3MrinfH0V9q6A3NtuY3TgTxtnzoZWdSSCZUtMALT3CU78oSe', 'doctor', '+1-555-0104', NULL),
  ('John Doe', 'john.doe@example.com', '$2a$10$0StoQeTR9cZn1rx0k.qMFeulnYxAkXVlSt1E/KIt.vwieUTMZ.RQm', 'patient', '+1-555-0201', NULL),
  ('Maria Garcia', 'maria.garcia@example.com', '$2a$10$0StoQeTR9cZn1rx0k.qMFeulnYxAkXVlSt1E/KIt.vwieUTMZ.RQm', 'patient', '+1-555-0202', NULL);

INSERT INTO doctors (user_id, specialty_id, license_number, bio, experience_years, consultation_fee, education, clinic_location, languages, rating_avg, review_count, is_featured) VALUES
  (2, 1, 'MD-CARD-40821', 'Board-certified cardiologist specializing in preventive heart health, echocardiography, and hypertension management.', 14, 150.00, 'MD, Johns Hopkins University', 'Heart & Vascular Wing, Suite 302', 'English, French', 4.90, 2, 1),
  (3, 2, 'MD-NEUR-51204', 'Experienced neurologist focused on headache disorders, neuro-rehabilitation, and movement disorders.', 11, 165.00, 'MD, Harvard Medical School', 'Neuroscience Center, Suite 410', 'English, Mandarin', 4.80, 1, 1),
  (4, 3, 'MD-PEDI-39015', 'Compassionate pediatrician dedicated to family-centered care from newborns through young adults.', 9, 110.00, 'MD, Stanford University', 'Family Health Pavilion, Suite 108', 'English, Spanish', 5.00, 1, 1),
  (5, 4, 'MD-DERM-66219', 'Clinical dermatologist treating eczema, psoriasis, acne, and early skin cancer detection.', 12, 130.00, 'MD, Columbia University', 'Medical Plaza, Suite 215', 'English, Hindi', 4.85, 1, 1);

INSERT INTO patients (user_id, date_of_birth, gender, address, blood_group, emergency_contact) VALUES
  (6, '1992-05-14', 'male', '742 Evergreen Terrace, Springfield', 'O+', '+1-555-0299'),
  (7, '1988-11-03', 'female', '214 Oakwood Ave, Metropolis', 'A+', '+1-555-0288');

-- Default Mon-Fri schedules (09:00-17:00, 30 min slots)
INSERT INTO doctor_schedules (doctor_id, day_of_week, start_time, end_time, slot_duration_minutes, is_available) VALUES
  (1, 1, '09:00:00', '17:00:00', 30, 1),
  (1, 2, '09:00:00', '17:00:00', 30, 1),
  (1, 3, '09:00:00', '17:00:00', 30, 1),
  (1, 4, '09:00:00', '17:00:00', 30, 1),
  (1, 5, '09:00:00', '15:00:00', 30, 1),
  (2, 1, '10:00:00', '17:00:00', 30, 1),
  (2, 2, '10:00:00', '17:00:00', 30, 1),
  (2, 3, '10:00:00', '17:00:00', 30, 1),
  (2, 4, '10:00:00', '17:00:00', 30, 1),
  (2, 5, '10:00:00', '16:00:00', 30, 1),
  (3, 1, '08:30:00', '16:30:00', 30, 1),
  (3, 2, '08:30:00', '16:30:00', 30, 1),
  (3, 3, '08:30:00', '16:30:00', 30, 1),
  (3, 4, '08:30:00', '16:30:00', 30, 1),
  (3, 5, '08:30:00', '14:30:00', 30, 1),
  (4, 1, '09:00:00', '16:00:00', 30, 1),
  (4, 2, '09:00:00', '16:00:00', 30, 1),
  (4, 3, '09:00:00', '16:00:00', 30, 1),
  (4, 4, '09:00:00', '16:00:00', 30, 1);

INSERT INTO reviews (doctor_id, patient_id, appointment_id, rating, comment) VALUES
  (1, 1, NULL, 5, 'Dr. Johnson explained my test results clearly and gave me a realistic wellness plan.'),
  (1, 2, NULL, 5, 'Warm, thorough, and always on time. Highly recommend her cardiology practice.'),
  (2, 1, NULL, 5, 'Dr. Chen finally helped pinpoint the triggers behind my migraines.'),
  (3, 2, NULL, 5, 'My kids actually look forward to checkups with Dr. Rodriguez!'),
  (4, 1, NULL, 5, 'Fast diagnosis and clear skin care instructions. Great experience.');
