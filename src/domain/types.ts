/**
 * Clinical rank, not alphabetical order.
 * Sorting these labels as text would place Baja before Media.
 */
export const PRIORITIES = ["Alta", "Media", "Baja"] as const;

export type Priority = (typeof PRIORITIES)[number];

export const APPOINTMENT_STATUSES = [
  "agendada",
  "confirmada",
  "llego",
  "atendida",
  "cancelada",
  "no_asistio",
] as const;

export type AppointmentStatus = (typeof APPOINTMENT_STATUSES)[number];

const ACTIVE_APPOINTMENT_STATUSES = new Set<AppointmentStatus>([
  "agendada",
  "confirmada",
  "llego",
]);

export function isActiveStatus(status: AppointmentStatus): boolean {
  return ACTIVE_APPOINTMENT_STATUSES.has(status);
}

/**
 * agenda.csv has no centro_id. The package states that every row is CEN-01.
 */
export const AGENDA_CENTER_ID = "CEN-01";

export type Appointment = {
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
};

export type WaitlistEntry = {
  patientId: string;
  identifierTypeCode: string;
  specialtyCode: string;
  priority: Priority;
  enrolledOn: string;
  centerId: string;
};

export type AttendanceRecord = {
  patientId: string;
  on: string;
  status: string;
};

export type Center = {
  id: string;
  name: string;
  deisCode: string;
  regionCode: string;
  communeCode: string;
};

export type OfficialCode = {
  code: string;
  value: string;
};

export type OfferResponse = "acepta" | "rechaza" | "no_contesta";

export type Offer = {
  appointmentId: string;
  patientId: string;
  response: OfferResponse | null;
  at: string | null;
};

export type Slot = {
  appointmentId: string;
  specialtyCode: string;
  centerId: string;
  startsAt: string;
  durationMinutes: number;
  professionalId: string;
  box: string;
  consultationTypeCode: string;
  released: boolean;
};

export type RecoveredAppointment = {
  startsAt: string;
  durationMinutes: number;
  professionalId: string;
  box: string;
  specialtyCode: string;
  consultationTypeCode: string;
  patientId: string;
  identifierTypeCode: string;
  status: "confirmada";
};
