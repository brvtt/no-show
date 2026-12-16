import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { fileURLToPath } from "node:url";
import {
  APPOINTMENT_STATUSES,
  PRIORITIES,
  type AppointmentStatus,
  type AttendanceRecord,
  type Offer,
  type OfferResponse,
  type Priority,
  type RecoveredAppointment,
  type WaitlistEntry,
} from "../domain/types.ts";

export type StoredAppointment = {
  id: string;
  startsAt: string;
  durationMinutes: number;
  professionalId: string;
  box: string;
  specialtyCode: string;
  consultationTypeCode: string;
  patientId: string;
  identifierTypeCode: string;
  status: AppointmentStatus;
  released: boolean;
  originAppointmentId: string | null;
};

const PACKAGE_DIR = join(dirname(fileURLToPath(import.meta.url)), "../../data/01_no_show");

const SCHEMA = `
PRAGMA foreign_keys = ON;
CREATE TABLE appointments (
  id TEXT PRIMARY KEY,
  starts_at TEXT NOT NULL,
  duration_minutes INTEGER NOT NULL,
  professional_id TEXT NOT NULL,
  box TEXT NOT NULL,
  specialty_code TEXT NOT NULL,
  consultation_type_code TEXT NOT NULL,
  patient_id TEXT NOT NULL,
  identifier_type_code TEXT NOT NULL,
  status TEXT NOT NULL,
  released INTEGER NOT NULL CHECK (released IN (0, 1)),
  origin_appointment_id TEXT
);
CREATE TABLE waitlist (
  patient_id TEXT NOT NULL,
  identifier_type_code TEXT NOT NULL,
  specialty_code TEXT NOT NULL,
  priority TEXT NOT NULL,
  enrolled_on TEXT NOT NULL,
  center_id TEXT NOT NULL,
  PRIMARY KEY (patient_id, specialty_code, center_id)
);
CREATE INDEX waitlist_specialty ON waitlist (specialty_code);
CREATE TABLE attendance (
  patient_id TEXT NOT NULL,
  on_date TEXT NOT NULL,
  status TEXT NOT NULL
);
CREATE TABLE centers (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  deis_code TEXT NOT NULL,
  region_code TEXT NOT NULL,
  commune_code TEXT NOT NULL
);
CREATE TABLE official_codes (
  catalog TEXT NOT NULL,
  code TEXT NOT NULL,
  value TEXT NOT NULL,
  PRIMARY KEY (catalog, code)
);
CREATE TABLE offers (
  id INTEGER PRIMARY KEY,
  appointment_id TEXT NOT NULL REFERENCES appointments (id),
  patient_id TEXT NOT NULL,
  response TEXT,
  at TEXT,
  UNIQUE (appointment_id, patient_id)
);
`;

const CATALOGS = [
  ["specialty", "especialidad-subespecialidad_medica_v1.0.0.csv"],
  ["consultation", "consulta_clinica_v1.0.0.csv"],
  ["identifier", "tipo_identificador_v1.0.0.csv"],
  ["region", "region_v1.0.0.csv"],
  ["commune", "comuna_v1.0.0.csv"],
] as const;

export function openMemoryDatabase(): DatabaseSync {
  return new DatabaseSync(":memory:");
}

export function resetPackage(db: DatabaseSync, directory = PACKAGE_DIR): void {
  db.exec("PRAGMA foreign_keys = OFF");
  db.exec(`
    DROP TABLE IF EXISTS offers;
    DROP TABLE IF EXISTS appointments;
    DROP TABLE IF EXISTS waitlist;
    DROP TABLE IF EXISTS attendance;
    DROP TABLE IF EXISTS centers;
    DROP TABLE IF EXISTS official_codes;
  `);
  loadPackage(db, directory);
}

