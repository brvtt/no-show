import { assertDate, dateOf } from "./time.ts";
import { type Appointment, type AttendanceRecord } from "./types.ts";

/**
 * Inclusive window fixed by the plan: 2026-09-17 through 2026-12-16.
 * It stays on the package reference day when the demo clock moves.
 */
export const RISK_WINDOW_START = "2026-09-17";
export const RISK_WINDOW_END = "2026-12-16";

export function isInRiskWindow(date: string): boolean {
  assertDate(date);
  return date >= RISK_WINDOW_START && date <= RISK_WINDOW_END;
}

export function hasNoShowRisk(input: {
  patientId: string;
  history: readonly AttendanceRecord[];
  appointments: readonly Appointment[];
}): boolean {
  let count = 0;
  for (const record of input.history) {
    if (record.patientId !== input.patientId || record.status !== "no_asistio") {
      continue;
    }
    if (isInRiskWindow(record.on)) {
      count += 1;
    }
  }
  for (const appointment of input.appointments) {
    if (appointment.patientId !== input.patientId || appointment.status !== "no_asistio") {
      continue;
    }
    if (isInRiskWindow(dateOf(appointment.startsAt))) {
      count += 1;
    }
  }
  return count >= 2;
}
