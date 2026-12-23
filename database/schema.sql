-- ============================================================================
-- MediCare Full-Stack Doctor Appointment Booking System
-- MySQL 8.0+ Relational Database Schema
-- ============================================================================

CREATE DATABASE IF NOT EXISTS medicare_db
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE medicare_db;

-- Disable FK checks temporarily for clean re-creation
SET FOREIGN_KEY_CHECKS = 0;
DROP TABLE IF EXISTS contact_messages;
DROP TABLE IF EXISTS reviews;
DROP TABLE IF EXISTS notifications;
DROP TABLE IF EXISTS appointments;
DROP TABLE IF EXISTS doctor_schedules;
DROP TABLE IF EXISTS doctors;
DROP TABLE IF EXISTS patients;
DROP TABLE IF EXISTS specialties;
DROP TABLE IF EXISTS users;
SET FOREIGN_KEY_CHECKS = 1;

-- ----------------------------------------------------------------------------
-- 1. USERS (Core authentication & RBAC table)
-- ----------------------------------------------------------------------------
CREATE TABLE users (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  full_name VARCHAR(120) NOT NULL,
  email VARCHAR(160) NOT NULL,
  password_hash VARCHAR(255) NOT NULL,
  role ENUM('patient', 'doctor', 'admin') NOT NULL DEFAULT 'patient',
  phone VARCHAR(30) NULL,
  avatar_url VARCHAR(500) NULL,
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uq_users_email (email),
  INDEX idx_users_role (role),
  INDEX idx_users_active (is_active)
) ENGINE=InnoDB;

-- ----------------------------------------------------------------------------
-- 2. SPECIALTIES (Medical departments/specialties)
-- ----------------------------------------------------------------------------
CREATE TABLE specialties (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(100) NOT NULL,
  slug VARCHAR(120) NOT NULL,
  description TEXT NULL,
  icon VARCHAR(60) NOT NULL DEFAULT 'Stethoscope',
  is_featured TINYINT(1) NOT NULL DEFAULT 0,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_specialties_name (name),
  UNIQUE KEY uq_specialties_slug (slug),
  INDEX idx_specialties_featured (is_featured)
) ENGINE=InnoDB;