export function loadPackage(db: DatabaseSync, directory = PACKAGE_DIR): void {
  db.exec(SCHEMA);
  const insertAppointment = db.prepare(
    `INSERT INTO appointments (
      id, starts_at, duration_minutes, professional_id, box, specialty_code,
      consultation_type_code, patient_id, identifier_type_code, status, released
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0)`,
  );
  for (const row of readTable(directory, "agenda.csv", ",")) {
    insertAppointment.run(
      cell(row, 0),
      cell(row, 1),
      asMinutes(cell(row, 2)),
      cell(row, 3),
      cell(row, 4),
      cell(row, 6),
      cell(row, 7),
      cell(row, 8),
      cell(row, 9),
      asStatus(cell(row, 10)),
    );
  }

  const insertWaitlist = db.prepare(
    `INSERT INTO waitlist (
      patient_id, identifier_type_code, specialty_code, priority, enrolled_on, center_id
    ) VALUES (?, ?, ?, ?, ?, ?)`,
  );
  for (const row of readTable(directory, "lista_espera.csv", ",")) {
    insertWaitlist.run(
      cell(row, 0),
      cell(row, 1),
      cell(row, 3),
      asPriority(cell(row, 4)),
      cell(row, 5),
      cell(row, 6),
    );
  }

  const insertAttendance = db.prepare(
    "INSERT INTO attendance (patient_id, on_date, status) VALUES (?, ?, ?)",
  );
  for (const row of readTable(directory, "historial_asistencia.csv", ",")) {
    insertAttendance.run(cell(row, 0), cell(row, 1), cell(row, 2));
  }

  const insertCenter = db.prepare(
    "INSERT INTO centers (id, name, deis_code, region_code, commune_code) VALUES (?, ?, ?, ?, ?)",
  );
  for (const row of readTable(directory, "centros.csv", ",")) {
    insertCenter.run(cell(row, 0), cell(row, 1), cell(row, 2), cell(row, 3), cell(row, 4));
  }

  const insertCode = db.prepare(
    "INSERT INTO official_codes (catalog, code, value) VALUES (?, ?, ?)",
  );
  for (const [catalog, fileName] of CATALOGS) {
    for (const row of readTable(directory, `codigos_n231/${fileName}`, ";")) {
      insertCode.run(catalog, cell(row, 0), cell(row, 1));
    }
  }
}

export function transaction<T>(db: DatabaseSync, run: () => T): T {
  db.exec("BEGIN");
  try {
    const value = run();
    db.exec("COMMIT");
    return value;
  } catch (error) {
    db.exec("ROLLBACK");
    throw error;
  }
}

export function listAppointments(db: DatabaseSync): StoredAppointment[] {
  return db
    .prepare(
      `SELECT id, starts_at, duration_minutes, professional_id, box, specialty_code,
              consultation_type_code, patient_id, identifier_type_code, status, released, origin_appointment_id
       FROM appointments
       ORDER BY starts_at, box, id`,
    )
    .all()
    .map(appointmentFrom);
}

export function listAppointmentsOn(db: DatabaseSync, date: string): StoredAppointment[] {
  return db
    .prepare(
      `SELECT id, starts_at, duration_minutes, professional_id, box, specialty_code,
              consultation_type_code, patient_id, identifier_type_code, status, released, origin_appointment_id
       FROM appointments
       WHERE substr(starts_at, 1, 10) = ?
       ORDER BY starts_at, box, id`,
    )
    .all(date)
    .map(appointmentFrom);
}

export function getAppointment(db: DatabaseSync, id: string): StoredAppointment | undefined {
  const row = db
    .prepare(
      `SELECT id, starts_at, duration_minutes, professional_id, box, specialty_code,
              consultation_type_code, patient_id, identifier_type_code, status, released, origin_appointment_id
       FROM appointments
       WHERE id = ?`,
    )
    .get(id);
  if (row === undefined || row === null) {
    return undefined;
  }
  return appointmentFrom(row);
}

export function listHistory(db: DatabaseSync): AttendanceRecord[] {
  return db
    .prepare("SELECT patient_id, on_date, status FROM attendance")
    .all()
    .map((row) => {
      const record = asRecord(row);
      return {
        patientId: text(record, "patient_id"),
        on: text(record, "on_date"),
        status: text(record, "status"),
      };
    });
}

export function listWaitlistBySpecialty(db: DatabaseSync, specialtyCode: string): WaitlistEntry[] {
  return db
    .prepare(
      `SELECT patient_id, identifier_type_code, specialty_code, priority, enrolled_on, center_id
       FROM waitlist
       WHERE specialty_code = ?`,
    )
    .all(specialtyCode)
    .map((row) => {
      const record = asRecord(row);
      return {
        patientId: text(record, "patient_id"),
        identifierTypeCode: text(record, "identifier_type_code"),
        specialtyCode: text(record, "specialty_code"),
        priority: asPriority(text(record, "priority")),
        enrolledOn: text(record, "enrolled_on"),
        centerId: text(record, "center_id"),
      };
    });
}

