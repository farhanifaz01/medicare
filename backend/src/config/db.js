const fs = require('fs');
const path = require('path');
const { AsyncLocalStorage } = require('async_hooks');
const mysql = require('mysql2/promise');
const initSqlJs = require('sql.js');
const env = require('./env');

let mysqlPool = null;
let sqliteDb = null;
let activeClient = env.dbClient;
const txStorage = new AsyncLocalStorage();

function persistSqlite() {
  if (!sqliteDb || activeClient !== 'sqlite') return;
  const ctx = txStorage.getStore();
  if (ctx && ctx.inTransaction) return;
  const dir = path.dirname(env.sqlitePath);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
  const data = sqliteDb.export();
  fs.writeFileSync(env.sqlitePath, Buffer.from(data));
}

function createSqliteSchema(db) {
  db.run('PRAGMA foreign_keys = ON;');
  db.run(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      full_name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL CHECK(role IN ('patient', 'doctor', 'admin')) DEFAULT 'patient',
      phone TEXT,
      avatar_url TEXT,
      is_active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
  `);
  db.run(`
    CREATE TABLE IF NOT EXISTS specialties (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL UNIQUE,
      slug TEXT NOT NULL UNIQUE,
      description TEXT,
      icon TEXT NOT NULL DEFAULT 'Stethoscope',
      is_featured INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
  `);
  db.run(`
    CREATE TABLE IF NOT EXISTS patients (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL UNIQUE,
      date_of_birth TEXT,
      gender TEXT CHECK(gender IN ('male', 'female', 'other') OR gender IS NULL),
      address TEXT,
      blood_group TEXT,
      emergency_contact TEXT,
      medical_notes TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );
  `);
  db.run(`
    CREATE TABLE IF NOT EXISTS doctors (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL UNIQUE,
      specialty_id INTEGER NOT NULL,
      license_number TEXT NOT NULL UNIQUE,
      bio TEXT,
      experience_years INTEGER NOT NULL DEFAULT 1 CHECK(experience_years >= 0),
      consultation_fee REAL NOT NULL DEFAULT 80.00 CHECK(consultation_fee >= 0),
      education TEXT,
      clinic_location TEXT,
      languages TEXT DEFAULT 'English',
      rating_avg REAL NOT NULL DEFAULT 5.00,
      review_count INTEGER NOT NULL DEFAULT 0,
      is_featured INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY (specialty_id) REFERENCES specialties(id) ON DELETE RESTRICT
    );
  `);
  db.run(`
    CREATE TABLE IF NOT EXISTS doctor_schedules (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      doctor_id INTEGER NOT NULL,
      day_of_week INTEGER NOT NULL CHECK(day_of_week BETWEEN 0 AND 6),
      start_time TEXT NOT NULL,
      end_time TEXT NOT NULL,
      slot_duration_minutes INTEGER NOT NULL DEFAULT 30 CHECK(slot_duration_minutes BETWEEN 15 AND 120),
      is_available INTEGER NOT NULL DEFAULT 1,
      CHECK(end_time > start_time),
      UNIQUE (doctor_id, day_of_week),
      FOREIGN KEY (doctor_id) REFERENCES doctors(id) ON DELETE CASCADE
    );
  `);
  db.run(`
    CREATE TABLE IF NOT EXISTS appointments (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      patient_id INTEGER NOT NULL,
      doctor_id INTEGER NOT NULL,
      appointment_date TEXT NOT NULL,
      start_time TEXT NOT NULL,
      end_time TEXT NOT NULL,
      status TEXT NOT NULL CHECK(status IN ('Pending', 'Confirmed', 'Completed', 'Cancelled', 'Rejected')) DEFAULT 'Pending',
      reason_for_visit TEXT NOT NULL,
      doctor_notes TEXT,
      cancellation_reason TEXT,
      booking_reference TEXT NOT NULL UNIQUE,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      CHECK(end_time > start_time),
      FOREIGN KEY (patient_id) REFERENCES patients(id) ON DELETE CASCADE,
      FOREIGN KEY (doctor_id) REFERENCES doctors(id) ON DELETE CASCADE
    );
  `);
  // Partial unique index guarantees zero double booking for active slots at the DB layer
  db.run(`
    CREATE UNIQUE INDEX IF NOT EXISTS uq_active_doctor_slot
    ON appointments (doctor_id, appointment_date, start_time)
    WHERE status IN ('Pending', 'Confirmed', 'Completed');
  `);
  db.run(`
    CREATE INDEX IF NOT EXISTS idx_appointments_patient_date
    ON appointments (patient_id, appointment_date);
  `);
  db.run(`
    CREATE INDEX IF NOT EXISTS idx_appointments_doctor_date
    ON appointments (doctor_id, appointment_date);
  `);
  db.run(`
    CREATE TABLE IF NOT EXISTS notifications (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      title TEXT NOT NULL,
      message TEXT NOT NULL,
      type TEXT NOT NULL DEFAULT 'booking',
      channel TEXT NOT NULL DEFAULT 'in_app',
      is_read INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );
  `);
  db.run(`
    CREATE TABLE IF NOT EXISTS reviews (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      doctor_id INTEGER NOT NULL,
      patient_id INTEGER NOT NULL,
      appointment_id INTEGER UNIQUE,
      rating INTEGER NOT NULL CHECK(rating BETWEEN 1 AND 5),
      comment TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (doctor_id) REFERENCES doctors(id) ON DELETE CASCADE,
      FOREIGN KEY (patient_id) REFERENCES patients(id) ON DELETE CASCADE,
      FOREIGN KEY (appointment_id) REFERENCES appointments(id) ON DELETE SET NULL
    );
  `);
  db.run(`
    CREATE TABLE IF NOT EXISTS contact_messages (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      full_name TEXT NOT NULL,
      email TEXT NOT NULL,
      subject TEXT NOT NULL,
      message TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'new',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
  `);
}

async function initDatabase(customOptions = {}) {
  const client = (customOptions.dbClient || env.dbClient).toLowerCase();
  const sqliteFile = customOptions.sqlitePath || env.sqlitePath;

  if (client === 'mysql') {
    mysqlPool = mysql.createPool({
      host: env.mysql.host,
      port: env.mysql.port,
      user: env.mysql.user,
      password: env.mysql.password,
      database: env.mysql.database,
      waitForConnections: true,
      connectionLimit: 10,
      queueLimit: 0,
    });
    const conn = await mysqlPool.getConnection();
    conn.release();
    activeClient = 'mysql';
    console.log(`[DB] Connected to MySQL database "${env.mysql.database}"`);
    return;
  }

  const SQL = await initSqlJs();
  const dir = path.dirname(sqliteFile);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
  if (fs.existsSync(sqliteFile)) {
    const fileBuffer = fs.readFileSync(sqliteFile);
    sqliteDb = new SQL.Database(fileBuffer);
  } else {
    sqliteDb = new SQL.Database();
  }
  env.sqlitePath = sqliteFile;
  activeClient = 'sqlite';
  createSqliteSchema(sqliteDb);
  persistSqlite();
  console.log(`[DB] Connected to SQLite database "${sqliteFile}"`);
}

async function closeDatabase() {
  if (activeClient === 'mysql' && mysqlPool) {
    await mysqlPool.end();
    mysqlPool = null;
  }
  if (activeClient === 'sqlite' && sqliteDb) {
    persistSqlite();
    sqliteDb.close();
    sqliteDb = null;
  }
}

async function query(sql, params = []) {
  const ctx = txStorage.getStore();
  if (activeClient === 'mysql') {
    const executor = (ctx && ctx.conn) || mysqlPool;
    const [rows] = await executor.execute(sql, params);
    return rows;
  }
  const stmt = sqliteDb.prepare(sql);
  try {
    stmt.bind(params);
    const rows = [];
    while (stmt.step()) {
      rows.push(stmt.getAsObject());
    }
    return rows;
  } finally {
    stmt.free();
  }
}

async function queryOne(sql, params = []) {
  const rows = await query(sql, params);
  return rows[0] || null;
}

async function run(sql, params = []) {
  const ctx = txStorage.getStore();
  if (activeClient === 'mysql') {
    const executor = (ctx && ctx.conn) || mysqlPool;
    const [result] = await executor.execute(sql, params);
    return {
      insertId: result.insertId,
      changes: result.affectedRows,
    };
  }
  sqliteDb.run(sql, params);
  const idRes = sqliteDb.exec('SELECT last_insert_rowid() AS id, changes() AS changes;');
  const values = idRes[0]?.values?.[0] || [0, 0];
  persistSqlite();
  return {
    insertId: Number(values[0]),
    changes: Number(values[1]),
  };
}

let sqliteTxQueue = Promise.resolve();

async function withTransaction(fn) {
  const existing = txStorage.getStore();
  if (existing && existing.inTransaction) {
    return fn();
  }

  if (activeClient === 'mysql') {
    const conn = await mysqlPool.getConnection();
    try {
      await conn.beginTransaction();
      const result = await txStorage.run({ inTransaction: true, conn }, () => fn());
      await conn.commit();
      return result;
    } catch (err) {
      await conn.rollback();
      throw err;
    } finally {
      conn.release();
    }
  }

  // Serialize SQLite transactions to safely handle concurrent requests
  const runTx = async () => {
    sqliteDb.run('BEGIN IMMEDIATE TRANSACTION;');
    try {
      const result = await txStorage.run({ inTransaction: true }, () => fn());
      sqliteDb.run('COMMIT;');
      persistSqlite();
      return result;
    } catch (err) {
      try {
        sqliteDb.run('ROLLBACK;');
      } catch (_) {
        // Ignore rollback errors if transaction was already closed
      }
      throw err;
    }
  };

  const next = sqliteTxQueue.then(runTx, runTx);
  sqliteTxQueue = next.catch(() => {});
  return next;
}

function getClientType() {
  return activeClient;
}

module.exports = {
  initDatabase,
  closeDatabase,
  query,
  queryOne,
  run,
  withTransaction,
  persistSqlite,
  getClientType,
};