-- ----------------------------------------------------------------------------
-- 3. PATIENTS (Extended profile for role='patient')
-- ----------------------------------------------------------------------------
CREATE TABLE patients (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id INT UNSIGNED NOT NULL,
  date_of_birth DATE NULL,
  gender ENUM('male', 'female', 'other') NULL,
  address TEXT NULL,
  blood_group VARCHAR(10) NULL,
  emergency_contact VARCHAR(100) NULL,
  medical_notes TEXT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_patients_user (user_id),
  CONSTRAINT fk_patients_user
    FOREIGN KEY (user_id) REFERENCES users(id)
    ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB;

-- ----------------------------------------------------------------------------
-- 4. DOCTORS (Extended profile for role='doctor')
-- ----------------------------------------------------------------------------
CREATE TABLE doctors (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id INT UNSIGNED NOT NULL,
  specialty_id INT UNSIGNED NOT NULL,
  license_number VARCHAR(60) NOT NULL,
  bio TEXT NULL,
  experience_years INT UNSIGNED NOT NULL DEFAULT 1,
  consultation_fee DECIMAL(10, 2) NOT NULL DEFAULT 80.00,
  education VARCHAR(200) NULL,
  clinic_location VARCHAR(200) NULL,
  languages VARCHAR(160) NULL DEFAULT 'English',
  rating_avg DECIMAL(3, 2) NOT NULL DEFAULT 5.00,
  review_count INT UNSIGNED NOT NULL DEFAULT 0,
  is_featured TINYINT(1) NOT NULL DEFAULT 0,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_doctors_user (user_id),
  UNIQUE KEY uq_doctors_license (license_number),
  INDEX idx_doctors_specialty (specialty_id),
  INDEX idx_doctors_featured (is_featured),
  INDEX idx_doctors_rating (rating_avg),
  CONSTRAINT fk_doctors_user
    FOREIGN KEY (user_id) REFERENCES users(id)
    ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT fk_doctors_specialty
    FOREIGN KEY (specialty_id) REFERENCES specialties(id)
    ON DELETE RESTRICT ON UPDATE CASCADE
) ENGINE=InnoDB;

-- ----------------------------------------------------------------------------
-- 5. DOCTOR_SCHEDULES (Weekly availability per doctor)
-- day_of_week: 0=Sunday, 1=Monday, ..., 6=Saturday
-- ----------------------------------------------------------------------------
CREATE TABLE doctor_schedules (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  doctor_id INT UNSIGNED NOT NULL,
  day_of_week TINYINT UNSIGNED NOT NULL,
  start_time TIME NOT NULL,
  end_time TIME NOT NULL,
  slot_duration_minutes INT UNSIGNED NOT NULL DEFAULT 30,
  is_available TINYINT(1) NOT NULL DEFAULT 1,
  UNIQUE KEY uq_doctor_day (doctor_id, day_of_week),
  INDEX idx_schedules_doctor (doctor_id),
  CONSTRAINT chk_day_of_week CHECK (day_of_week BETWEEN 0 AND 6),
  CONSTRAINT chk_schedule_times CHECK (end_time > start_time),
  CONSTRAINT fk_schedules_doctor
    FOREIGN KEY (doctor_id) REFERENCES doctors(id)
    ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB;

-- ----------------------------------------------------------------------------
-- 6. APPOINTMENTS (Core booking table with double-booking prevention)
-- ----------------------------------------------------------------------------
CREATE TABLE appointments (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  patient_id INT UNSIGNED NOT NULL,
  doctor_id INT UNSIGNED NOT NULL,
  appointment_date DATE NOT NULL,
  start_time TIME NOT NULL,
  end_time TIME NOT NULL,
  status ENUM('Pending', 'Confirmed', 'Completed', 'Cancelled', 'Rejected') NOT NULL DEFAULT 'Pending',
  reason_for_visit TEXT NOT NULL,
  doctor_notes TEXT NULL,
  cancellation_reason VARCHAR(255) NULL,
  booking_reference VARCHAR(32) NOT NULL,
  -- Generated column enforces uniqueness ONLY for active bookings (prevents double booking
  -- while allowing cancelled/rejected slots to be re-booked automatically!)
  active_slot_key VARCHAR(64) GENERATED ALWAYS AS (
    IF(status IN ('Pending', 'Confirmed', 'Completed'),
       CONCAT(doctor_id, '#', appointment_date, '#', start_time),
       NULL)
  ) STORED,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uq_booking_reference (booking_reference),
  UNIQUE KEY uq_active_doctor_slot (active_slot_key),
  INDEX idx_appointments_patient_date (patient_id, appointment_date),
  INDEX idx_appointments_doctor_date (doctor_id, appointment_date),
  INDEX idx_appointments_status (status),
  CONSTRAINT chk_appointment_times CHECK (end_time > start_time),
  CONSTRAINT fk_appointments_patient
    FOREIGN KEY (patient_id) REFERENCES patients(id)
    ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT fk_appointments_doctor
    FOREIGN KEY (doctor_id) REFERENCES doctors(id)
    ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB;

-- ----------------------------------------------------------------------------
-- 7. NOTIFICATIONS (In-app & mock email notification log)
-- ----------------------------------------------------------------------------
CREATE TABLE notifications (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id INT UNSIGNED NOT NULL,
  title VARCHAR(160) NOT NULL,
  message TEXT NOT NULL,
  type ENUM('booking', 'reminder', 'status', 'system') NOT NULL DEFAULT 'booking',
  channel ENUM('in_app', 'email_mock') NOT NULL DEFAULT 'in_app',
  is_read TINYINT(1) NOT NULL DEFAULT 0,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_notifications_user (user_id, is_read),
  CONSTRAINT fk_notifications_user
    FOREIGN KEY (user_id) REFERENCES users(id)
    ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB;

-- ----------------------------------------------------------------------------
-- 8. REVIEWS (Patient ratings & feedback for doctors)
-- ----------------------------------------------------------------------------
CREATE TABLE reviews (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  doctor_id INT UNSIGNED NOT NULL,
  patient_id INT UNSIGNED NOT NULL,
  appointment_id INT UNSIGNED NULL,
  rating TINYINT UNSIGNED NOT NULL,
  comment TEXT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_review_appointment (appointment_id),
  INDEX idx_reviews_doctor (doctor_id),
  CONSTRAINT chk_rating_range CHECK (rating BETWEEN 1 AND 5),
  CONSTRAINT fk_reviews_doctor
    FOREIGN KEY (doctor_id) REFERENCES doctors(id)
    ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT fk_reviews_patient
    FOREIGN KEY (patient_id) REFERENCES patients(id)
    ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT fk_reviews_appointment
    FOREIGN KEY (appointment_id) REFERENCES appointments(id)
    ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB;

-- ----------------------------------------------------------------------------
-- 9. CONTACT_MESSAGES (Contact Us page submissions)
-- ----------------------------------------------------------------------------
CREATE TABLE contact_messages (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  full_name VARCHAR(120) NOT NULL,
  email VARCHAR(160) NOT NULL,
  subject VARCHAR(180) NOT NULL,
  message TEXT NOT NULL,
  status ENUM('new', 'read', 'resolved') NOT NULL DEFAULT 'new',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;