export type OfficialCatalog = "specialty" | "consultation" | "identifier" | "region" | "commune";

export function officialLabel(
  db: DatabaseSync,
  catalog: OfficialCatalog,
  code: string,
): string | undefined {
  const row = db
    .prepare("SELECT value FROM official_codes WHERE catalog = ? AND code = ?")
    .get(catalog, code);
  if (row === undefined || row === null) {
    return undefined;
  }
  return text(asRecord(row), "value");
}

export type StoredCenter = {
  id: string;
  name: string;
  regionCode: string;
  communeCode: string;
};

export function getCenter(db: DatabaseSync, id: string): StoredCenter | undefined {
  const row = db
    .prepare("SELECT id, name, region_code, commune_code FROM centers WHERE id = ?")
    .get(id);
  if (row === undefined || row === null) {
    return undefined;
  }
  const record = asRecord(row);
  return {
    id: text(record, "id"),
    name: text(record, "name"),
    regionCode: text(record, "region_code"),
    communeCode: text(record, "commune_code"),
  };
}

export function waitlistCenterId(
  db: DatabaseSync,
  patientId: string,
  specialtyCode: string,
): string | undefined {
  const row = db
    .prepare(
      "SELECT center_id FROM waitlist WHERE patient_id = ? AND specialty_code = ?",
    )
    .get(patientId, specialtyCode);
  if (row === undefined || row === null) {
    return undefined;
  }
  return text(asRecord(row), "center_id");
}

export function listOffers(db: DatabaseSync): Offer[] {
  return db
    .prepare(
      `SELECT appointment_id, patient_id, response, at
       FROM offers
       ORDER BY id`,
    )
    .all()
    .map(offerFrom);
}

export function countReleased(db: DatabaseSync): number {
  const row = asRecord(
    db.prepare("SELECT COUNT(*) AS total FROM appointments WHERE released = 1").get(),
  );
  return integer(row, "total");
}

export function countRecovered(db: DatabaseSync): number {
  const row = asRecord(
    db.prepare("SELECT COUNT(*) AS total FROM offers WHERE response = 'acepta'").get(),
  );
  return integer(row, "total");
}

export function saveTransition(
  db: DatabaseSync,
  id: string,
  status: AppointmentStatus,
  released: boolean,
): void {
  const result = db
    .prepare("UPDATE appointments SET status = ?, released = ? WHERE id = ?")
    .run(status, released ? 1 : 0, id);
  if (result.changes !== 1) {
    throw new Error(`Appointment was not updated: ${id}`);
  }
}

/**
 * Inserts a new offer, or fills the single null response.
 * A written response is never updated and a row is never deleted.
 */
export function persistSlotOffers(
  db: DatabaseSync,
  appointmentId: string,
  before: readonly Offer[],
  after: readonly Offer[],
): void {
  const previous = before.filter((offer) => offer.appointmentId === appointmentId);
  const next = after.filter((offer) => offer.appointmentId === appointmentId);
  const seen = new Set<string>();
  const insert = db.prepare(
    "INSERT INTO offers (appointment_id, patient_id, response, at) VALUES (?, ?, ?, ?)",
  );
  const fill = db.prepare(
    `UPDATE offers
     SET response = ?, at = ?
     WHERE appointment_id = ? AND patient_id = ? AND response IS NULL`,
  );

  for (const offer of next) {
    seen.add(offer.patientId);
    const existing = previous.find((row) => row.patientId === offer.patientId);
    if (!existing) {
      insert.run(offer.appointmentId, offer.patientId, offer.response, offer.at);
      continue;
    }
    if (existing.response === offer.response && existing.at === offer.at) {
      continue;
    }
    if (existing.response === null && offer.response !== null && offer.at !== null) {
      const result = fill.run(offer.response, offer.at, offer.appointmentId, offer.patientId);
      if (result.changes !== 1) {
        throw new Error("The open offer was not filled");
      }
      continue;
    }
    throw new Error("Refusing to change a recorded offer");
  }

  for (const offer of previous) {
    if (!seen.has(offer.patientId)) {
      throw new Error("Refusing to delete an offer");
    }
  }
}

