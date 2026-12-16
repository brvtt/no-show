import { hasNoShowRisk } from "./risk.ts";
import { toEpochMinutes } from "./time.ts";
import { type Appointment, type AppointmentStatus, type AttendanceRecord } from "./types.ts";

export type Reminder = {
  appointmentId: string;
  patientId: string;
  startsAt: string;
  status: Extract<AppointmentStatus, "agendada" | "confirmada">;
};

function isUpcoming(status: AppointmentStatus): status is Reminder["status"] {
  return status === "agendada" || status === "confirmada";
}

/**
 * Future agendada or confirmada visits for patients already at no-show risk.
 * Nearest start first, then patient id. The risk window does not follow `at`.
 */
export function listReminders(input: {
  appointments: readonly Appointment[];
  history: readonly AttendanceRecord[];
  at: string;
}): Reminder[] {
  const now = toEpochMinutes(input.at);
  const riskByPatient = new Map<string, boolean>();
  const atRisk = (patientId: string): boolean => {
    const cached = riskByPatient.get(patientId);
    if (cached !== undefined) {
      return cached;
    }
    const risk = hasNoShowRisk({
      patientId,
      history: input.history,
      appointments: input.appointments,
    });
    riskByPatient.set(patientId, risk);
    return risk;
  };

  const reminders: Reminder[] = [];
  for (const appointment of input.appointments) {
    if (!isUpcoming(appointment.status)) {
      continue;
    }
    if (toEpochMinutes(appointment.startsAt) <= now) {
      continue;
    }
    if (!atRisk(appointment.patientId)) {
      continue;
    }
    reminders.push({
      appointmentId: appointment.id,
      patientId: appointment.patientId,
      startsAt: appointment.startsAt,
      status: appointment.status,
    });
  }

  reminders.sort((left, right) => {
    if (left.startsAt !== right.startsAt) {
      return left.startsAt < right.startsAt ? -1 : 1;
    }
    if (left.patientId !== right.patientId) {
      return left.patientId < right.patientId ? -1 : 1;
    }
    return left.appointmentId < right.appointmentId ? -1 : 1;
  });
  return reminders;
}
