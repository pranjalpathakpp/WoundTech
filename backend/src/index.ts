import express from 'express';
import cors from 'cors';
import { db, Clinician, Patient, Visit } from './db';

const app = express();
const PORT = process.env.PORT || 4000;

app.use(cors());
app.use(express.json());

app.get('/api/clinicians', (_req, res) => {
  const clinicians = db.prepare('SELECT * FROM clinicians ORDER BY created_at DESC').all() as Clinician[];
  res.json(clinicians);
});

app.post('/api/clinicians', (req, res) => {
  const { name, specialization } = req.body as { name?: string; specialization?: string };
  if (!name) {
    return res.status(400).json({ error: 'Name is required' });
  }

  const existing = db
    .prepare('SELECT * FROM clinicians WHERE lower(name) = lower(?)')
    .get(name) as Clinician | undefined;
  if (existing) {
    return res
      .status(409)
      .json({ error: 'A clinician with this name already exists.', existing });
  }

  const stmt = db.prepare('INSERT INTO clinicians (name, specialization) VALUES (?, ?)');
  const info = stmt.run(name.trim(), specialization?.trim() || null);
  const clinician = db
    .prepare('SELECT * FROM clinicians WHERE id = ?')
    .get(Number(info.lastInsertRowid)) as Clinician;
  res.status(201).json(clinician);
});

app.get('/api/patients', (_req, res) => {
  const patients = db.prepare('SELECT * FROM patients ORDER BY created_at DESC').all() as Patient[];
  res.json(patients);
});

app.post('/api/patients', (req, res) => {
  const { first_name, last_name, date_of_birth } = req.body as {
    first_name?: string;
    last_name?: string;
    date_of_birth?: string;
  };

  if (!first_name || !last_name) {
    return res.status(400).json({ error: 'First and last name are required' });
  }

  const existing = db
    .prepare(
      `
      SELECT *
      FROM patients
      WHERE lower(first_name) = lower(?)
        AND lower(last_name) = lower(?)
        AND coalesce(date_of_birth, '') = coalesce(?, '')
    `,
    )
    .get(first_name, last_name, date_of_birth || null) as Patient | undefined;

  if (existing) {
    return res
      .status(409)
      .json({ error: 'A patient with this name and date of birth already exists.', existing });
  }

  const stmt = db.prepare(
    'INSERT INTO patients (first_name, last_name, date_of_birth) VALUES (?, ?, ?)'
  );
  const info = stmt.run(first_name.trim(), last_name.trim(), date_of_birth || null);
  const patient = db
    .prepare('SELECT * FROM patients WHERE id = ?')
    .get(Number(info.lastInsertRowid)) as Patient;
  res.status(201).json(patient);
});

app.get('/api/visits', (req, res) => {
  const { clinicianId, patientId } = req.query;

  const conditions: string[] = [];
  const params: unknown[] = [];

  if (clinicianId) {
    conditions.push('v.clinician_id = ?');
    params.push(Number(clinicianId));
  }

  if (patientId) {
    conditions.push('v.patient_id = ?');
    params.push(Number(patientId));
  }

  const whereClause = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';

  const sql = `
    SELECT
      v.*,
      c.name AS clinician_name,
      c.specialization AS clinician_specialization,
      p.first_name AS patient_first_name,
      p.last_name AS patient_last_name
    FROM visits v
    JOIN clinicians c ON c.id = v.clinician_id
    JOIN patients p ON p.id = v.patient_id
    ${whereClause}
    ORDER BY v.visit_time DESC
  `;

  const rows = db.prepare(sql).all(...params);
  res.json(rows);
});