export function insertRecoveredAppointment(
  db: DatabaseSync,
  id: string,
  appointment: RecoveredAppointment,
  originAppointmentId: string,
): void {
  db.prepare(
    `INSERT INTO appointments (
      id, starts_at, duration_minutes, professional_id, box, specialty_code,
      consultation_type_code, patient_id, identifier_type_code, status, released,
      origin_appointment_id
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?)`,
  ).run(
    id,
    appointment.startsAt,
    appointment.durationMinutes,
    appointment.professionalId,
    appointment.box,
    appointment.specialtyCode,
    appointment.consultationTypeCode,
    appointment.patientId,
    appointment.identifierTypeCode,
    appointment.status,
    originAppointmentId,
  );
}

export function nextAppointmentId(db: DatabaseSync): string {
  let max = 0;
  for (const row of db.prepare("SELECT id FROM appointments").all()) {
    const id = text(asRecord(row), "id");
    const match = /^CIT-(\d+)$/.exec(id);
    if (!match?.[1]) {
      continue;
    }
    max = Math.max(max, Number(match[1]));
  }
  return `CIT-${String(max + 1).padStart(4, "0")}`;
}

function readTable(directory: string, fileName: string, delimiter: string): string[][] {
  const text = readFileSync(join(directory, fileName), "utf8").replace(/^\uFEFF/, "");
  return text
    .split(/\r?\n/)
    .filter((line) => line.trim() !== "")
    .slice(1)
    .map((line) => line.split(delimiter).map((value) => value.trim()));
}

function cell(row: readonly string[], index: number): string {
  const value = row[index];
  if (value === undefined || value === "") {
    throw new Error(`Missing column ${index}`);
  }
  return value;
}

function asStatus(value: string): AppointmentStatus {
  if (!(APPOINTMENT_STATUSES as readonly string[]).includes(value)) {
    throw new Error(`Unknown status: ${value}`);
  }
  return value as AppointmentStatus;
}

function asPriority(value: string): Priority {
  if (!(PRIORITIES as readonly string[]).includes(value)) {
    throw new Error(`Unknown priority: ${value}`);
  }
  return value as Priority;
}

function asMinutes(value: string): number {
  if (!/^\d+$/.test(value)) {
    throw new Error(`Invalid duration: ${value}`);
  }
  return Number(value);
}

function asRecord(value: unknown): Record<string, unknown> {
  if (typeof value !== "object" || value === null) {
    throw new Error("Expected a database row");
  }
  return value as Record<string, unknown>;
}

function text(row: Record<string, unknown>, key: string): string {
  const value = row[key];
  if (typeof value !== "string") {
    throw new Error(`Missing text column ${key}`);
  }
  return value;
}

function integer(row: Record<string, unknown>, key: string): number {
  const value = row[key];
  if (typeof value === "bigint") {
    return Number(value);
  }
  if (typeof value !== "number") {
    throw new Error(`Missing integer column ${key}`);
  }
  return value;
}

function nullableText(row: Record<string, unknown>, key: string): string | null {
  const value = row[key];
  if (value === null) {
    return null;
  }
  if (typeof value !== "string") {
    throw new Error(`Missing column ${key}`);
  }
  return value;
}

function appointmentFrom(value: unknown): StoredAppointment {
  const row = asRecord(value);
  const released = integer(row, "released");
  return {
    id: text(row, "id"),
    startsAt: text(row, "starts_at"),
    durationMinutes: integer(row, "duration_minutes"),
    professionalId: text(row, "professional_id"),
    box: text(row, "box"),
    specialtyCode: text(row, "specialty_code"),
    consultationTypeCode: text(row, "consultation_type_code"),
    patientId: text(row, "patient_id"),
    identifierTypeCode: text(row, "identifier_type_code"),
    status: asStatus(text(row, "status")),
    released: released === 1,
    originAppointmentId: nullableText(row, "origin_appointment_id"),
  };
}

function offerFrom(value: unknown): Offer {
  const row = asRecord(value);
  return {
    appointmentId: text(row, "appointment_id"),
    patientId: text(row, "patient_id"),
    response: asResponse(nullableText(row, "response")),
    at: nullableText(row, "at"),
  };
}

function asResponse(value: string | null): OfferResponse | null {
  if (value === null) {
    return null;
  }
  if (value !== "acepta" && value !== "rechaza" && value !== "no_contesta") {
    throw new Error(`Unknown offer response: ${value}`);
  }
  return value;
}
