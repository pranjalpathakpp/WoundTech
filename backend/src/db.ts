import Database from 'better-sqlite3';
import path from 'path';

const dbPath = path.join(__dirname, '..', 'data.sqlite');

export const db = new Database(dbPath);

db.pragma('journal_mode = WAL');

db.exec(`
  CREATE TABLE IF NOT EXISTS clinicians (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    specialization TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS patients (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    first_name TEXT NOT NULL,
    last_name TEXT NOT NULL,
    date_of_birth TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS visits (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    clinician_id INTEGER NOT NULL,
    patient_id INTEGER NOT NULL,
    visit_time DATETIME NOT NULL,
    notes TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (clinician_id) REFERENCES clinicians(id),
    FOREIGN KEY (patient_id) REFERENCES patients(id)
  );

  CREATE INDEX IF NOT EXISTS idx_visits_clinician_id ON visits(clinician_id);
  CREATE INDEX IF NOT EXISTS idx_visits_patient_id ON visits(patient_id);
  CREATE INDEX IF NOT EXISTS idx_visits_visit_time ON visits(visit_time DESC);
`);

export interface Clinician {
  id: number;
  name: string;
  specialization?: string | null;
  created_at: string;
}

export interface Patient {
  id: number;
  first_name: string;
  last_name: string;
  date_of_birth?: string | null;
  created_at: string;
}

export interface Visit {
  id: number;
  clinician_id: number;
  patient_id: number;
  visit_time: string;
  notes?: string | null;
  created_at: string;
}