app.post('/api/visits', (req, res) => {
  const { clinician_id, patient_id, visit_time, notes } = req.body as {
    clinician_id?: number;
    patient_id?: number;
    visit_time?: string;
    notes?: string;
  };

  if (!clinician_id || !patient_id) {
    return res.status(400).json({ error: 'clinician_id and patient_id are required' });
  }

  const clinician = db
    .prepare('SELECT * FROM clinicians WHERE id = ?')
    .get(clinician_id) as Clinician | undefined;
  const patient = db
    .prepare('SELECT * FROM patients WHERE id = ?')
    .get(patient_id) as Patient | undefined;

  if (!clinician || !patient) {
    return res
      .status(400)
      .json({ error: 'clinician_id and patient_id must reference existing records.' });
  }

  const visitTime = visit_time || new Date().toISOString();
  const parsed = new Date(visitTime);
  if (Number.isNaN(parsed.getTime())) {
    return res.status(400).json({ error: 'visit_time is not a valid datetime.' });
  }

  const existingVisit = db
    .prepare(
      `
      SELECT *
      FROM visits
      WHERE clinician_id = ?
        AND patient_id = ?
        AND visit_time = ?
    `,
    )
    .get(clinician_id, patient_id, visitTime) as Visit | undefined;

  if (existingVisit) {
    return res.status(409).json({
      error: 'A visit for this clinician, patient, and time already exists.',
      existing: existingVisit,
    });
  }

  const stmt = db.prepare(
    'INSERT INTO visits (clinician_id, patient_id, visit_time, notes) VALUES (?, ?, ?, ?)'
  );
  const info = stmt.run(clinician_id, patient_id, visitTime, notes || null);
  const visit = db
    .prepare('SELECT * FROM visits WHERE id = ?')
    .get(Number(info.lastInsertRowid)) as Visit;

  res.status(201).json(visit);
});

app.put('/api/visits/:id', (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id)) {
    return res.status(400).json({ error: 'Invalid visit id.' });
  }

  const existing = db.prepare('SELECT * FROM visits WHERE id = ?').get(id) as Visit | undefined;
  if (!existing) {
    return res.status(404).json({ error: 'Visit not found.' });
  }

  const { clinician_id, patient_id, visit_time, notes } = req.body as {
    clinician_id?: number;
    patient_id?: number;
    visit_time?: string;
    notes?: string;
  };

  if (!clinician_id || !patient_id || !visit_time) {
    return res
      .status(400)
      .json({ error: 'clinician_id, patient_id and visit_time are required for updates.' });
  }

  const clinician = db
    .prepare('SELECT * FROM clinicians WHERE id = ?')
    .get(clinician_id) as Clinician | undefined;
  const patient = db
    .prepare('SELECT * FROM patients WHERE id = ?')
    .get(patient_id) as Patient | undefined;

  if (!clinician || !patient) {
    return res
      .status(400)
      .json({ error: 'clinician_id and patient_id must reference existing records.' });
  }

  const parsed = new Date(visit_time);
  if (Number.isNaN(parsed.getTime())) {
    return res.status(400).json({ error: 'visit_time is not a valid datetime.' });
  }

  const conflicting = db
    .prepare(
      `
      SELECT *
      FROM visits
      WHERE clinician_id = ?
        AND patient_id = ?
        AND visit_time = ?
        AND id != ?
    `,
    )
    .get(clinician_id, patient_id, visit_time, id) as Visit | undefined;

  if (conflicting) {
    return res.status(409).json({
      error: 'Another visit for this clinician, patient, and time already exists.',
      existing: conflicting,
    });
  }

  const stmt = db.prepare(
    `
    UPDATE visits
    SET clinician_id = ?, patient_id = ?, visit_time = ?, notes = ?
    WHERE id = ?
  `,
  );
  stmt.run(clinician_id, patient_id, visit_time, notes || null, id);

  const updated = db.prepare('SELECT * FROM visits WHERE id = ?').get(id) as Visit;
  res.json(updated);
});

app.delete('/api/visits/:id', (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id)) {
    return res.status(400).json({ error: 'Invalid visit id.' });
  }

  const stmt = db.prepare('DELETE FROM visits WHERE id = ?');
  const info = stmt.run(id);

  if (info.changes === 0) {
    return res.status(404).json({ error: 'Visit not found.' });
  }

  res.json({ success: true });
});

app.listen(PORT, () => {
  console.log(`Backend API listening on http://localhost:${PORT}`);
});

